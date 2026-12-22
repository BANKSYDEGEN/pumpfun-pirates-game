import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./helpers/threeLoader.mjs',import.meta.url);

// Low/High reruns use separate Node processes, like separate Harbor tabs.
globalThis.location=new URL('http://localhost/?coast=1');
const T=await import('three');
const F=await import('../js/island/foot.js');
const {createWalker}=await import('../js/onfoot/walker.js');
const low=process.env.PIRATES_TEST_DESCENT_TIER!=='high';
const canvas2D=new Proxy({
  measureText:s=>({width:s.length*10}),
  getImageData:(_x,_y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
},{get:(target,k)=>target[k]??(()=>canvas2D)});
function element(){return {style:{},getContext:()=>canvas2D,addEventListener(){}};}
globalThis.document={baseURI:location.href,createElement:element,createElementNS:element};
globalThis.addEventListener=()=>{};
globalThis.Image=class {};
// Run the native walker with the streaming idol offline.
// Never allow a network request during local coverage.
globalThis.fetch=request=>{
  const url=new URL(typeof request==='string'?request:(request.url??request.href));
  if(/^\/assets\/pirates\/pirate_male_v7_(?:lo|crew)\.glb$/.test(url.pathname))return new Promise(()=>{});
  throw Error('Unexpected offline gallery request: '+url);
};

const D=F.SKULL_DESCENT, O=F.SKULL;
const real=([x,y,z])=>[O.x-x,O.z-z];
const local=([x,z])=>[O.x-x,O.z-z];
const entrance=[[0,5.44],[0,-10.1],[-2.6,-9.6],[-4.1,-11],[-4.1,-17],[-3.7,-21.8],
  [1,-22.2],[5,-24],[6,-28],[6,-34],[5.3,-38.5],[5.48,-39.8]].map(local);
const junction=[...entrance,...D.routes.spine.map(real),real(D.hub)];
const arms={};
for(const name of ['west','east']){
  const approach=F.MAP_PATHS().areas.find(p=>p.id==='skull_lower_'+name);
  arms[name]=[...D.routes[name].map(real),...approach.pts.slice(1)];
}
test('the fork reaches the actual west and east Doubloon centre lines',()=>{
  for(const pts of Object.values(arms)){
    const [x,z]=pts.at(-1);
    const b=F.MAP_PATHS().B;
    assert.ok(b.some(([ax,az],i)=>{
      if(!i)return false;
      const [px,pz]=b[i-1],d=(z-pz)/(az-pz);
      return d>=0&&d<=1&&Math.abs(x-(px+d*(ax-px)))<.001;
    }));
  }
});
test('packed weather, camera and ground stay in the lower passages',async()=>{
  const {createCaveWeather}=await import('../js/weatherRoofs.js');
  const u=createCaveWeather(F,(x,z)=>[x,z]);
  const {data,width,height}=u.uCaveMap.value.image;
  const read=i=>(data[i]*256+data[i+1])*128/65535-112;
  for(const [x,y,z] of [...Object.values(D.routes).flat(),D.hub]){
    const a=O.x-x,b=O.z-z;
    const uv=new T.Vector3(a,b,1).applyMatrix3(u.uCaveUV.value);
    const i=(Math.floor(uv.x*width)+Math.floor(uv.y*height)*width)*4;
    assert.ok(read(i)<y&&read(i+2)>y+2.85,'weather at '+[a,b,y,read(i),read(i+2)]);
    const t=F.skullTunnelCam(a,O.y+y+1.5,b,a,O.y+y+7,b);
    assert.ok(t>0&&t<.37,'ceiling at '+[a,b,t]);
    if(F.H(a,b)-(O.y+y)>6)assert.equal(F.skullTunnelCam(a,F.H(a,b)+1.5,b,a,F.H(a,b)+6,b),null);
  }
});
test('walk both grades both ways, then cross west to east and east to west',t=>{
  const scene=new T.Scene(),mat=new T.MeshLambertMaterial(),MATS=new Proxy({},{get:()=>mat});
  const floor=F.createFoot({scene,MATS,OUT:MATS,low,atlas:{R:new Proxy({},{get:()=>[0,0,1,1]})},
    uTime:{value:0},uWaves:{value:0},decorHulls:false});
  for(const name of ['west','east']){
    const [x,y,z]=D.routes[name].at(-1),dir=name==='west'?1:-1;
    const a=O.x-x,b=O.y+y,c=O.z-z;
    floor.setLayer(b);
    assert.ok(floor.blocked(a,c+2.7,a-dir,c+2.7),'stone jamb');
    assert.equal(floor.blocked(a,c,a-dir*.1,c),false,'door clear');
    floor.setLayer(b+5.6);
    assert.ok(floor.groundAt(a+dir*2,c)>b+5,'supports the upper ridge');
    floor.setLayer(null);
  }
  const world={ground:floor.groundAt,stand:floor.groundAt,water:floor.waterAt,blocked:floor.blocked,layer:floor.setLayer,
    jumpCeiling:floor.jumpCeiling,
    camClamp(out,x,y,z){const t=F.skullTunnelCam(x,y,z,out.x,out.y,out.z);if(t!=null)out.lerp(new T.Vector3(x,y,z),1-t);}};
  const body=new T.Group();scene.add(body);
  const camera=new T.PerspectiveCamera();
  const walker=createWalker({camera,canvas:element(),world,
    pirate:{object:body,update(){}},touch:low,low,canExplore:()=>true});
  const w=walker.w;
  assert.equal(floor.skullMines,undefined,"new ore is decorative until authority is ready");
  // One continuous trip down the spiral via every cut and both ore faces.
  // The native walker remains on the cave layer across every sloping lip.
  const oreWalk=[...entrance];
  for(const [station,pt] of D.routes.spine.entries()){
    oreWalk.push(real(pt));
    const m=D.mines.find(c=>c.station===station);
    if(!m)continue;
    oreWalk.push(...m.path.map(real),real(m.nodes[0].stand),real(m.center),real(m.nodes[1].stand),
      ...m.path.toReversed().map(real),real(pt));
  }
  oreWalk.push(real(D.hub),...arms.east);
  let frames=0,worst=0;
  for(const way of [[...junction,...arms.west],[...junction,...arms.east],[...arms.west.toReversed(),real(D.hub),...arms.east],oreWalk]){
    for(const path of [way,way.toReversed()]){
      const [[x,z],[a,b]]=path;
      walker.enter(x,z,Math.atan2(a-x,b-z));
      for(const [u,v] of path.slice(1)){
        let tries=0;
        while(Math.hypot(w.x-u,w.z-v)>.14&&tries++<440){
          w.camYaw=Math.atan2(u-w.x,v-w.z);w.keys.KeyW=true;
          const old=w.y;
          walker.update(low?1/30:1/60);frames++;
          const step=Math.abs(w.y-old);worst=Math.max(step,worst);
          assert.ok(!w.air&&!w.swim&&step<.16,'fall or pop '+[w.x,w.z,w.y,old]);
          if(frames%17===0)floor.update(new T.Vector3(w.x,w.y+1.5,w.z),frames/30);
          const h=D.floor(O.x-w.x,O.z-w.z);
          if(h!=null)assert.ok(Math.abs(w.y-h-O.y)<.05,'wrong layer '+[w.x,w.y,w.z,h+O.y]);
        }
        if(tries>=440){
          floor.setLayer(w.y);
          const a=w.x+.09*Math.sin(w.camYaw),b=w.z+.09*Math.cos(w.camYaw);
          assert.fail('stuck '+[w.x,w.y,w.z]+' heading to '+[u,v]+' '+floor.whyBlocked(a,b,w.x,w.z));
        }
      }
    }
  }
  const root=scene.getObjectByName('skull_descent');
  assert.ok(root.children.length>=10);
  let faces=0;
  root.traverse(o=>{if(o.isMesh){
    const g=o.geometry;
    faces+=g.index.count/3;
    for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite));
  }});
  t.diagnostic(JSON.stringify({low,frames,worst,faces}));
});

