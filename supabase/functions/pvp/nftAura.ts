import {isXpEnabled,levelProgressFromCycleXp} from "./xp.ts";
// NFT-only cosmetic, not the $AHOY/$SUNK reward or a player-owned inventory item.
// Collection mint verified on Solana across listed Magic Eden mints #68, #134 and #135.
export const PIRATE_NFT_COLLECTION="8k6YzoW4FzMDXqKKBsF52fLvKa95c3U8YnchaZXEewoE";
const AUTHORITY="pievvT8aWoNdqouamNxgoLahLkfhg8gYBFFz8AANpfp";
const WALLET=/^[1-9A-HJ-NP-Za-km-z]{32,44}$/, NET=/^[a-z0-9]{6,20}$/;
const HARBOR=/^Harbor #[1-9][0-9]*$/, HOLD_MS=180000, PRESENCE_MS=65000;

export function isPirateNFT(a:any,wallet:string):boolean {
 return (a?.interface==="V1_NFT"||a?.interface==="ProgrammableNFT")&&a.burnt===false&&
  a.ownership?.owner===wallet&&Array.isArray(a.grouping)&&
  a.grouping.some((g:any)=>g?.group_key==="collection"&&g.group_value===PIRATE_NFT_COLLECTION&&g.verified!==false)&&
  Array.isArray(a.authorities)&&a.authorities.some((x:any)=>x?.address===AUTHORITY&&x.scopes?.includes("full"));
}
export async function chainAura(wallet:string,request:typeof fetch=fetch,apiKey?:string):Promise<boolean|null>{
 if(!WALLET.test(wallet))return null;
 const urls=apiKey?["https://mainnet.helius-rpc.com/?api-key="+encodeURIComponent(apiKey),"https://api.mainnet-beta.solana.com"]:["https://api.mainnet-beta.solana.com"];
 for(const url of urls)try{
  const res=await request(url,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({
   jsonrpc:"2.0",id:"pfp-nft-aura",method:"searchAssets",params:{ownerAddress:wallet,grouping:["collection",PIRATE_NFT_COLLECTION],tokenType:"nonFungible",options:{showUnverifiedCollections:false},page:1,limit:20}
  }),signal:AbortSignal.timeout(3500)});
  if(!res.ok)continue;
  const j=await res.json(),items=j?.result?.items;
  if(j?.error||!Array.isArray(items))continue;
  if(items.some(a=>isPirateNFT(a,wallet)))return true;
  // Missing, malformed or capped results do not constitute a negative proof.
  if(items.length>=20||(Number.isFinite(j.result.total)&&j.result.total>items.length)||items.some(a=>!a?.ownership||!Array.isArray(a.grouping)))continue;
  return false;
 }catch{/* no tokens or URLs logged */}
 return null;
}
// Both the existing signed-wallet token status and Harbor aura reuse this
// bounded per-isolate cache. A transient provider failure is not an entitlement.
export function makeNFTStatus(find:(wallet:string)=>Promise<boolean|null>, now=Date.now){
 const cache=new Map<string,{value:boolean|null,until:number}>();
 const work=new Map<string,Promise<boolean|null>>();
 return function check(wallet:string,force=false){
  if(!WALLET.test(wallet))return Promise.resolve(null);
  const t=now(),hit=cache.get(wallet);if(!force&&hit&&hit.until>t)return Promise.resolve(hit.value);
  const existing=work.get(wallet);if(existing)return existing;
  const p=Promise.resolve().then(()=>find(wallet)).catch(()=>null).then(value=>{
   if(cache.size>=256&&!cache.has(wallet))cache.delete(cache.keys().next().value!);
   cache.set(wallet,{value,until:now()+(value===null?25000:HOLD_MS)});return value;
  }).finally(()=>work.delete(wallet));work.set(wallet,p);return p;
 };
}
export const nftHolderStatus=makeNFTStatus(wallet=>chainAura(wallet,fetch,Deno.env.get("HELIUS_API_KEY")));
const fields="net_id,pid,room,updated_at,nft_aura_wallet,nft_aura_holder,nft_aura_until";
const remaining=(x:any,t:number)=>Math.max(0,Math.min(HOLD_MS,(Date.parse(x?.nft_aura_until)||0)-t));
const fresh=(x:any,t:number)=>Date.parse(x?.updated_at)>t-PRESENCE_MS;
// The continuous curve must be live too. Old deployments never infer a level
// aura from the capped XP projection, legacy prestige, or a caller-declared tier.
const levelAuraEnabled=()=>isXpEnabled()&&levelProgressFromCycleXp(865300).level===100;
type AuraWho={raw?:string;pid:string;wallet?:string|null;owner?:boolean};
type AuraCtx={db:any;whoAmI:(b:Record<string,unknown>)=>Promise<AuraWho|null>;json:(s:number,o:unknown)=>Response;sha256?:(s:string)=>Promise<string>};
const PROOF=/^[A-Za-z0-9_-]{24,128}$/;
async function strictAuraArgs(c:AuraCtx,b:Record<string,unknown>,who:AuraWho){
 if(!c.sha256||!who.raw||!who.pid)return null;
 let proof:string|null=null;
 if(b.token!==undefined){
  if(typeof b.token!=='string'||!PROOF.test(b.token)||b.dk!==undefined||b.acct!==undefined||!who.wallet||who.raw!=='wallet:'+who.wallet)return null;
  proof=await c.sha256(b.token);
 }else{
  if(typeof b.dk!=='string'||!(/^[A-Za-z0-9_-]{24,64}$/).test(b.dk)||!who.raw.startsWith('dev:'))return null;
  if(b.acct!==undefined){if(typeof b.acct!=='string'||!PROOF.test(b.acct))return null;proof=await c.sha256(b.acct);}
 }
 // The RPC verifies the live canonical mapping and session/account proof.
 return {p_raw:who.raw,p_pid:who.pid,p_proof:proof};
}
const validMilestone=(v:unknown)=>typeof v==='number'&&Number.isInteger(v)&&v>=50&&v<=238150&&v%50===0;
export async function levelAuraAction(c:AuraCtx,b:Record<string,unknown>,on=levelAuraEnabled()){
 if(!on)return c.json(503,{ok:false,error:'continuous progression unavailable'});
 const who=await c.whoAmI(b),args=who&&await strictAuraArgs(c,b,who);
 if(!args)return c.json(401,{ok:false,error:'identity'});
 const choice=b.selection;
 if(choice!==undefined&&choice!==0&&!validMilestone(choice))return c.json(400,{ok:false,error:'invalid selection'});
 const rate=await c.db.rpc('pvp_rl_hit',{p_key:'level-aura:'+who!.pid,p_window_s:60,p_max:12});
 if(rate.error||rate.data!==true)return c.json(rate.data===false?429:503,{ok:false,error:'aura unavailable'});
 const {data,error}=await c.db.rpc('pvp_level_aura_pref_v1',{...args,p_set:choice??null});
 return error?c.json(503,{ok:false,error:'aura unavailable'}):data?.ok===true?c.json(200,data):c.json(409,{ok:false,error:data?.why||'refused'});
}
export async function levelAuraPeerProjection(c:AuraCtx,b:Record<string,unknown>,who:AuraWho,net:string,ids:string[],on=levelAuraEnabled()){
 if(!on||(!ids.length&&who.owner!==true))return undefined;
 const result:Record<string,{milestone:number;explicit:boolean;ttl:number}>={};
 try{
  const args=await strictAuraArgs(c,b,who);if(!args)return result;
  const {data,error}=await c.db.rpc('pvp_level_aura_peers_v1',{...args,p_net:net,p_peers:ids,p_show:b.showSelf!==false});
  if(!error&&data&&typeof data==='object'&&!Array.isArray(data))
   for(const id of ids){const r=data[id];if(validMilestone(r?.milestone)&&typeof r.explicit==='boolean'&&r.ttl===45000)result[id]={milestone:r.milestone,explicit:r.explicit,ttl:45000};}
 }catch{/* fail closed, preserve existing NFT and legacy aura path */}
 return result;
}
export async function nftAuraAction(c:AuraCtx,b:Record<string,unknown>,lookup=nftHolderStatus){
 const {db,json}=c,who=await c.whoAmI(b);
 if(!who)return json(401,{error:"no identity"});
 const net=typeof b.net_id==="string"&&NET.test(b.net_id)?b.net_id:"";
 if(!net)return json(400,{error:"bad net"});
 const {data:rate,error:rateError}=await db.rpc("pvp_rl_hit",{p_key:"nft-aura:"+who.pid,p_window_s:60,p_max:7});
 if(rateError||rate!==true)return json(rate===false?429:503,{error:"aura unavailable"});
 const t=Date.now(),ids=[...new Set(Array.isArray(b.peers)?b.peers.slice(0,8).filter((x):x is string=>typeof x==="string"&&x!==net&&NET.test(x)):[])];
 // Optional peer prestige sharing: current admitted seat is independently
 // checked by the service-only RPC; never trust declared IDs/levels or leak
 // canonical player IDs. The private database control is default-off. Explicitly disabled or missing RPC cannot grant peer glow.
 const levelAuraPeers=await levelAuraPeerProjection(c,b,who,net,ids);
 let prestigePeers:Record<string,number>|undefined;
 if(isXpEnabled()&&(ids.length>0||who.owner===true)){
  prestigePeers={};
  try{
   const {data:seen,error:seenError}=await db.rpc("pvp_prestige_aura_peers_v1",{p_pid:who.pid,p_net:net,p_peers:ids,p_show:!(who.owner===true&&b.showSelf===false)});
   if(!seenError&&seen&&typeof seen==="object"&&!Array.isArray(seen))
    for(const id of ids)if(seen[id]===45000)prestigePeers[id]=45000;
  }catch{/* missing migration / transient errors never grant peer glow */}
 }
 const {data:own,error}=await db.from("pvp_admin_presence").select(fields).eq("net_id",net).eq("pid",who.pid).maybeSingle();
 if(error||!own||!fresh(own,t)||!HARBOR.test(own.room||""))return json(200,{ok:true,holder:false,selfTtl:0,peers:{},...(prestigePeers?{prestigePeers}:{}),...(levelAuraPeers?{levelAuraPeers}:{})});
 // Presence room names omit private Harbor prefixes. Check the admitted seat
 // for both sides so a private copy's aura roster never crosses rooms.
 const seenCut=new Date(t-20000).toISOString();
 const {data: seats}=await db.from("pvp_harbor_seats").select("seat,prefix,copy,seen")
  .eq("state","play").gt("seen",seenCut)
  .or([net,...ids].map(id=>"seat.like."+id+"*").join(","))
  .order("seen",{ascending:false}).limit(30);
 const seatFor=(id:string,room:string)=>{
  const copy=Number(room?.slice(8));
  return (seats||[]).find((s:any)=>typeof s?.seat==="string"&&s.seat.startsWith(id)&&/^[a-z0-9]{4,8}$/.test(s.seat.slice(id.length))&&
   s.copy===copy&&typeof s.prefix==="string"&&/^pfp-harbor(-[a-z0-9]{2,12})?$/.test(s.prefix));
 };
 const ownSeat=seatFor(net,own.room);
 if(!ownSeat)return json(200,{ok:true,holder:false,selfTtl:0,peers:{},...(prestigePeers?{prestigePeers}:{}),...(levelAuraPeers?{levelAuraPeers}:{})});
 const wallet=typeof who.wallet==="string"&&WALLET.test(who.wallet)?who.wallet:null;
 let holder=false,selfTtl=0;
 const hidden=who.owner===true&&b.showSelf===false;
 if(wallet&&!hidden){
  const ttl=own.nft_aura_wallet===wallet?remaining(own,t):0;
  if(ttl>0){holder=own.nft_aura_holder===true;selfTtl=holder?ttl:0;}
  else{
   const owns=await lookup(wallet);
   if(owns!==null){
    const {error:writeError}=await db.from("pvp_admin_presence").update({nft_aura_wallet:wallet,nft_aura_holder:owns,nft_aura_until:new Date(t+HOLD_MS).toISOString()}).eq("net_id",net).eq("pid",who.pid);
    if(!writeError){holder=owns;selfTtl=owns?HOLD_MS:0;}
   }
  }
 }else if(own.nft_aura_wallet){
  await db.from("pvp_admin_presence").update({nft_aura_wallet:null,nft_aura_holder:null,nft_aura_until:null}).eq("net_id",net).eq("pid",who.pid);
 }
 const peers:Record<string,number>={};
 if(ids.length){
  const {data}=await db.from("pvp_admin_presence").select(fields).eq("room",own.room).in("net_id",ids);
  for(const row of data||[]){const ttl=remaining(row,t);
   if(ttl>0&&fresh(row,t)&&seatFor(row.net_id,row.room)?.prefix===ownSeat.prefix&&row.nft_aura_holder===true&&WALLET.test(row.nft_aura_wallet||"")&&ids.includes(row.net_id))
    peers[row.net_id]=ttl;
  }
 }
 return json(200,{ok:true,holder,selfTtl,peers,...(prestigePeers?{prestigePeers}:{}),...(levelAuraPeers?{levelAuraPeers}:{})});
}

