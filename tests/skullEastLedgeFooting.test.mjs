import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./helpers/threeLoader.mjs',import.meta.url);

// Low/High reruns use separate Node processes, like separate Harbor tabs.
globalThis.location=new URL('http://localhost/?coast=1');
const T=await import('three');
const F=await import('../js/island/foot.js');
const {createWalker}=await import('../js/onfoot/walker.js');
const {terrainProbeGeometry}=await import('../js/island/forestHorizon.js');
const low=process.env.PIRATES_TEST_LEDGE_TIER!=='high';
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
  throw Error('Unexpected offline ledge request: '+url);
};

test('outside Skull Cave ledge: native walker and streamed terrain support the same path both ways',t=>{
  const scene=new T.Scene(),mat=new T.MeshLambertMaterial(),MATS=new Proxy({},{get:()=>mat});
  const floor=F.createFoot({scene,MATS,OUT:MATS,low,atlas:{R:new Proxy({},{get:()=>[0,0,1,1]})},
    uTime:{value:0},uWaves:{value:0},decorHulls:false});
  const {X0,Z0,G}=F.TERRAIN,pt=[111.0625,192.001];
  const i=Math.floor((pt[0]-X0)/(80*G)),j=Math.floor((pt[1]-Z0)/(80*G));
  floor.update(new T.Vector3(pt[0]-1,122,pt[1]-7),0);
  const actual=scene.getObjectByName('chunk_'+i+'_'+j);
  assert.ok(actual?.visible&&actual.geometry.index.count>0,'the native stream produced this terrain');
  const scratch=new T.BufferGeometry(),surface=new T.Mesh(actual.geometry,actual.material);
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,65);
  const drawn=(x,z)=>{
    surface.geometry=terrainProbeGeometry(actual.geometry,x,z,scratch);
    ray.ray.origin.set(x,floor.groundAt(x,z)+3,z);
    return ray.intersectObject(surface,false)[0]?.point.y;
  };
  // Current terrain streams at step=2 on Low or step=1 on High. It lost
  // 2.945 m of shoreline shoulder on Low at this formerly floating point.
  assert.ok(Math.abs(floor.groundAt(...pt)-drawn(...pt))<.025);
  const way=F.MAP_PATHS().areas.find(p=>p.id==='skull_east_ledge').pts.filter(([,z])=>z>=182&&z<=202).reverse();
  const world={ground:floor.groundAt,stand:floor.groundAt,water:floor.waterAt,blocked:floor.blocked,layer:floor.setLayer};
  const body=new T.Group();scene.add(body);
  const walker=createWalker({camera:new T.PerspectiveCamera(),canvas:element(),world,
    pirate:{object:body,update(){}},touch:low,low,canExplore:()=>true});
  let peak=0,frames=0;
  for(const route of [way,[...way].reverse()]){
    const [x,z]=route[0],[nx,nz]=route[1];
    walker.enter(x,z,Math.atan2(nx-x,nz-z));
    for(const [a,b] of route.slice(1)){
      let count=0;
      const w=walker.w;
      while(Math.hypot(a-w.x,b-w.z)>.148&&count++<900){
        w.camYaw=Math.atan2(a-w.x,b-w.z);w.keys.KeyW=true;walker.update(low?1/30:1/60);
        assert.ok(!w.air&&!w.swim,`unexpected fall or swim: ${w.x},${w.z}`);
        const y=drawn(w.x,w.z);
        assert.ok(Number.isFinite(y),'drawn terrain under feet');
        peak=Math.max(peak,Math.abs(body.position.y-y));frames++;
      }
      w.keys.KeyW=false;
      assert.ok(Math.hypot(a-w.x,b-w.z)<.15,`walker could not reach ${a},${b}`);
    }
  }
  surface.material=undefined;scratch.dispose();
  t.diagnostic(JSON.stringify({low,frames,peak,triangles:actual.geometry.index.count/3}));
  assert.ok(frames>240&&peak<.14,`body and terrain diverge by ${peak}m`);
});
