import '../helpers/threeRegister.mjs';
import {readFileSync} from 'node:fs';
const T=await import('three');
import test from 'node:test';
import assert from 'node:assert/strict';
const gradient={addColorStop(){}};
const ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
const classes=new Set();
globalThis.document={createElement:()=>({getContext:()=>ctx}),documentElement:{classList:{contains:k=>classes.has(k),add:(...xs)=>xs.forEach(x=>classes.add(x))}}};
globalThis.location={hostname:'127.0.0.1',search:'',href:'http://127.0.0.1'};
globalThis.localStorage={getItem:()=>null};globalThis.addEventListener=()=>{};
globalThis.window=globalThis;globalThis.fetch=async()=>{throw Error('Local geometry fixture only.');};
globalThis.Image=class{set src(v){this.onerror?.();}};
const {KIT}=await import('../../js/shipKit.js');
KIT.ready=true;
const {compilePreview,TRAITS}=await import('../../js/upgradeVisuals.js');
const {pvpSkin}=await import('../../js/pvpSkins.js');
const {disposeShip}=await import('../../js/ships.js');
const {deckCrewContacts}=await import('../../js/crew.js');
const {mountDeckSurface,isExposedFishingDeck}=await import('../../js/dock/deckWalk.js');
const {createWalker}=await import('../../js/onfoot/walker.js');
const {holdStairLayer}=await import('../../js/shipAccess.js');

// Use the very dispatch that the dock passes to Walker, with stock compiled
// hull surfaces. Provider is the minimal isolated seam: no server/game/HUD.
const dockSource=readFileSync(new URL('../../js/dock/index.js',import.meta.url),'utf8');
const buildWorld=new Function('world','walker','deckWalk','shoreJump','ropeSwimGuard',
  'const game={t:1000},lastHitT=-Infinity,HULL_COMBAT_LOCK_S=30;'+dockSource.slice(dockSource.indexOf('  const walkWorld=Object.create(world);'),
    dockSource.indexOf('  const shipSwimHull=createShipSwimHull()'))+';return walkWorld;');

const mountFrame=new Function('THREE','mountDeckSurface','walker','crewLodOf','docking','deckCrewContacts',
  dockSource.slice(dockSource.indexOf('  function accessFrame('),dockSource.indexOf('  function maintainPlank('))+
  ';return accessFrame;');


for(const quality of ['low','high'])for(const level of [0,1,2,3,4,5,6])test('actual ship stern gait '+quality+' '+level,()=>{
 const ship=compilePreview({hull:level,cannons:8,sails:6},{quality,flagMap:new T.Texture(),skin:pvpSkin('golden'),pvp:true});
 try{
 const yaw=.73;ship.rotation.y=yaw;ship.position.set(19,.22,-37);ship.updateMatrixWorld(true);
 let walker;
 const D=mountFrame(T,mountDeckSurface,{get w(){return walker?.w;}},()=>null,{},deckCrewContacts)({mesh:ship,yaw},false),S=D.surface,r=S.deck.route;
 const world=buildWorld({stairContact:()=>false},{get w(){return walker?.w;}},D,null,null);
 const camera=new T.PerspectiveCamera(),actor=new T.Group(), dt=quality==='low'?1/30:1/60;
 walker=createWalker({camera,canvas:{addEventListener(){}},world,pirate:{object:actor,update(){}},low:quality==='low'});const W=walker.w;
 const findings=[];
 for(const [f,stage,sides] of [[r.lower,'stairs',[-1,1]],[r.upper,'upperStairs',[1]]]){
  if(!f)continue;
  for(const sign of sides){
   // Only use a real straight lane, both ends clear of the authored mast and rail.
   const a=f.fromZ+.16,b=f.toZ-.10;
   const choices=[];
   for(let j=0;j<=20;j++){
    const x=sign*(f.x-f.width/2+.20+(f.width-.4)*j/20);
    let prev=f.y,minY=Infinity;
    let valid=true;
    for(let i=0;i<=100;i++){
     const z=a+(b-a)*i/100,q=S.deck.at(x,z,prev);
     if(!q||Math.abs(q.y-prev)>.52){valid=false;break;}
     prev=q.y;
    }
    if(valid&&Math.abs(prev-f.top)<.15)choices.push(x);
   }
   assert.ok(choices.length,'a real '+stage+' lane connects both ends');
   const x=choices[Math.floor(choices.length/2)];
   for(const sprint of [false,true])for(const dir of [1,-1]){
    const start=dir===1?a:b,target=dir===1?b:a, heading=yaw+(dir===1?Math.PI:0),y=dir===1?f.y:f.top;
    const [gx,gy,gz]=S.global(x,y,start);W.y=gy;walker.enter(gx,gz,heading);W.look=Infinity;W.camYaw=W.yaw=heading;
    W.eyeView=false;walker.onKey({code:'KeyW'},true);if(sprint)walker.onKey({code:'ShiftLeft'},true);
    let n=0,air=0,peak=0,reverse=0,groundDiscontinuity=0,camPeak=0;
    let old=actor.position.y,oldFloor=W.body.last,oldCam=camera.position.clone();
    const dist=()=>dir*(S.local(W.x,W.z)[1]-target);
    while(n++<200&&dist()>.04){
      walker.update(dt);const py=actor.position.y,delta=py-old;
      peak=Math.max(peak,Math.abs(delta));reverse=Math.max(reverse,Math.max(0,-delta*dir));
      air+=+W.air;camPeak=Math.max(camPeak,Math.abs(camera.position.y-oldCam.y));oldCam.copy(camera.position);
      groundDiscontinuity=Math.max(groundDiscontinuity,Math.abs((W.body.last??W.y)-oldFloor));
      old=py;oldFloor=W.body.last??W.y;
    }
    walker.onKey({code:'KeyW'},false);walker.onKey({code:'ShiftLeft'},false);
    const label=JSON.stringify({quality,level,stage,sign,sprint,dir,frames:n,remaining:dist(),air,peak,reverse,groundDiscontinuity,camPeak});
    assert.ok(n<200&&dist()<=.04,'route completed '+label);
    assert.equal(air,0,'a solid stair must never trigger ledge/fall state '+label);
    assert.ok(peak<.45&&reverse<.005,'retain smooth old presentation, no reverse bob or abrupt snap '+label);
    findings.push({stage,sign,sprint,dir,frames:n,peak,reverse,camPeak});

   }
  }
 }
 assert.equal(findings.length,level<3?8:12);
 console.log('gait routes',quality,level,findings.length,'max visual Y step',Math.max(...findings.map(x=>x.peak)));
 }finally{disposeShip(ship);}
});
