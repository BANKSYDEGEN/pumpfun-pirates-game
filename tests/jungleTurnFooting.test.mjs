import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./helpers/threeLoader.mjs',import.meta.url);

// Low/High reruns use separate Node processes, like separate Harbor tabs.
globalThis.location=new URL('http://localhost/?coast=1');
const T=await import('three');
const F=await import('../js/island/foot.js');
const {createWalker}=await import('../js/onfoot/walker.js');
const {makeTrail,makeMover,followStep}=await import('../js/onfoot/followPath.js');
const {newBody,placeBody,stepBody,poseBody}=await import('../js/onfoot/physics.js');
const {terrainProbeGeometry}=await import('../js/island/forestHorizon.js');
const low=process.env.PIRATES_TEST_JUNGLE_TIER!=='high';
const canvas2D=new Proxy({
  measureText:s=>({width:s.length*10}),
  getImageData:(_x,_y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
},{get:(target,k)=>target[k]??(()=>canvas2D)});
function element(){return {style:{},getContext:()=>canvas2D,addEventListener(){}};}
globalThis.document={baseURI:location.href,createElement:element,createElementNS:element};
globalThis.addEventListener=()=>{};
globalThis.Image=class {};
// The test renders terrain geometry and collision, not the streaming idol.
// Never allow a network request during local coverage.
globalThis.fetch=request=>{
  const url=new URL(typeof request==='string'?request:(request.url??request.href));
  if(/^\/assets\/pirates\/pirate_male_v7_(?:lo|crew)\.glb$/.test(url.pathname))return new Promise(()=>{});
  throw Error('Unexpected offline trail request: '+url);
};

test('Jungle Trail turn: native captain and breadcrumb followers stay aligned with streamed terrain',t=>{
  const scene=new T.Scene(),mat=new T.MeshLambertMaterial(),MATS=new Proxy({},{get:()=>mat});
  const floor=F.createFoot({scene,MATS,OUT:MATS,low,atlas:{R:new Proxy({},{get:()=>[0,0,1,1]})},
    uTime:{value:0},uWaves:{value:0},decorHulls:false});
  const {X0,Z0,G}=F.TERRAIN,pt=[16.42,-407.97];
  const i=Math.floor((pt[0]-X0)/(80*G)),j=Math.floor((pt[1]-Z0)/(80*G));
  floor.update(new T.Vector3(pt[0]-1,34,pt[1]-7),0);
  const actual=scene.getObjectByName('chunk_'+i+'_'+j);
  assert.ok(actual?.visible&&actual.geometry.index.count>0,'the native stream produced this terrain');
  const scratch=new T.BufferGeometry(),surface=new T.Mesh(actual.geometry,actual.material);
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,65);
  const drawn=(x,z)=>{
    const chunk=scene.getObjectByName('chunk_'+Math.floor((x-X0)/(80*G))+'_'+Math.floor((z-Z0)/(80*G)));
    assert.ok(chunk?.visible,'near terrain stays loaded');
    surface.geometry=terrainProbeGeometry(chunk.geometry,x,z,scratch);
    ray.ray.origin.set(x,floor.groundAt(x,z)+3,z);
    return ray.intersectObject(surface,false)[0]?.point.y;
  };
  // The actual unrefined Low mesh was 0.258m below the native floor here.
  assert.ok(Math.abs(floor.groundAt(...pt)-drawn(...pt))<.025);
  const way=F.MAP_PATHS().areas.find(p=>p.id==='jungle_trail').pts.filter(([,z])=>z>=-419&&z<=-398);
  const world={ground:floor.groundAt,stand:floor.groundAt,water:floor.waterAt,blocked:floor.blocked,layer:floor.setLayer};
  const body=new T.Group();scene.add(body);
  const walker=createWalker({camera:new T.PerspectiveCamera(),canvas:element(),world,
    pirate:{object:body,update(){}},touch:low,low,canExplore:()=>true});
  let peak=0,crewPeak=0,frames=0,crewCrossings=0;
  for(const route of [way,[...way].reverse()]){
    const [x,z]=route[0],[nx,nz]=route[1];
    walker.enter(x,z,Math.atan2(nx-x,nz-z));
    const dt=low?1/30:1/60,trail=makeTrail(),crew=Array.from({length:low?2:3},(_,i)=>({
      x,z,y:walker.w.y,yaw:walker.w.yaw,speed:0,idleT:0,look:0,stuck:0,body:newBody(),obj:new T.Group(),
      env:{trail,back:[2.4,4,5.6][i],side:[-1.1,1.1,0][i],i}
    }));
    const free=(x,z,px,pz)=>!floor.blocked(x,z,px,pz);
    const move=makeMover(floor.blocked,[.6,-.6,1.2,-1.2]);
    for(const c of crew)placeBody(c.body,world,x,z);
    for(const [a,b] of route.slice(1)){
      let count=0;
      const w=walker.w;
      while(Math.hypot(a-w.x,b-w.z)>.148&&count++<900){
        w.camYaw=Math.atan2(a-w.x,b-w.z);w.keys.KeyW=true;walker.update(dt);
        assert.ok(!w.air&&!w.swim,`unexpected fall or swim: ${w.x},${w.z}`);
        const y=drawn(w.x,w.z);
        assert.ok(Number.isFinite(y),'drawn terrain under feet');
        peak=Math.max(peak,Math.abs(body.position.y-y));frames++;
        trail.push(w.x,w.z);
        for(const c of crew){
          floor.setLayer(c.body.y);
          try{
            assert.notEqual(followStep(c,w,dt,{...c.env,free,move}),'tp','crew never teleports over the turn');
          }finally{floor.setLayer(null);}
          stepBody(c.body,world,c.x,c.z,dt,c.speed);
          poseBody(c.obj,c.body,c.x,c.z,c.yaw,c.speed,0);
          assert.ok(!c.body.air&&!c.body.swim);
          if(Math.abs(c.z-pt[1])<1.0)crewCrossings++;
          crewPeak=Math.max(crewPeak,Math.abs(c.obj.position.y-drawn(c.x,c.z)));
        }
      }
      w.keys.KeyW=false;
      assert.ok(Math.hypot(a-w.x,b-w.z)<.15,`walker could not reach ${a},${b}`);
    }
  }
  scratch.dispose();
  t.diagnostic(JSON.stringify({low,frames,peak,crewPeak,crewCrossings,triangles:actual.geometry.index.count/3}));
  assert.ok(frames>240&&crewCrossings>35&&peak<.10&&crewPeak<.12,`captain/crew errors ${peak}/${crewPeak}m`);
});
