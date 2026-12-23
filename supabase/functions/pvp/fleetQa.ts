// Default-off compatible-copy rollout. Only authenticated players can request a
// seat; a private generation ticket can never fall through to the legacy topic.
import { NET_RE, seatNetOk, mintJwt } from "./security.ts";
export const FLEET_QA_ACTIONS=["fleet_admit_v4","fleet_ticket_v4","fleet_lookup_v4"];
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const PREFIX=/^pfp-harbor(-[a-z0-9]{2,12})?$/;
type Context={enabled:boolean,capabilityPublic?:boolean,ledgerEnabled?:boolean,ipHash?:string,secret:string,db:any,whoAmI:(b:Record<string,unknown>)=>Promise<{pid:string}|null>,json:(s:number,b:unknown)=>Response,sha256:(s:string)=>Promise<string>};
export async function fleetQaAction(c:Context,b:Record<string,unknown>){
 if(!c.enabled||(!c.secret&&!c.capabilityPublic))return c.json(404,{error:"fleet unavailable"});
 const who=await c.whoAmI(b);if(!who)return c.json(401,{error:"no identity"});
 const prefix=String(b.prefix??"");
 if(!PREFIX.test(prefix))return c.json(400,{error:"invalid Harbor"});
 if(b.action==="fleet_lookup_v4"){
  const copy=Number(b.copy);
  if(!Number.isInteger(copy)||copy<1||copy>60)return c.json(400,{error:"invalid copy"});
  const {data:rate,error:re}=await c.db.rpc("pvp_rl_hit",{p_key:"fleet_lookup:"+who.pid,p_window_s:60,p_max:30});if(re)throw re;
  if(rate!==true)return c.json(429,{error:"slow down"});
  const {data,error}=await c.db.rpc("pvp_fleet_lookup_v4",{p_prefix:prefix,p_copy:copy});if(error)throw error;
  return c.json(200,{ok:true,protocol:data});
 }
 const net=String(b.net??""),seat=String(b.seat??"");
 if(!NET_RE.test(net)||!seatNetOk(seat,net)||seat.length!==net.length+16||!/^[a-f0-9]{16}$/.test(seat.slice(net.length)))return c.json(400,{error:"invalid seat"});
 if(b.action==="fleet_admit_v4"){
  const op=String(b.op??""),intent=String(b.intent??"sync"),berth=b.berth==null?null:String(b.berth),rev=Number(b.revision),want=b.wantCopy==null?null:Number(b.wantCopy);
  if(!["beat","claim","leave"].includes(op)||!["spawn","sync"].includes(intent)||!Number.isInteger(rev)||rev<0||rev>2147483646||(want!==null&&(!Number.isInteger(want)||want< -1||want===0||want>60))||(berth!==null&&!/^B(?:[1-9]|1[0-4])$/.test(berth)))return c.json(400,{error:"invalid request"});
  const {data,error}=await c.db.rpc("pvp_fleet_v4",{p_pid:who.pid,p_net:net,p_seat:seat,p_prefix:prefix,p_op:op,p_name:String(b.name??"PIRATE").slice(0,20),p_want_copy:want,p_intent:intent,p_berth:berth,p_revision:rev});
  if(error)throw error;
  return c.json(200,data);
 }
 const copy=Number(b.copy),epoch=String(b.epoch??""),topic=String(b.topic??"");
 if(!Number.isInteger(copy)||copy<1||copy>60||!UUID.test(epoch)||(topic&&topic!=="pfp-fleet1-"+copy+"-"+epoch&&!/^pfp-fleet-cap-[a-f0-9]{64}$/.test(topic)))return c.json(400,{error:"invalid fleet topic"});
 const {data:rate,error:re}=await c.db.rpc("pvp_rl_hit",{p_key:"fleet_ticket:"+who.pid,p_window_s:60,p_max:30});if(re)throw re;
 if(rate!==true)return c.json(429,{error:"slow down"});
 // Explicitly configured capability-public mode, NEVER a failed-private
 // fallback. It remains equivalent to the older public gameplay trust model.
 if(c.capabilityPublic&&!c.secret){
  const {data:cap,error:ce}=await c.db.rpc("pvp_fleet_capability_v4",{p_pid:who.pid,p_net:net,p_seat:seat,p_prefix:prefix,p_copy:copy,p_epoch:epoch});
  if(ce)throw ce;
  // The capability RPC itself invokes pvp_fleet_ticket_v4 with these
  // exact arguments in the same SQL statement. Do not repeat that
  // admission query across a second database round trip.
  if(cap==null)return c.json(403,{error:"not admitted"});
  if(typeof cap!=="string"||!/^pfp-fleet-cap-[a-f0-9]{64}$/.test(cap)||(topic&&topic!==cap&&topic!=="pfp-fleet1-"+copy+"-"+epoch))return c.json(403,{error:"invalid capability"});
  return c.json(200,{ok:true,state:"play",transport:"capability-public",private:false,topic:cap,epoch,ledgerRoom:null});
 }
 // Private JWT issuance still requires the explicit fresh-seat check.
 const {data,error}=await c.db.rpc("pvp_fleet_ticket_v4",{p_pid:who.pid,p_net:net,p_seat:seat,p_prefix:prefix,p_copy:copy,p_epoch:epoch});
 if(error)throw error;
 if(data!==true)return c.json(403,{error:"not admitted"});
 if(topic!=="pfp-fleet1-"+copy+"-"+epoch)return c.json(400,{error:"invalid private topic"});
 // A real hosted staging run remains required. No public ledger writes while
 // this compatible-room route is dormant/test-only.
 const now=Math.floor(Date.now()/1000),exp=now+25;
 const jwt=await mintJwt(c.secret,{iss:"pfp-pvp",aud:"authenticated",role:"authenticated",sub:(await c.sha256("pfp-sub:"+who.pid)).slice(0,32),iat:now,exp,pfp_topic:topic,pfp_net:net,pfp_fleet_epoch:epoch});
 let ledgerRoom=null;
 if(c.ledgerEnabled&&prefix==="pfp-harbor"&&c.ipHash){
  const {data:room,error:le}=await c.db.rpc("pvp_fleet_match_v4",{p_pid:who.pid,p_net:net,p_seat:seat,p_prefix:prefix,p_copy:copy,p_epoch:epoch,p_name:String(b.name??"PIRATE").slice(0,20),p_ip:c.ipHash});
  if(le)throw le;
  if(room==="f1:"+copy+":"+epoch.replaceAll("-",""))ledgerRoom=room;
 }
 return c.json(200,{ok:true,state:"play",transport:"private",private:true,topic,jwt,exp,ledgerRoom});
}
