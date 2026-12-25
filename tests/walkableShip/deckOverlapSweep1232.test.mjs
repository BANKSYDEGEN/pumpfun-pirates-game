import '../helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {readFileSync} from 'node:fs';
const gradient={addColorStop(){}};
const ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx}),documentElement:{classList:{contains:()=>false,add(){},remove(){},toggle(){}}}};
globalThis.location={hostname:'127.0.0.1',search:'',href:'http://127.0.0.1'};
globalThis.localStorage={getItem:()=>null};globalThis.addEventListener=()=>{};
globalThis.window=globalThis;globalThis.fetch=async()=>{throw Error('Local geometry fixture only.');};
globalThis.Image=class{set src(v){this.onerror?.();}};
const {KIT}=await import('../../js/shipKit.js');KIT.ready=true;
const {compilePreview}=await import('../../js/upgradeVisuals.js');
const {pvpSkin}=await import('../../js/pvpSkins.js');
const {mountDeckSurface,createDeckEscort,crewBodyBlocks}=await import('../../js/dock/deckWalk.js');
const {shipRailJump,plankWalkOff}=await import('../../js/shipAccess.js');
const {disposeShip}=await import('../../js/ships.js');
const {crewLodOf,deckCrewContacts,deckhandPatrols,setDeckhandMotion,setDeckCrewAway,setCrewQuality}=await import('../../js/crew.js');
const {moveCrewSeat}=await import('../../js/crewNativeV7.js');
const close=(a,b,eps=1e-5)=>Math.abs(a-b)<eps;
const runtime=readFileSync(new URL('../../js/dock/index.js',import.meta.url),'utf8');
const makeDeparture=new Function('P','world','THREE',runtime.slice(runtime.indexOf('  function crewDeparture('),runtime.indexOf('  function presentOwnDeckhands('))+';return crewDeparture;');

