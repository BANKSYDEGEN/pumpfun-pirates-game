type Who={raw:string;pid:string;wallet:string|null;owner:boolean};
type Ctx={db:any;whoAmI:(b:Record<string,unknown>)=>Promise<Who|null>;sha256:(v:string)=>Promise<string>;json:(status:number,body:Record<string,unknown>)=>Response};
export async function objectiveDirectAction(c:Ctx,action:string,b:Record<string,unknown>):Promise<Response>{
 const walletLane=typeof b.token==="string",deviceLane=typeof b.dk==="string";
 if(walletLane===deviceLane||(b.token!==undefined&&!walletLane)||(b.dk!==undefined&&!deviceLane)
   ||(walletLane&&b.acct!==undefined)||(b.acct!==undefined&&(typeof b.acct!=="string"||!/^[A-Za-z0-9_-]{20,100}$/.test(b.acct))))return c.json(401,{error:"no identity"});
 const crate=action==="isl_crate",horde=action==="isl_horde";
 if(b.paymentVersion!=="direct-v1"||(b.recoverOnly!==undefined&&typeof b.recoverOnly!=="boolean")||(!crate&&!horde)||typeof b.run!=="string"||!/^[A-Za-z0-9_-]{8,40}$/.test(b.run)
    ||typeof b.reqId!=="string"||!/^[A-Za-z0-9_:-]{8,64}$/.test(b.reqId)
    ||(crate?(!["standard","cutthroat"].includes(String(b.tier))||b.wave!==undefined):(!Number.isInteger(b.wave)||Number(b.wave)<1||Number(b.wave)>5||b.tier!==undefined)))
   return c.json(400,{error:"bad request"});
 try{
   const who=walletLane?await c.whoAmI({token:b.token}):await c.whoAmI({dk:b.dk});
   if(!who||(walletLane&&!who.wallet))return c.json(401,{error:"no identity"});
   const canonical=await c.db.rpc("pvp_main",{p_id:who.raw});
   if(canonical.error||typeof canonical.data!=="string")return c.json(503,{error:"payment unavailable"});
   if(canonical.data!==who.pid)return c.json(409,{error:"identity changed"});
   const proof=walletLane?await c.sha256(String(b.token)):typeof b.acct==="string"?await c.sha256(b.acct):null;
   const kind=crate?"crate":"horde",tier=crate?b.tier:null,wave=horde?b.wave:null;
   const {data,error}=await c.db.rpc("pvp_isl_objective_direct_v1",{p_raw:who.raw,p_expected:who.pid,p_login_hash:proof,p_kind:kind,p_run:b.run,p_tier:tier,p_wave:wave,p_req:b.reqId,p_recover:b.recoverOnly===true});
   if(error)return c.json(503,{error:"payment unavailable"});
   if(data?.ok!==true){const why=String(data?.why||"payment unavailable");return c.json(why==="no identity"?401:/payment unavailable|payment paused|identity busy|account reward awaiting sync/.test(why)?503:409,{error:why});}
   const nominal=crate?(tier==="standard"?100:220):[60,90,120,160,520][Number(wave)-1];
   if(data.protocol!=="island_objective_direct_v1"||data.reqId!==b.reqId||data.kind!==kind||data.run!==b.run||data.tier!==tier||data.wave!==wave
    ||data.delta!==nominal||!Number.isInteger(data.credited)||data.credited<0||data.credited>nominal||typeof data.retry!=="boolean"||data.syncMode!=="direct"
    ||!Number.isInteger(data.gold)||data.gold<0||data.gold>1e7||!Number.isInteger(data.rev)||data.rev<0||typeof data.owner!=="boolean")return c.json(503,{error:"payment receipt unavailable"});
   // No separate account bump: canonical account gold is adopted by its ACKed journal, not directly rebased.
   return c.json(200,data);
 }catch{return c.json(503,{error:"payment unavailable"});}
}

export async function objectiveDirectState(c:Ctx,b:Record<string,unknown>):Promise<Response>{
 const walletLane=typeof b.token==="string",deviceLane=typeof b.dk==="string";
 if(walletLane===deviceLane||(b.token!==undefined&&!walletLane)||(b.dk!==undefined&&!deviceLane))return c.json(401,{error:"no identity"});
 try{
  const who=walletLane?await c.whoAmI({token:b.token}):await c.whoAmI({dk:b.dk});
  if(!who||(walletLane&&!who.wallet))return c.json(401,{error:"no identity"});
  const canonical=await c.db.rpc("pvp_main",{p_id:who.raw});
  if(canonical.error||canonical.data!==who.pid)return c.json(503,{error:"payment state unavailable"});
  const {data,error}=await c.db.rpc("pvp_flag",{p_k:"island_objective_direct_v1"});
  if(error||typeof data!=="boolean")return c.json(503,{error:"payment state unavailable"});
  return c.json(200,{ok:true,protocol:"island_objective_direct_v1",enabled:data});
 }catch{return c.json(503,{error:"payment state unavailable"});}
}
