import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const T=await import('three');
const {buildLighthouse}=await import('../js/lighthouseKit.js');
const {lighthouseWalk}=await import('../js/dock/lighthouseClimb.js');
const {createWalker}=await import('../js/onfoot/walker.js');
globalThis.addEventListener=()=>{};
globalThis.document={createElement:()=>({getContext:()=>({
  createRadialGradient:()=>({addColorStop(){}}),fillRect(){}
})})};

// Run the actual Harbor floor/contact dispatch with a built lighthouse. Only
// unrelated world sources (Cannon Hill, ship decks, ground/plain ocean) are faked.
const worldSrc=readFileSync(new URL('../js/dock/world.js',import.meta.url),'utf8');
const groundStart=worldSrc.indexOf('  let beaconFloor=');
const dispatch=new Function('lighthouse',`
  let lhLayer=null, towerLookups=0;
  const stacks={height:()=>null},activeDeck=()=>null,toF=(x,z)=>[x,z],wrecks=null;
  const foot={groundAt:()=>2.418,batteryTreadAt:(x,z)=>x===1000&&z===1000?2.418:null};
  const surface=lighthouse.surface;
  lighthouse={...lighthouse,surface(...args){towerLookups++;return surface(...args);}};
`+worldSrc.slice(groundStart>=0?groundStart:worldSrc.indexOf('  function ground(x, z)'),
 worldSrc.indexOf('  // Use the same diminishing swell'))+`
 return {ground,stairContact,water:()=>null,layer:y=>{lhLayer=y;},
  blocked:(x,z,px,pz)=>lighthouse.blocked(x,z,px,pz,lhLayer)??false,
  get towerLookups(){return towerLookups;}};
`);

for(const quality of ['low','high'])test(`${quality} native lighthouse walk stays on actual solid spiral treads in both directions`,()=>{
  const low=quality==='low', tower=buildLighthouse({height:20,style:'bands',climbable:true,yaw:.64,low});
  tower.position.set(119,2.418,74);tower.rotation.y=-.4;tower.updateMatrixWorld(true);
  const L=lighthouseWalk(tower),world=dispatch(L),body=tower.getObjectByName('lh_body');
  const actor=new T.Group(), walker=createWalker({world,low,camera:new T.PerspectiveCamera(),
    canvas:{addEventListener(){}},pirate:{object:actor,update(){}}});
  const W=walker.w, dt=low?1/30:1/60;
  walker.enter(L.base.x,L.base.z,0);W.eyeView=true;
  for(const dir of [1,-1]){
    let frames=0,peaks=0,n=0;
    walker.onKey({code:'KeyW'},true);
    for(let i=0;i<=500;i++){
      const dest=L.point(dir>0?i/500:1-i/500);
      for(let j=0;Math.hypot(W.x-dest.x,W.z-dest.z)>.095;j++){
        assert.ok(j<45,'native walker advanced to the next waypoint');
        W.camYaw=Math.atan2(dest.x-W.x,dest.z-W.z);walker.update(dt);
        assert.ok(!W.air&&!W.swim,'no fall or swimming during the walk');frames++;
        const q=L.surface(W.x,W.z,W.body.last);
        if(q?.kind!=='stair'||frames%7!==0)continue;
        const hit=new T.Raycaster(new T.Vector3(W.x,q.y+.04,W.z),new T.Vector3(0,-1,0),0,.08)
          .intersectObject(body,false)[0];
        if(hit){n++;peaks=Math.max(peaks,Math.abs(actor.position.y-hit.point.y));}
      }
    }
    walker.onKey({code:'KeyW'},false);
    assert.ok(n>48,`sampled actual visible treads, direction ${dir}: ${n}`);
    assert.ok(peaks<.012,`root differs from visible tread by ${peaks.toFixed(4)} m, direction ${dir}`);
  }
  const stair=L.point(.41);
  world.layer(stair.y);
  const f=world.ground(stair.x,stair.z),count=world.towerLookups;
  assert.equal(world.stairContact(stair.x,stair.z,f),true,'solid tread on selected winding');
  assert.equal(world.stairContact(stair.x,stair.z,f+1),false,'a different floor height is never claimed');
  assert.equal(world.towerLookups,count,'reuses support without another tower lookup');
  world.layer(null);
  assert.equal(world.stairContact(stair.x,stair.z,f),false,'does not claim an unlayered query');
  assert.equal(world.stairContact(1000,1000,world.ground(1000,1000)),true,'old Cannon Hill contact still works');

});
