// NFT-only cosmetic, not the $AHOY/$SUNK reward or a player-owned inventory item.
// Collection mint verified on Solana across listed Magic Eden mints #68, #134 and #135.
export const PIRATE_NFT_COLLECTION="8k6YzoW4FzMDXqKKBsF52fLvKa95c3U8YnchaZXEewoE";
const AUTHORITY="pievvT8aWoNdqouamNxgoLahLkfhg8gYBFFz8AANpfp";
const WALLET=/^[1-9A-HJ-NP-Za-km-z]{32,44}$/, NET=/^[a-z0-9]{6,20}$/;
const HARBOR=/^Harbor #[1-9][0-9]*$/, HOLD_MS=180000, PRESENCE_MS=65000;
const inflight=new Map<string,Promise<boolean|null>>();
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
function readAura(wallet:string){
 let p=inflight.get(wallet);
 if(!p){p=chainAura(wallet,fetch,Deno.env.get("HELIUS_API_KEY")).finally(()=>inflight.delete(wallet));inflight.set(wallet,p);}
 return p;
}
const fields="net_id,pid,room,updated_at,nft_aura_wallet,nft_aura_holder,nft_aura_until";
const remaining=(x:any,t:number)=>Math.max(0,Math.min(HOLD_MS,(Date.parse(x?.nft_aura_until)||0)-t));
const fresh=(x:any,t:number)=>Date.parse(x?.updated_at)>t-PRESENCE_MS;
export async function nftAuraAction(c:{db:any;whoAmI:(b:Record<string,unknown>)=>Promise<{pid:string;wallet?:string|null}|null>;json:(s:number,o:unknown)=>Response},b:Record<string,unknown>,lookup=readAura){
 const {db,json}=c,who=await c.whoAmI(b);
 if(!who)return json(401,{error:"no identity"});
 const net=typeof b.net_id==="string"&&NET.test(b.net_id)?b.net_id:"";
 if(!net)return json(400,{error:"bad net"});
 const {data:rate,error:rateError}=await db.rpc("pvp_rl_hit",{p_key:"nft-aura:"+who.pid,p_window_s:60,p_max:7});
 if(rateError||rate!==true)return json(rate===false?429:503,{error:"aura unavailable"});
 const t=Date.now(),ids=[...new Set(Array.isArray(b.peers)?b.peers.slice(0,8).filter((x):x is string=>typeof x==="string"&&x!==net&&NET.test(x)):[])];
 const {data:own,error}=await db.from("pvp_admin_presence").select(fields).eq("net_id",net).eq("pid",who.pid).maybeSingle();
 if(error||!own||!fresh(own,t)||!HARBOR.test(own.room||""))return json(200,{ok:true,holder:false,selfTtl:0,peers:{}});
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
 if(!ownSeat)return json(200,{ok:true,holder:false,selfTtl:0,peers:{}});
 const wallet=typeof who.wallet==="string"&&WALLET.test(who.wallet)?who.wallet:null;
 let holder=false,selfTtl=0;
 if(wallet){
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
 return json(200,{ok:true,holder,selfTtl,peers});
}
