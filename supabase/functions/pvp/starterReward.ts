// Versioned starter award. No arbitrary mission or amount is accepted.
type Who={raw:string;pid:string;wallet:string|null;owner:boolean};
type Ctx={db:any;whoAmI:(b:Record<string,unknown>)=>Promise<Who|null>;sha256:(v:string)=>Promise<string>;json:(status:number,body:Record<string,unknown>)=>Response;xpEnabled:boolean;progressRefresh:()=>void};
export async function starterRewardAction(c:Ctx,b:Record<string,unknown>):Promise<Response>{
 const walletLane=typeof b.token==="string",deviceLane=typeof b.dk==="string";
 const authInvalid=walletLane===deviceLane || (b.token!==undefined&&!walletLane) || (b.dk!==undefined&&!deviceLane)
   || (walletLane&&b.acct!==undefined) || (b.acct!==undefined&&(typeof b.acct!=="string"||!/^[A-Za-z0-9_-]{20,100}$/.test(b.acct)));
 if(authInvalid)return c.json(401,{error:"no identity"});
 const redeem=b.redeem===true;
 if(b.rewardVersion!==1 || (b.redeem!==undefined&&typeof b.redeem!=="boolean")
    || (redeem?b.turnIn!==undefined:b.turnIn!==true) || b.accept!==undefined || b.item!==undefined)
  return c.json(400,{error:"invalid starter reward request"});
 // A supplied account token never falls back to a guest if it is invalid.
 const who=walletLane?await c.whoAmI({token:b.token}):await c.whoAmI({dk:b.dk});
 if(!who||(walletLane&&!who.wallet))return c.json(401,{error:"no identity"});
 try{
  // Confirm the current canonical identity, never trust whoAmI's legacy
  // raw-ID fallback if its canonical lookup failed.
  const canonical=await c.db.rpc("pvp_main",{p_id:who.raw});
  if(canonical.error||typeof canonical.data!=="string")return c.json(503,{error:"starter reward unavailable"});
  if(canonical.data!==who.pid)return c.json(409,{error:"identity changed"});
  if(!c.xpEnabled){
   const gate=await c.db.rpc("pvp_flag",{p_k:"voyage_starter_reward_v1"});
   if(gate.error||gate.data!==false||redeem)return c.json(503,{error:"starter reward unavailable"});
   const old=await c.db.rpc("pvp_voyage_starter_shirt",{p_player:who.raw,p_item:null,p_return:true,p_accept:false});
   if(old.error)return c.json(503,{error:"shirt confirmation unavailable"});
   return c.json(old.data?.ok===true?200:409,{...old.data,enabled:false,protocol:"voyage_starter_reward_v1"});
  }
  const proof=walletLane?await c.sha256(String(b.token)):typeof b.acct==="string"?await c.sha256(b.acct):null;
  const {data,error}=await c.db.rpc("pvp_voyage_starter_reward_v1",{p_raw:who.raw,p_expected:who.pid,p_login_hash:proof,p_redeem:redeem});
  if(error)return c.json(503,{error:"starter reward unavailable"});
  if(data?.ok===true&&data.enabled===false&&data.protocol==="voyage_starter_reward_v1"){
   if(redeem)return c.json(409,{error:"starter reward unavailable"});
   // Default-off mode preserves the original non-economic starter route.
   // No new or failed payment ever falls back to the legacy RPC.
   const legacy=await c.db.rpc("pvp_voyage_starter_shirt",{p_player:who.raw,p_item:null,p_return:true,p_accept:false});
   if(legacy.error)return c.json(503,{error:"shirt confirmation unavailable"});
   return c.json(legacy.data?.ok===true?200:409,{...legacy.data,enabled:false,protocol:"voyage_starter_reward_v1"});
  }
  if(data?.ok!==true)return c.json(data?.why==="no identity"?401:409,{error:String(data?.why||"starter reward unavailable")});
  if(data.enabled!==true||data.receipt!=="first_voyage_redcoat_v1"||data.reward?.protocol!=="voyage_starter_reward_v1")return c.json(503,{error:"starter reward unavailable"});
  if(data.reward.xpEarned===200)try{c.progressRefresh();}catch{}
  return c.json(200,data);
 }catch{return c.json(503,{error:"starter reward unavailable"});}
}

