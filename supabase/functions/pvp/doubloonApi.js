import {STATIONS,newRoom,applyRoom,viewRoom} from './doubloon.js';

// No browser writes the row or chooses its identity. An update requires the revision
// we read. On contention retry the intent against the new state, never the old hand.
export async function transact(db,id,pid,b,clock=Date.now){
 for(let attempt=0;attempt<7;attempt++){
   const read=await db.from('pvp_doubloon_rooms').select('revision,body').eq('station',id).single();
   if(read.error||!read.data)throw new Error('room unavailable');
   const {body,revision}=read.data,now=clock(),next=body?structuredClone(body):newRoom(id);
   try{applyRoom(next,pid,b,now);}
   catch(e){
     // Discard the failed intent completely, including any partial transitions.
     return {ok:true,error:e.message,room:viewRoom(body||newRoom(id),pid,now)};
   }
   if(JSON.stringify(next)!==JSON.stringify(body)){
     const write=await db.from('pvp_doubloon_rooms').update({body:next,revision:revision+1})
        .eq('station',id).eq('revision',revision).select('revision').maybeSingle();
     if(write.error)throw new Error('room unavailable');
     if(!write.data)continue;
   }
   return {ok:true,room:viewRoom(next,pid,now)};
 }
 return {ok:false,error:'Busy table · reconnecting'};
}
export async function doubloonAction(c,b){
 if(typeof b.station!=='string'||!Object.hasOwn(STATIONS,b.station))return c.json(400,{error:'Unknown station'});
 const who=await c.whoAmI(b);
 if(!who?.pid)return c.json(401,{error:'Join the harbor first'});
 try{
   const reply=await transact(c.db,b.station,who.pid,b);
   return c.json(200,reply);
 }catch{
   return c.json(200,{ok:false,error:'Shared tables unavailable'});
 }
}