test('full-speed jump down the steep west branch stays below the vault',async()=>{
  const {placeBody,jumpBody,newBody,stepBody}=await import('../js/onfoot/physics.js');
  const body=newBody();
  const world={ground:(x,z)=>O.y+D.floor(O.x-x,O.z-z),water:()=>null,jumpCeiling:F.skullJumpCeiling};
  const [x,z]=real(D.routes.west[2]);
  placeBody(body,world,x,z);
  jumpBody(body,1.3);
  let max=0,hit=false;
  for(let i=1;i<=50;i++){
    const [a,b]=real(D.routes.west[2+Math.floor(i/5)]);
    stepBody(body,world,a,b,1/30,9.2);
    const height=body.y-world.ground(a,b);
    max=Math.max(max,height);hit||=height>1.75;
    assert.ok(height<1.81&&height>=-.01);
  }
  assert.ok(hit&&max>1.7&&!body.air);
});

test('stone surfaces span each passage and the terrain has open doorways',async()=>{
  const {createLowerGallery}=await import('../js/island/skullVault.js');
  const {skullTunnelBuild}=await import('../js/island/skullCaveArt.js');
  const lower=createLowerGallery(D,low,{value:1},[]);
  lower.update(new T.Vector3(),true);lower.root.updateMatrixWorld(true);
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide}),parts=[];
  lower.root.traverse(o=>{if(o.isMesh&&o.name.startsWith('skull_lower_'))parts.push(o);});
  const old=skullTunnelBuild(low,D).map(({g})=>{
    const mesh=new T.Mesh(g,mat);mesh.position.copy(O);mesh.rotation.y=Math.PI;mesh.updateMatrixWorld();return mesh;
  });
  const {X0,Z0,G,CH}=F.TERRAIN;
  const chunk=(x,z)=>new T.Mesh(F.chunkGeo(Math.floor((x-X0)/(G*CH)),Math.floor((z-Z0)/(G*CH)),low?2:1),mat);
  const terrain=[chunk(24,472),chunk(15,472),chunk(65,440),chunk(148,384),chunk(160,384),chunk(172,384)];
  const ray=new T.Raycaster(),up=new T.Vector3(0,1,0),down=new T.Vector3(0,-1,0);
  for(const [x,y,z] of [...Object.values(D.routes).flat(),D.hub]){
    const p=new T.Vector3(O.x-x,O.y+y+1.48,O.z-z);
    // Sample the inside face at the two open ends, clear of rotation roundoff.
    if(p.x===160)p.x-=.002;
    if(p.x===24)p.x+=.002;
    ray.far=5;ray.set(p,down);
    const floor=ray.intersectObjects(z>-44?[...parts,...old]:parts)[0];
    assert.ok(floor&&Math.abs(floor.distance-1.455)<.045,'floor at '+p.toArray());
    ray.set(p,up);
    const ceiling=ray.intersectObjects(z>-44?[...parts,...old]:parts)[0];
    assert.ok(ceiling&&ceiling.distance>1.84,'roof at '+p.toArray());
  }
  for(const name of ['west','east']){
    const [x,y,z]=D.routes[name].at(-1),dir=name==='west'?1:-1;
    // From the approach, the arch must merge into solid hillside rather
    // than show daylight above it. Check a fan over the lintel as well.
    for(let h=4.3;h<=8.5;h+=.2)for(const off of [-1.9,0,1.9]){
      ray.far=14;ray.set(new T.Vector3(O.x-x-3*dir,O.y+y+h,O.z-z+off),new T.Vector3(dir,0,0));
      assert.ok(ray.intersectObjects([...parts,...terrain]).length,'open crown '+[name,h,off]);
    }
    for(const h of [.45,1.55,2.3])for(const off of [-1,0,1]){
      const offset=name==='east'?.18:4;
      ray.far=h<1?offset+1.6:offset+4;ray.set(new T.Vector3(O.x-x-offset*dir,O.y+y+h,O.z-z+off),new T.Vector3(dir,0,0));
      assert.equal(ray.intersectObjects([...parts,...terrain]).length,0,'blocked '+[name,h,off]);
    }
  }
  const [x,y,z]=D.routes.spine[0];
  const direction=new T.Vector3(-.68,-.19,.73).normalize();
  const p=new T.Vector3(O.x-x,O.y+y+1.5,O.z-z).addScaledVector(direction,-1.55);
  ray.far=3.1;ray.set(p,direction);
  assert.equal(ray.intersectObjects([...parts,...old]).length,0,'the old wall is open');
});
