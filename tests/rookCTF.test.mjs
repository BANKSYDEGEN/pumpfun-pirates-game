import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
const THREE=await import('three');
const {createRookCTF,ctfBases,ctfPrompt,ctfHudVisible}=await import('../js/dock/rookCTF.js');
const {toHarbor}=await import('../js/island/coast.js');
const layout={footToHarbor:toHarbor},b=ctfBases(layout), red=b.red.home,blue=b.blue.home;
const me='aaaaaa',peer='bbbbbb',mid='00000000-0000-0000-0000-000000000001';
const at=p=>({...p,ground:true,alive:true});
const state=(o={})=>({match:mid,phase:'live',side:'red',ready:true,counts:{red:1,blue:1},score:{red:0,blue:0},players:[{net:me,side:'red',ready:true},{net:peer,side:'blue',ready:true}],flags:{red:{state:'home'},blue:{state:'home'}},...o});
const held=state({flags:{red:{state:'home'},blue:{state:'held',holder:me}}});
test('exact real Rook pads and entry, no take from beneath or jumping',()=>{
 assert.ok(Math.abs(red.x-1123.38)<.001);assert.ok(Math.abs(blue.y-34.18)<.001);
 assert.equal(ctfPrompt(null,at(b.red.entry),b,me).team,'red');
 assert.equal(ctfPrompt(state(),at(blue),b,me).op,'take');
 assert.equal(ctfPrompt(state(),at({...blue,y:blue.y-2}),b,me),null);
 assert.equal(ctfPrompt(state(),{...at(blue),air:true},b,me),null);
 assert.equal(ctfPrompt(state(),{...at(blue),ground:false},b,me),null);
});
test('paused and unready flags disabled, own flag must be home',()=>{
 for(const x of [{paused:true},{waiting:true},{ready:false}])assert.equal(ctfPrompt(state(x),at(blue),b,me),null);
 assert.equal(ctfPrompt(held,at(red),b,me).op,'capture');
 assert.equal(ctfPrompt({...held,flags:{...held.flags,red:{state:'held',holder:peer}}},at(red),b,me).disabled,true);
 const dropped={...red,state:'dropped'};
 assert.equal(ctfPrompt({...held,flags:{...held.flags,red:dropped}},at(red),b,me).label,'RETURN YOUR FLAG');
 const droppedBlue={...blue,state:'dropped'};
 assert.equal(ctfPrompt(state({flags:{red:{state:'home'},blue:droppedBlue}}),at(blue),b,me).label,'RECOVER ENEMY FLAG');
 assert.equal(ctfPrompt(state({phase:'finished',restartIn:5}),at(red),b,me).disabled,true);
});
test('controller uses real flag meshes, auth state, one capture receipt, KO and tree respawn',async()=>{
 let p=at(b.red.entry),now=1,server=state({side:null}),calls=[],gold=[],toasts=[],respawns=[],fail=false;
 const c=createRookCTF({world:{root:new THREE.Group()},layout,selfId:()=>me,position:()=>p,peerPosition:()=>at(blue),
 now:()=>now,makeUi:null,toast:m=>toasts.push(m),gold:r=>gold.push(r),respawnAt:(...x)=>respawns.push(x),
 call:async(a,x)=>{assert.equal(a,'isl_ctf');calls.push(x);
 if(x.op==='join')server=state();
 if(x.op==='take')server=held;
 if(x.op==='capture'){if(fail){fail=false;throw Error('network');}server=state({score:{red:1,blue:0}});return{ok:true,capture:true,match:mid,gold:1100,rev:6,state:server};}
 if(x.op==='ko')server=state({flags:{red:{state:'home'},blue:{state:'dropped',...p}}});
 if(x.op==='leave')server=state({side:null});
 return{ok:true,state:server};}});
 await c.tick(true);assert.ok(c.prompt().label.includes('JOIN'));
 await c.act(c.prompt());assert.equal(c.state.side,'red');
 assert.equal(c.relation(peer),false);assert.equal(c.relation(me),true);assert.equal(c.relation('unknown'),null);
 p=at(blue);await c.act(c.prompt());assert.equal(c.carry(),'blue');
 c.tick(true);assert.ok(c.blips().some(x=>x.side==='blue'&&Math.abs(x.x-p.x)<1));
 p=at(red);fail=true;await c.act(c.prompt());assert.equal(gold.length,0);
 const req=calls.at(-1).reqId;now+=5000;await c.tick(true);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(calls.at(-1).reqId,req);assert.equal(gold.length,1);assert.equal(c.state.score.red,1);
 p=at(blue);await c.act(c.prompt());assert.equal(c.carry(),'blue');
 c.ko();assert.equal(c.carry(),null);assert.ok(c.respawn());assert.deepEqual(respawns[0][0],b.red.entry);
 await new Promise(resolve=>setImmediate(resolve));assert.equal(calls.at(-1).op,'ko');assert.equal(calls.at(-1).alive,false);
 assert.equal(c.state.flags.blue.state,'dropped');assert.ok(c.leave());await new Promise(resolve=>setImmediate(resolve));assert.equal(c.state.side,null);
 assert.ok(toasts.includes('FLAG CAPTURED · +100 BOOTY'));
});
test('late committed join after exit is fenced and released, no duplicated leave',async()=>{
 let res, calls=[], now=0, current=state({side:null});
 const c=createRookCTF({world:{root:new THREE.Group()},layout,selfId:()=>me,position:()=>at(b.red.entry),peerPosition:()=>null,now:()=>now,makeUi:null,
 call:async(a,x)=>{calls.push(x);if(x.op==='join')return new Promise(resolve=>{res=resolve;});return {ok:true,state:current};}});
 await c.tick(true);let join=c.act(c.prompt());await new Promise(resolve=>setImmediate(resolve));assert.ok(res);
 c.exit();res({ok:true,state:state()});await join;
 assert.equal(c.state,null);assert.equal(c.root.visible,false);assert.equal(calls.at(-1).op,'leave');assert.equal(calls.at(-1).match,mid);
 now+=1000;await c.tick(true);current=state();now+=10000;await c.tick(true);
 assert.equal(c.state.side,'red');assert.ok(c.leave());assert.equal(c.leave(),false);
 await new Promise(resolve=>setImmediate(resolve));assert.equal(calls.filter(x=>x.op==='leave').length,2);
});
test('HUD DOM fixture updates scoreboard, assigned team, capture and leave',async()=>{
 const {fakeDom,El}=await import('./helpers/fakeDom.mjs');El.prototype.append=El.prototype.appendChild;El.prototype.setAttribute=function(k,v){this[k]=v;};
 const {doc}=fakeDom();let p=at(b.red.entry),sv=state({side:null}),ms=0;
 const c=createRookCTF({world:{root:new THREE.Group()},layout,selfId:()=>me,position:()=>p,peerPosition:()=>null,now:()=>ms,
 call:async(a,x)=>{if(x.op==='join')sv=state();if(x.op==='take')sv=held;
 if(x.op==='capture'){sv=state({score:{red:1,blue:0}});return{ok:true,state:sv,match:mid,capture:true,gold:1100,rev:6};}
 if(x.op==='leave')sv=state({side:null});return{ok:true,state:sv};}});
 await c.tick(true);const h=doc.getElementById('rook-ctf');assert.equal(h.hidden,false);assert.match(h.innerHTML,/CAPTURE THE FLAG/);assert.equal(h.querySelector('button').hidden,true);
 await c.act(c.prompt());assert.match(h.querySelector('.ctf-status').textContent,/YOU: RED/);assert.equal(h.querySelector('button').hidden,false);
 p=at(blue);await c.act(c.prompt());assert.match(h.querySelector('small').textContent,/CARRYING BLUE FLAG/);
 p=at(red);await c.act(c.prompt());assert.match(h.querySelector('.red').textContent,/RED 1/);
 h.querySelector('button').click();await new Promise(resolve=>setImmediate(resolve));assert.equal(h.querySelector('button').hidden,true);
 c.exit();assert.equal(h.hidden,true);
});