const worldDist=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
for(const quality of ['low','high'])test(quality+' actual Diamond initial torso overlap cannot be crossed; outward and plank access remain',()=>{
 setCrewQuality(quality,quality==='low');
 const ship=compilePreview({hull:6,cannons:8,sails:6,reload:5,range:6,armor:6},{quality,ownerGunDeck:true,flagMap:new T.Texture(),skin:pvpSkin('diamond'),pvp:true});
 try{
  ship.position.set(-20,1.9,31);ship.rotation.y=.88;ship.updateMatrixWorld(true);
  const U=ship.userData,body=U.body,lod=crewLodOf(body),deckFrame=body.getObjectByName('pvpLift')||body;
  const p=deckFrame.getWorldPosition(new T.Vector3()),axes=deckFrame.getWorldScale(new T.Vector3());
  const frame={x:p.x,y:p.y,z:p.z,yaw:.88,scale:axes.x,scaleY:axes.y,scaleZ:axes.z},W={body:{y:0}},contacts=deckCrewContacts(body);
  const S=mountDeckSurface(U,frame,()=>W,lod.userData.seats,contacts),D={surface:S,frame,mesh:ship,deckFrame,atSea:false};
  const original=Array.from({length:3},()=>({motion:{},position:new T.Vector3()}));
  const u=lod.children[0].material.uniforms;u.uCapOff.value=1;
  let captainCross=0,captainAllowed=0,proof=null,actorCross=0,actorAllowed=0,actorProof=null;
  for(const t of [0,7.31,21.4]){
   u.uT.value=t;assert.ok(deckhandPatrols(body,original));
   const real=contacts().filter(c=>c.role===1);assert.equal(real.length,3);
   real.forEach((c,i)=>assert.equal(c.seat,original[i].seat));
   // A supported captain can emerge already touching a patrol (e.g. jump
   // landing or compressed formation). Test actual 0.24m walker sweep
   // in all directions, using the canonical contact and live hull scale.
   for(let i=0;i<real.length;i++)for(let k=0;k<24;k++){
    const c=real[i],theta=k*Math.PI/12,sx=Math.cos(theta)/frame.scale,sz=Math.sin(theta)/frame.scaleZ;
    const a=[c.x+.09*sx,c.z+.09*sz],b=[c.x-.15*sx,c.z-.15*sz],out=[c.x+.33*sx,c.z+.33*sz];
    const q=S.deck.at(...a,c.y),r=S.deck.at(...b,c.y),v=S.deck.at(...out,c.y);
    if(!q||!r||!v||Math.abs(q.y-c.y)*frame.scaleY>.1||Math.abs(r.y-q.y)*frame.scaleY>.1||Math.abs(v.y-q.y)*frame.scaleY>.1)continue;
    const A=S.global(a[0],q.y,a[1]),B=S.global(b[0],r.y,b[1]),O=S.global(out[0],v.y,out[1]);
    W.body.y=W.y=A[1];W.x=A[0];W.z=A[2];
    // Require outward direction to be actually clear against all live contacts.
    if(S.blocked(O[0],O[2],A[0],A[2]))continue;
    captainCross++;if(!S.blocked(B[0],B[2],A[0],A[2]))captainAllowed++;
    proof??={t,index:i,start:A,end:B,out:O,center:S.global(c.x,c.y,c.z),step:worldDist(A,B),localActual:[c.x,c.y,c.z],sameSeat:c.seat===original[i].seat};
   }
   // Escort overlap fixture: place one existing seat 3cm from another
   // actual supported roaming seat and ask its real bounded stepTo to
   // walk to the opposite side. No new seat, root or departure path.
   for(let i=0;i<3;i++)for(let k=0;k<24;k++){
    const j=(i+1)%3,c=real[j],theta=k*Math.PI/12,sx=Math.cos(theta)/frame.scale,sz=Math.sin(theta)/frame.scaleZ;
    const a={x:c.x+.025*sx,y:c.y,z:c.z+.025*sz},goal={x:c.x-.8*sx,y:c.y,z:c.z-.8*sz};
    const q=S.deck.at(a.x,a.z,a.y),r=S.deck.at(goal.x,goal.z,goal.y);
    if(!q||!r||Math.abs(q.y-c.y)*frame.scaleY>.1||Math.abs(r.y-q.y)*frame.scaleY>.1)continue;
    const initial=original.map((v,m)=>({...v.motion,seat:v.seat,...(m===i?{...a,y:q.y}:{})}));
    const E=createDeckEscort(D,initial,contacts);
    E.stepTo(i,goal,.06); // existing allowed dt and small real substep
    const after=E.actors[i],dx=(after.x-c.x)*frame.scale,dz=(after.z-c.z)*frame.scaleZ;
    const l=dx*Math.cos(theta)+dz*Math.sin(theta),h=dx*Math.sin(theta)-dz*Math.cos(theta);
    actorCross++;
    if(l<-.001&&Math.abs(h)<.035){actorAllowed++;actorProof??={t,i,j,start:a,end:{x:after.x,y:after.y,z:after.z},target:goal,body:{x:c.x,y:c.y,z:c.z},gap:E.gap(after,a),sameSeat:after.seat===original[i].seat};}
   }
  }
  console.log(JSON.stringify({quality,frame,captainCross,captainAllowed,proof,actorCross,actorAllowed,actorProof}));
  assert.ok(captainCross>0);assert.equal(captainAllowed,0,'captain can walk across already-overlapped real torso');assert.ok(actorCross>0);assert.equal(actorAllowed,0,'escort can step across another real torso');
 }finally{disposeShip(ship);}
});
test('within one substep overlapping captain must move away from each occupied torso, not aggregate through one',()=>{
 const a={x:0,y:0,z:0,hopX:0,hopZ:0,size:1,role:1};
 const b={...a,x:-.18};
 assert.equal(crewBodyBlocks([a],-.15,0,0,.09,0),true);
 assert.equal(crewBodyBlocks([a],.33,0,0,.09,0),false);
 assert.equal(crewBodyBlocks([a,b],.16,0,0,-.02,0),true);
 assert.equal(crewBodyBlocks([a,b],-.02,0,.14,-.02,0),false);
 assert.equal(crewBodyBlocks([a],-.15,2,0,.09,0),false,'higher deck and air clearance unchanged');
});

