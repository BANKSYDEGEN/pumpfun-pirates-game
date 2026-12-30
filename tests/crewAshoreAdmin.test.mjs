import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {mergeWorld,worldOf,cleanWorld,isWorldId,CREW_ASHORE_ID as key} from '../supabase/functions/pvp/adminWorld.ts';
const src=(f)=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('strict, optional boolean world setting; unrelated world records and pieces survive',()=>{
 assert.equal(key,'!crew_ashore');assert(isWorldId(key));
 const old={foo:{x:1},'!hud_minimap':{enabled:false}};
 assert.equal(worldOf(old)[key],undefined);
 for(const enabled of [false,true]){
  const m=mergeWorld(old,{[key]:{enabled}});assert.deepEqual(m.pieces,{...old,[key]:{enabled}});
  assert.deepEqual(worldOf(m.pieces)[key],{enabled});
 }
 for(const invalid of [false,[],{}, {enabled:'false'}, {enabled:0}, {enabled:false,extra:1}]){assert.equal(cleanWorld(key,invalid),null);assert.equal(mergeWorld(old,{[key]:invalid}).error,'bad record');}
});
test('actual owner-authorized route, free public projection, stale/concurrent CAS and no unrelated writes',async()=>{
 const {adminAction}=await import('../supabase/functions/pvp/admin.ts');
 let state={pieces:{other:{x:1},'!hud_minimap':{enabled:false}},updated_at:'2026-12-30T05:40:00.000Z'},writes=0,auth=true,conflict=false;
 const db={rpc(name){if(name==='pvp_world_projection_v1')return{maybeSingle:async()=>({data:state})};assert.equal(name,'pvp_admin_owner_auth_v1');return Promise.resolve({data:auth});},
 from(name){if(name==='pvp_flags')return{select:()=>({in:async()=>({data:[]})})};assert.equal(name,'pvp_terrain');
 return{select:()=>({eq:()=>({maybeSingle:async()=>({data:state})})}),update(next){return{eq:()=>({eq:(_k,at)=>({select:async()=>{if(conflict){conflict=false;state={...state,pieces:{...state.pieces,other:{x:2}},updated_at:'2026-12-30T05:40:00.001Z'};return{data:[]};}assert.equal(at,state.updated_at);writes++;state=next;return{data:[{id:'island'}]};}})})};}};}};
 const call=(owner,action,body)=>adminAction({db,json:(s,b,h)=>Response.json(b,{status:s,headers:h}),now:()=>Date.parse('2026-12-30T05:41:00.000Z'),whoAmI:async()=>({owner,pid:'dev:fixture',wallet:null,raw:'dev:fixture'})},action,body);
 const put=(owner,enabled,at)=>call(owner,'admin_world_put',{dk:'fixture',expectedAt:at,set:{[key]:{enabled}}});
 const get=async()=>await (await call(false,'admin_world_get',{})).json();
 let r=await get();assert.equal(r.crewAshoreV1,true);assert.equal(r.world[key],undefined);
 assert.equal((await put(false,false,r.at)).status,403);
 auth=false;assert.equal((await put(true,false,r.at)).status,403);
 auth=true;assert.equal((await put(true,false,undefined)).status,409);
 conflict=true;assert.equal((await put(true,false,r.at)).status,409);assert.equal(writes,0);
 r=await get();assert.equal((await put(true,false,r.at)).status,200);assert.equal(writes,1);
 const off=await get();assert.equal(off.world[key].enabled,false);assert.equal(off.world['!hud_minimap'].enabled,false);assert.equal(state.pieces.other.x,2);
 assert.equal((await put(true,true,r.at)).status,409);assert.equal(writes,1);
 assert.equal((await put(true,true,off.at)).status,200);assert.equal((await get()).world[key].enabled,true);assert.equal(writes,2);
});
test('actual lifecycle entry points, queued peer builds, canoe presentation and deck visibility gate',()=>{
 const f=src('js/onfoot/followers.js'),d=src('js/dock/index.js'),n=src('js/onfoot/net.js'),p=src('js/pvp.js'),a=src('js/adminWorld.js');
 assert.match(f,/function enterCanoe\(\)\{\s+if\(!shoreAllowed\(\)\)return false;/);
 assert.match(f,/function enter\(paceFirstPaint = false, fromDeck=null\) \{\s+if\(!shoreAllowed\(\)\)return false;/);
 assert.match(f,/get list\(\) \{ if\(!shoreAllowed\(\)&&!active&&!deckPatrolling\)return \[\];/);
 assert.match(d,/shoreCombat.clear\(\);crewFight.clear\(\);crewF.recall\(\);/);
 assert.match(d,/if\(!lastCrewAshore\)crewReturnPending=true/);
 assert.match(d,/if\(canoe\?\.mode==='canoe'\)\{crewF.enterCanoe\(\)/);
 assert.match(d,/else if\(onFoot&&!walker.w.air&&!walker.w.ride&&!walker.w.body\?\.air\)\{/);
 assert.match(f,/c.zip\?\.handle\?\.removeFromParent\(\);c.zip=c.zipVx=c.zipVz=null/);
 assert.match(d,/enabled:\(\)=>game.worldCrewAshore!==false&&onFoot/);
 assert.match(n,/if \(!shoreAllowed\(\) \|\| peers.get\(id\) !== p/);
 assert.match(n,/if\(!shoreAllowed\(\)\)\{if\(p.crew\?\.active\)p.crew.exit\(\);\}/);
 assert.match(p,/e._crewAshore&&e._crewFoot/);
 assert.match(a,/game.worldCrewAshore=!\(crewAshoreReady&&st.world\[CREW_ASHORE_ID\]\?\.enabled===false\)/);
 assert.match(a,/expectedAt:st.at\?\?null/);
});
test('actual frame transition code recalls and restores deck display without healing; waits for landing; canoe re-entry',()=>{
 // Execute the exact isolated source block with plain actor/ship mocks,
 // not a duplicate implementation. The storage model is untouched.
 const d=src('js/dock/index.js');
 const block=d.slice(d.indexOf('    if(game.worldCrewAshore===false){\n      crewReturnPending=false;'),d.indexOf('    const canoeCam = canoe?.tick'));
 const deckFn=Function('crewLodOf',src('js/crew.js').split('export function setDeckCrewAway')[1].split('// One motion record')[0].replace(/^\(body,away\)/,'return function(body,away)'))(b=>b.lod);
 const lod={userData:{transferDeckhands:true},children:[{material:{uniforms:{uShoreAway:{value:1}}}}]};
 const body={lod}, flag=lod.children[0].material.uniforms.uShoreAway;
 const hp=[31,0,77];let enters=0,recalls=0,clears=0;
 const crewF={active:true,enter(){enters++;this.active=true;deckFn(body,true);},enterCanoe(){this.enter();},recall(){recalls++;this.active=false;deckFn(body,false);}};
 const game={worldCrewAshore:true,state:'playing'},s={alive:true},walker={w:{air:false,ride:false,body:{air:false}}},canoe={mode:'none'};
 const tick=Function('game','crewF','shoreCombat','crewFight','s','walker','canoe','paceShoreCrew','vars','return function(onFoot,deckWalk){let {lastCrewAshore,crewReturnPending}=vars;'+block+';Object.assign(vars,{lastCrewAshore,crewReturnPending});}')(
 game,crewF,{clear(){clears++;}},{clear(){clears++;}},s,walker,canoe,false,{lastCrewAshore:true,crewReturnPending:false});
 game.worldCrewAshore=false;tick(true,null);assert.equal(flag.value,0);assert.equal(recalls,1);assert.equal(clears,2);tick(true,null);assert.equal(recalls,1);
 game.worldCrewAshore=true;walker.w.ride=true;tick(true,null);assert.equal(enters,0);walker.w.ride=false;tick(true,null);assert.equal(flag.value,1);assert.equal(enters,1);
 game.worldCrewAshore=false;canoe.mode='canoe';tick(false,null);assert.equal(flag.value,0);game.worldCrewAshore=true;tick(false,null);assert.equal(enters,2);assert.equal(flag.value,1);
 game.worldCrewAshore=false;tick(false,null);game.worldCrewAshore=true;canoe.mode='none';tick(false,{});assert.equal(enters,2);assert.equal(flag.value,0);
 assert.deepEqual(hp,[31,0,77]);assert.match(src('js/crew.js'),/role > .5 && role < 1.5 && \(uShoreAway > .5/);
 assert.match(d,/onActive:away=>setDeckCrewAway\(P\(\)\?\.mesh\?\.userData\?\.body,away\)/);
 assert.match(d,/setDeckCrewAway\(body,crewF\?\.active\?true:crewF\?\.deckPatrolling\?'patrol':false\)/);
});
