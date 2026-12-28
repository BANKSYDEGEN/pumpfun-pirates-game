// Gunsmith v2 is an isolated server-authoritative parts purchase contract.
// No legacy identity fallback. Never trust a client pid, owner, price, or parts.
type Body = Record<string, unknown>;
type Ctx = {db:any; devId:(b:Body)=>Promise<string|null>; sessionWallet:(token:unknown)=>Promise<string|null>; sha256:(s:string)=>Promise<string>; json:(s:number,b:unknown)=>Response};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const dev=/^dev:[0-9a-f]{24}$/,wallet=/^wallet:[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export async function gunsmithAction(c:Ctx,b:Body):Promise<Response> {
 const {db,json}=c;
 if(b.contract!==2) return json(409,{ok:false,error:"gunsmith update required",contract:2});
 const receipt=b.action==="gunsmith_receipt_v2",order=b.action==="gunsmith_order_v2"||receipt;
 if(order && (typeof b.scope!=="string"||!/^[0-9a-f]{64}$/.test(b.scope)||typeof b.req!=="string"||!/^[0-9a-f]{32}$/.test(b.req)||typeof b.item!=="string"||b.item.length>64||
    !["buy","level"].includes(String(b.op))||(b.op==="level"?(typeof b.gid!=="string"||!uuid.test(b.gid)):b.gid!=null))) return json(400,{ok:false,error:"bad request",contract:2});
 try{
  let raw:string|null,hash:string|null=null;
  if(Object.prototype.hasOwnProperty.call(b,"token")){
   if(typeof b.token!=="string"||b.token.length<20||b.token.length>100||b.dk!=null||b.acct!=null) return json(401,{ok:false,error:"no identity",contract:2});
   const sw=await c.sessionWallet(b.token);
   if(!sw) return json(401,{ok:false,error:"no identity",contract:2});
   raw="wallet:"+sw;hash=await c.sha256(b.token);
  }else{
   raw=await c.devId(b);
   if(b.acct!=null){if(typeof b.acct!=="string"||b.acct.length<20||b.acct.length>100)return json(401,{ok:false,error:"no identity",contract:2});hash=await c.sha256(b.acct);}
  }
  if(!raw||(!dev.test(raw)&&!wallet.test(raw)))return json(401,{ok:false,error:"no identity",contract:2});
  const canonical=await db.rpc("pvp_main",{p_id:raw});
  if(canonical.error||typeof canonical.data!=="string"||(!dev.test(canonical.data)&&!wallet.test(canonical.data)))return json(503,{ok:false,error:"identity unavailable",contract:2});
  const scope=await c.sha256("pfp-gunsmith-v2:"+raw+":"+canonical.data);
  if(order&&b.scope!==scope)return json(409,{ok:false,error:"identity changed",contract:2});
  const params={p_raw:raw,p_pid:canonical.data,p_hash:hash};
  const r=await db.rpc(receipt?"pvp_gunsmith_receipt_v2":order?"pvp_gunsmith_order_v2":"pvp_gunsmith_state_v2",order?{...params,p_req:b.req,p_op:b.op,p_item:b.item,p_gid:b.gid??null}:params);
  if(r.error||typeof r.data!=="object"||r.data===null||r.data.contract!==2||typeof r.data.ok!=="boolean")return json(503,{ok:false,error:"gunsmith unavailable",contract:2});
  if(!r.data.ok)return json(409,{ok:false,error:String(r.data.why||"gunsmith unavailable"),contract:2,scope,...(r.data.terminal===true&&r.data.req===b.req?{terminal:true,req:r.data.req,op:r.data.op,from:r.data.from,gid:r.data.gid}:{} )});
  if(order&&(r.data.req!==b.req||r.data.op!==b.op||r.data.price!==0||(b.op==="level"?(r.data.from!==b.item||String(r.data.gid).toLowerCase()!==String(b.gid).toLowerCase()):r.data.item!==b.item)))return json(503,{ok:false,error:"receipt unavailable",contract:2});
  return json(200,{...r.data,scope});
 }catch{return json(503,{ok:false,error:"gunsmith unavailable",contract:2});}
}

