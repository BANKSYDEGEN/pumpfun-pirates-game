// The ordinary area route remains a continuous layered approximation. The
// native Harbor walker must plant on the authored top of the selected tread.
import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
globalThis.location=new URL('http://localhost/?coast=1');
globalThis.addEventListener=()=>{};
const T=await import('three');
const F=await import('../js/island/foot.js');
const {TOWERS,RISE,towerFloor,inWorld,local}=await import('../js/island/areas/roostSite.js');
const {buildTower}=await import('../js/island/areas/roost.js');
const {disposeGuildHall}=await import('../js/island/guildFinish.js');
const {createWalker}=await import('../js/onfoot/walker.js');
F.buildInland(new Proxy({},{get:()=>[0,0,1,1]}),true,[]);
const src=readFileSync(new URL('../js/dock/world.js',import.meta.url),'utf8');
const exactWorld=new Function('F',`
  let lhLayer=null;
  const lighthouse=null,stacks={height:()=>null},activeDeck=()=>null,toF=(x,z)=>[x,z],wrecks=null;
  const foot={groundAt:(x,z,contact)=>F.areaDeckAt(x,z,contact)??F.H(x,z),batteryTreadAt:()=>null};
`+src.slice(src.indexOf('  let beaconFloor='),src.indexOf('  // Use the same diminishing swell'))+`
  return {ground,stairContact,water:F.waterAt,
    layer:y=>{lhLayer=y;F.setLayer(y);},blocked:(x,z)=>F.hitCollider(x,z,.45)};
`);
const polar=(r,a)=>[r*Math.sin(a),r*Math.cos(a)];
const flag=[[0,3.34],...Array.from({length:481},(_,i)=>polar(3.34,i/480*6*Math.PI)),
  ...Array.from({length:15},(_,i)=>polar(3.34,(i+1)/15*Math.PI/6)),polar(6.62,Math.PI/6),
  ...Array.from({length:15},(_,i)=>polar(6.62,(14-i)/15*Math.PI/6))];

for(const low of [true,false])for(const t of TOWERS)test(`${low?'Low':'High'} ${t.id}: real walker feet land on rendered treehouse treads`,()=>{
  const model=buildTower(t,low,false);model.updateMatrixWorld(true);
  const art=model.getObjectByName(t.id+'_spiral_masonry'),world=exactWorld(F),actor=new T.Group();
  try{
    const walker=createWalker({world,low,camera:new T.PerspectiveCamera(),canvas:{addEventListener(){}},
      pirate:{object:actor,update(){}}});
    const W=walker.w, dt=low?1/30:1/60;
    walker.enter(...inWorld(t,-6,3.34),0);W.eyeView=true;
    for(const dir of [1,-1]){
      let frame=0, samples=0, peak=0;
      walker.onKey({code:'KeyW'},true);
      for(const p of dir>0?flag:[...flag].reverse().concat([[-6,3.34]])){
        const [x,z]=inWorld(t,...p);
        for(let i=0;Math.hypot(W.x-x,W.z-z)>.09;i++){
          assert.ok(i<220,'authored entrance or gallery landing did not block');
          W.camYaw=Math.atan2(x-W.x,z-W.z);walker.update(dt);
          assert.ok(!W.air&&!W.swim,'kept a supported landing');
          if(++frame%6!==0)continue;
          const [a,b]=local(t,W.x,W.z),r=Math.hypot(a,b);
          if(r<3.1||r>3.57||W.y-t.y<.25||W.y-t.y>17.02)continue;
          // Use the independent, retained continuous path only as a band
          // selector for the ray. The ray checks the real visible plank top.
          const old=towerFloor(W.x,W.z,W.y);
          const ray=new T.Raycaster(new T.Vector3(W.x,old+.215,W.z),new T.Vector3(0,-1,0),0,.32);
          const hit=ray.intersectObject(art,false).find(h=>h.point.y>old-.034&&h.point.y<old+.205);
          if(hit){samples++;peak=Math.max(peak,Math.abs(actor.position.y-hit.point.y));}
        }
      }
      walker.onKey({code:'KeyW'},false);
      assert.ok(samples>58,'sampled real treads across all three windings');
      assert.ok(peak<.012,`feet departed from visible treads by ${peak.toFixed(4)} m`);
      assert.ok(Math.abs(W.y-(dir>0?t.y+RISE:t.y))<.025,'stood on the intended gallery/ground floor');
    }
    const [x,z]=inWorld(t,...polar(3.34,Math.PI*.62));
    world.layer(t.y+2);
    const surface=world.ground(x,z);
    const route=towerFloor(x,z,t.y+2);
    assert.ok(surface>route&&surface-route<.192,'only live feet use solid treads');
    assert.equal(world.stairContact(x,z,surface),true);
    world.layer(null);
    assert.equal(world.stairContact(x,z,surface),false,'an unlayered query cannot acquire the stair');
  }finally{world.layer(null);disposeGuildHall(model);}
});