// Reuses the signed read-only wallet session; no new proof, signing or transaction.
export async function walletHolderAction(
 c:{db:any;sessionWallet:(token:unknown)=>Promise<string|null>;holderStatus:(wallet:string,force:boolean)=>Promise<{holder:boolean;sunk:number;ahoy:number}>;indyDay:()=>string;json:(s:number,o:unknown)=>Response;daily:number},
 b:Record<string,unknown>, lookup=nftHolderStatus,
){
 const {db,json}=c, wallet=await c.sessionWallet(b.token);
 if(!wallet||!WALLET.test(wallet))return json(401,{error:"signed out"});
 const rescan=b.rescan===true;
 if(rescan){
  const {data:rate,error}=await db.rpc("pvp_rl_hit",{p_key:"wallet-rescan:"+wallet,p_window_s:60,p_max:1});
  if(error||rate!==true)return json(rate===false?429:503,{error:rate===false?"Try rescanning again in a minute.":"Wallet check unavailable."});
 }
 const [h,nftHolder]=await Promise.all([c.holderStatus(wallet,rescan),lookup(wallet,rescan)]),day=c.indyDay();
 const {data:claim}=await db.from("pvp_holder_claims").select("day").eq("wallet",wallet).eq("day",day).maybeSingle();
 if(rescan&&nftHolder!==null){
  // Invalidate only the current signed wallet's existing short-lived cache;
  // don't create presence or turn an opted-out admin's aura back on.
  await db.from("pvp_admin_presence").update({nft_aura_until:null}).eq("nft_aura_wallet",wallet);
 }
 return json(200,{holder:!!h.holder,tokenChecked:h.sunk>=0&&h.ahoy>=0,nftHolder:nftHolder===true,nftChecked:nftHolder!==null,day,claimed:!!claim,daily:c.daily,tz:"America/Indiana/Indianapolis"});
}