test('scoreboard is only shown at either upper flag when queueing or finished, and anywhere during a live match',()=>{
 const q=state({phase:'queue'}), ended=state({phase:'finished'});
 const away=at({x:red.x+300,y:red.y,z:red.z}),under=at({...red,y:red.y-6});
 for(const inactive of [false,null])assert.equal(ctfHudVisible(inactive,state(),at(red),b),false);
 assert.equal(ctfHudVisible(true,null,at(red),b),false);
 for(const s of [q,ended]){
   assert.equal(ctfHudVisible(true,s,at(red),b),true);
   assert.equal(ctfHudVisible(true,s,at(blue),b),true);
   assert.equal(ctfHudVisible(true,s,at(b.red.entry),b),false);
   assert.equal(ctfHudVisible(true,s,under,b),false);
   assert.equal(ctfHudVisible(true,s,away,b),false);
 }
 assert.equal(ctfHudVisible(true,state(),away,b),true);
});
test('current live spectator keeps receiving results away from rooks, then idle polls stop again',async()=>{
 let p=at({x:red.x+300,y:red.y,z:red.z}),clock=0,count=0,sv=state({side:null});
 const c=createRookCTF({world:{root:new THREE.Group()},layout,selfId:()=>me,position:()=>p,peerPosition:()=>null,makeUi:null,now:()=>clock,
 call:async(a,x)=>{assert.equal(x.op,'state');count++;return {ok:true,state:sv};}});
 await c.tick(true);assert.equal(count,1);
 sv=state({phase:'finished',side:null});clock=10001;await c.tick(true);assert.equal(count,2);
 clock=90000;await c.tick(true);assert.equal(count,2);
});