// Actual deck-aware walker dispatch with normal keyboard input. Only the
// initial recovery location is fixture-seeded; no later coordinate writes.
const {createWalker}=await import('../../js/onfoot/walker.js');
const buildWorld=new Function('world','walker','deckWalk','shoreJump','ropeSwimGuard','plankWalkOff',
  'const game={t:1000},lastHitT=-Infinity,HULL_COMBAT_LOCK_S=30;'+runtime.slice(runtime.indexOf('  const walkWorld=Object.create(world);'),
    runtime.indexOf('  const shipSwimHull=createShipSwimHull()'))+';return walkWorld;');
for(const quality of ['low','high'])test(quality+' actual captain keyboard recovery cannot cross a touching crew torso',()=>{
 setCrewQuality(quality,quality==='low');
 const ship=compilePreview({hull:6,cannons:8,sails:6,reload:5,range:6,armor:6},{quality,ownerGunDeck:true,flagMap:new T.Texture(),skin:pvpSkin('diamond'),pvp:true});
 try{
  ship.position.set(-20,1.9,31);ship.rotation.y=.88;ship.updateMatrixWorld(true);
  const U=ship.userData,body=U.body,lod=crewLodOf(body),deckFrame=body.getObjectByName('pvpLift')||body;
  const p=deckFrame.getWorldPosition(new T.Vector3()),axes=deckFrame.getWorldScale(new T.Vector3());
  const frame={x:p.x,y:p.y,z:p.z,yaw:.88,scale:axes.x,scaleY:axes.y,scaleZ:axes.z};
  let walker;
  const contacts=deckCrewContacts(body),S=mountDeckSurface(U,frame,()=>walker?.w,lod.userData.seats,contacts),D={surface:S,frame,mesh:ship,deckFrame,atSea:false};
  const world=buildWorld({stairContact:()=>false},{get w(){return walker?.w;}},D,null,null,plankWalkOff);
  const camera=new T.PerspectiveCamera(),pirate=new T.Group(),dt=quality==='low'?1/30:1/60;
  walker=createWalker({camera,canvas:{addEventListener(){}},world,pirate:{object:pirate,update(){}},low:quality==='low'});
  const W=walker.w,u=lod.children[0].material.uniforms;u.uT.value=0;u.uCapOff.value=1;
  const c=contacts().find(c=>c.role===1),seed=quality==='low'?.008:.002;
  const A=S.global(c.x+seed/frame.scale,c.y,c.z),C=S.global(c.x,c.y,c.z),goal=S.global(c.x-.24/frame.scale,c.y,c.z);
  const yaw=Math.atan2(goal[0]-A[0],goal[2]-A[2]);
  W.y=A[1];walker.enter(A[0],A[2],yaw);W.look=Infinity;W.camYaw=yaw;
  const side=(x,z)=>(x-C[0])*Math.sin(yaw)+(z-C[2])*Math.cos(yaw);
  const before=side(W.x,W.z);
  walker.onKey({code:'KeyW'},true);walker.update(dt);walker.onKey({code:'KeyW'},false);
  const after=side(W.x,W.z),first=[W.x,W.y,W.z];
  // Deliberate outward ordinary keyboard movement is always still available.
  W.camYaw=yaw+Math.PI;W.look=Infinity;walker.onKey({code:'KeyW'},true);
  for(let n=0;n<30;n++)walker.update(dt);
  walker.onKey({code:'KeyW'},false);
  const final=[W.x,W.y,W.z],dist=worldDist(final,C);
  console.log(JSON.stringify({quality,keyboard:true,seed,before,after,first,center:C,final,dist,air:W.body.air}));
  assert.ok(after<=1e-7,'ordinary first key frame crossed torso center');
  assert.ok(dist>.54,'ordinary outward escape must remain available');
  assert.ok(!W.body.air,'same proven deck floor, no accidental jump');
 }finally{disposeShip(ship);}
});
for(const quality of ['low','high'])test(quality+' compressed three existing deckhands yield outward from a surrounded captain',()=>{
 setCrewQuality(quality,quality==='low');const ship=compilePreview({hull:6,cannons:8,sails:6,reload:5,range:6,armor:6},{quality,ownerGunDeck:true,flagMap:new T.Texture(),skin:pvpSkin('diamond'),pvp:true});
 try{
  ship.position.set(-20,1.9,31);ship.rotation.y=.88;ship.updateMatrixWorld(true);
  const U=ship.userData,body=U.body,lod=crewLodOf(body),deckFrame=body.getObjectByName('pvpLift')||body,p=deckFrame.getWorldPosition(new T.Vector3()),axes=deckFrame.getWorldScale(new T.Vector3());
  const frame={x:p.x,y:p.y,z:p.z,yaw:.88,scale:axes.x,scaleY:axes.y,scaleZ:axes.z},W={body:{y:0},yaw:.88};
  const contacts=deckCrewContacts(body),S=mountDeckSurface(U,frame,()=>W,lod.userData.seats,contacts),D={surface:S,frame,mesh:ship,deckFrame};
  const original=Array.from({length:3},()=>({motion:{},position:new T.Vector3()})),u=lod.children[0].material.uniforms;u.uCapOff.value=1;assert.ok(deckhandPatrols(body,original));
  const stationary=contacts().filter(c=>c.role!==1),radial=(c,d,th)=>({x:c.x+d*Math.cos(th)/frame.scale,y:c.y,z:c.z+d*Math.sin(th)/frame.scaleZ});
  const clear=(c,d)=>Array.from({length:16},(_,i)=>radial(c,d,i*Math.PI/8)).every(a=>{const b=S.deck.at(a.x,a.z,a.y);return b&&Math.abs((b.y-a.y)*frame.scaleY)<.12&&!crewBodyBlocks(stationary,a.x,b.y,a.z,c.x,c.z,frame.scale,frame.scaleY,frame.scaleZ);});
  let center=null;
  for(let z=U.walkInfo.z0;z<U.walkInfo.z1&&!center;z+=.15)for(let x=-2;x<=2&&!center;x+=.15){const q=S.deck.at(x,z,U.walkInfo.deckY(z));const c=q&&{x,y:q.y,z};if(c&&q.stage==='deck'&&clear(c,.95))center=c;}
  assert.ok(center,'actual clear open deck recovery area');
  for(const phase of [0,.3,.7,1.1,1.6,2]){
   const initial=original.map((a,i)=>({...a.motion,...radial(center,.25,phase+i*2*Math.PI/3),seat:a.seat}));
   const E=createDeckEscort(D,initial,contacts);
   [W.x,W.y,W.z]=S.global(center.x,center.y,center.z);W.body.y=W.y;setDeckhandMotion(body,E.actors);
   let arrival=null,clearDirection=0;
   for(let n=0;n<180;n++){
    setDeckhandMotion(body,E.step(W,1/60));
    clearDirection=0;
    const distance=E.actors.map(a=>E.gap(a,E.point(W)));
    for(let k=0;k<24;k++){const a=radial(center,.20,k*Math.PI/12),p=S.global(a.x,a.y,a.z);if(!S.blocked(p[0],p[2],W.x,W.z))clearDirection++;}
    if(clearDirection&&distance.every(d=>d>=.54)){arrival=n;break;}
   }
   assert.ok(arrival!==null,JSON.stringify({quality,phase,center,actors:E.actors.map(a=>({x:a.x,y:a.y,z:a.z,gap:E.gap(a,E.point(W))}))}));
   assert.ok(clearDirection>0,'surrounded captain can move out');
   assert.deepEqual(contacts().filter(c=>c.role===1).map(c=>c.seat),original.map(o=>o.seat));
   console.log(JSON.stringify({quality,multi:3,phase,arrival,clearDirection,center}));
  }
 }finally{disposeShip(ship);}
});
// Real fixed stations cannot yield. Survey actual pair/triple overlap
// centroids on every hull/quality, require a legal monotonic escape if one
// is supported. This explicitly excludes moving deckhands (tested above).
for(const quality of ['low','high'])for(const skin of ['diamond','classic','golden'])test(quality+' '+skin+' actual fixed-station multi-contact overlap remains escapable',()=>{
 setCrewQuality(quality,quality==='low');
 let overlap=0,escapes=0,unsupported=0;
 for(let hull=0;hull<=6;hull++){
  const ship=compilePreview({hull,cannons:8,sails:6,reload:5,range:6,armor:6},{quality,ownerGunDeck:true,flagMap:new T.Texture(),skin:pvpSkin(skin),pvp:true});
  try{
   ship.position.set(-20,1.9,31);ship.rotation.y=.88;ship.updateMatrixWorld(true);
   const U=ship.userData,body=U.body,lod=crewLodOf(body),deckFrame=body.getObjectByName('pvpLift')||body,p=deckFrame.getWorldPosition(new T.Vector3()),axes=deckFrame.getWorldScale(new T.Vector3());
   const frame={x:p.x,y:p.y,z:p.z,yaw:.88,scale:axes.x,scaleY:axes.y,scaleZ:axes.z},W={body:{y:0}},all=deckCrewContacts(body);
   const contacts=()=>all().filter(c=>c.role!==1),S=mountDeckSurface(U,frame,()=>W,lod.userData.seats,contacts),u=lod.children[0].material.uniforms;u.uCapOff.value=1;
   for(const t of [0,7.31,21.4]){
    u.uT.value=t;
    const cs=contacts(),r=c=>.18+.21*c.size;
    for(let i=0;i<cs.length;i++)for(let j=i+1;j<cs.length;j++){
     const a=cs[i],b=cs[j],gap=Math.hypot((a.x-b.x)*frame.scale+a.hopX-b.hopX,(a.z-b.z)*frame.scaleZ+a.hopZ-b.hopZ);
     if(Math.abs((a.y-b.y)*frame.scaleY)>1.0||gap>=r(a)+r(b))continue;
     const x=(a.x+b.x+(a.hopX+b.hopX)/frame.scale)*.5,z=(a.z+b.z+(a.hopZ+b.hopZ)/frame.scaleZ)*.5,y=(a.y+b.y)*.5;
     const q=S.deck.at(x,z,y);
     if(!q||Math.abs((q.y-y)*frame.scaleY)>.25){unsupported++;continue;}
     const A=S.global(x,q.y,z);W.x=A[0];W.y=W.body.y=A[1];W.z=A[2];
     overlap++;let clear=0;
     for(let k=0;k<48;k++){const th=k*Math.PI/24,xx=x+.14*Math.cos(th)/frame.scale,zz=z+.14*Math.sin(th)/frame.scaleZ,B=S.global(xx,q.y,zz);if(!S.blocked(B[0],B[2],A[0],A[2]))clear++;}
     if(clear)escapes++;
     else console.log(JSON.stringify({quality,skin,hull,t,fixedOverlapNoClear:true,x,y:q.y,z,seats:[a.seat?.v,b.seat?.v],gap}));
    }
   }
  }finally{disposeShip(ship);}
 }
 console.log(JSON.stringify({quality,skin,fixedStations:true,overlap,escapes,unsupported}));
 assert.equal(escapes,overlap,'real supported fixed-station overlap must retain an escape');
});
