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
  if(/^\/assets\/pirates\/pirate_male_(?:v7_(?:lo|crew)|v6_hi)\.glb$/.test(url.pathname))return new Promise(()=>{});
  throw Error('Unexpected offline gallery request: '+url);
};

const D=F.FALLS_PASSAGE,O=D.origin;
const {northMouths}=await import('../js/island/fallsPassage.js');
const {createLowerGallery}=await import('../js/island/skullVault.js');
const real=([x,y,z])=>[O.x-x,O.z-z];
const junction=[[-206,-194.1],[-202,-194.1],...D.routes.spine.map(real),real(D.hub)];
const arms={};
for(const m of northMouths)arms[m.name]=[...D.routes[m.name].map(real),[m.x,m.z-(m.name==='east'?23.9:12)]];

test('walk the waterfall, west and east connections in both directions',t=>{
  const scene=new T.Scene(),mat=new T.MeshLambertMaterial(),MATS=new Proxy({},{get:()=>mat});
  const floor=F.createFoot({scene,MATS,OUT:MATS,low,atlas:{R:new Proxy({},{get:()=>[0,0,1,1]})},
    uTime:{value:0},uWaves:{value:0},decorHulls:false});
  const grotto=F.FOOT_POIS.find(p=>p.id==='lagoon_grotto');
  assert.deepEqual([grotto?.x,grotto?.z],[-206,-195],'story anchor still resolves after removing the interaction');
  floor.setLayer(21);
  assert.ok(!F.hitCollider(-206,-196.8),'no centre obstacle');
  assert.ok(!D.prop(-206,-196.8),'no hidden vault prop');
  assert.ok(!floor.blocked(-206,-196.8,-206,-196.6),'open on the old pickup spot');
  assert.ok(!floor.blocked(-202,-198.94,-202,-198.78));
  assert.ok(!floor.blocked(-209,-198.94,-209,-198.35),'old back wall is open');
  assert.ok(floor.blocked(-215.4,-199,-214,-199),'new side wall');
  assert.ok(!F.AREA_DECKS.some(d=>d.id?.startsWith('lagoon_stone_')));
  floor.setLayer(null);
  const world={ground:floor.groundAt,stand:floor.groundAt,water:floor.waterAt,blocked:floor.blocked,layer:floor.setLayer,
    jumpCeiling:floor.jumpCeiling,
    camClamp(out,x,y,z){const t=F.skullTunnelCam(x,y,z,out.x,out.y,out.z);if(t!=null)out.lerp(new T.Vector3(x,y,z),1-t);}};
  const body=new T.Group();scene.add(body);
  const camera=new T.PerspectiveCamera();
  const walker=createWalker({camera,canvas:element(),world,
    pirate:{object:body,update(){}},touch:low,low,canExplore:()=>true});
  const w=walker.w;
  // Swim in along the centre line and both side lanes,
  // pass the old wall, then turn around and swim back out.
  const terrain=F.TERRAIN,original=terrain.dump(),cliff={...original};
  for(const x of [-212,-208,-204,-200]){
    cliff[terrain.IDX(...terrain.cell(x,-200))]=-150;
    cliff[terrain.IDX(...terrain.cell(x,-196))]=850;
  }
  for(const saved of [original,cliff])try{
    terrain.replace(saved);
    for(const side of [0,-1,1]){
      const x=-206+3.2*side;
      const trail=[[x,-173],[x,-188],[x,-201],[-206,-207],[-206,-217]];
      walker.enter(x,-173,Math.PI);
      let wet=0,dry=0;
      for(const [u,v] of [...trail.slice(1),...trail.toReversed().slice(1)]){
        let tries=0;
        while(Math.hypot(w.x-u,w.z-v)>.14&&tries++<450){
          w.camYaw=Math.atan2(u-w.x,v-w.z);w.keys.KeyW=true;walker.update(low?1/30:1/60);
          if(w.z> -182&&w.swim)wet++;
          if(w.z< -190){
            assert.ok(!w.swim&&Math.abs(w.y-21)<.2,'dry floor '+[w.x,w.y,w.z]);
            dry++;
          }
        }
        assert.ok(tries<450,'swim stuck '+[w.x,w.y,w.z,u,v,floor.whyBlocked(w.x,w.z-.15,w.x,w.z)]);
      }
      assert.ok(w.swim&&wet&&dry,'returns to open water');
      walker.exit?.();
    }
  }finally{terrain.replace(original);}
  let frames=0,worst=0;
  for(const way of [[...junction,...arms.west],[...junction,...arms.east],[...arms.west.toReversed(),real(D.hub),...arms.east]]){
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
          assert.ok(!w.air&&!w.swim&&step<.205,'fall or pop '+[w.x,w.z,w.y,old]);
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
  const root=scene.getObjectByName('falls_passage');
  for(const q of D.spans.filter((_,i)=>i%32===0)){
    const [x,z]=real(q.a);floor.update(new T.Vector3(x,O.y+q.a[1]+1.6,z),frames/30);
  }
  assert.ok(root.children.length>=28);
  let faces=0;
  root.traverse(o=>{if(o.isMesh){
    const g=o.geometry;
    faces+=g.index.count/3;
    for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite));
  }});
  t.diagnostic(JSON.stringify({low,frames,worst,faces}));
});

test('entrance hall and both north portals are open at eye level with a solid roof',()=>{
  const mesh=g=>new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}));
  const hit=(a,[x,y,z],[u,v,w],limit)=>new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(u,v,w),0,limit).intersectObjects(a);
  for(const step of [1,2]){
    const gallery=createLowerGallery(D,step===2,{value:0},[]);
    gallery.update(new T.Vector3(-206,22.6,-199));
    gallery.root.updateMatrixWorld(true);
    const room=[mesh(F.chunkGeo(2,1,step)),gallery.root];
    for(const x of [-203,-202,-201]){
      assert.equal(hit(room,[x,22.58,-196],[0,0,-1],9).length,0,'grotto '+[x,step]);
      assert.ok(hit(room,[x,22.58,-201],[0,1,0],32).length);
    }
    for(const x of [-209,-206,-203]){
      assert.equal(hit(room,[x,22.58,-185],[0,0,-1],27).length,0,'open entry '+[step,x]);
    }
    assert.equal(hit(room,[-206,22.58,-208],[0,0,-1],13).length,0,'tunnel joins hall');
    assert.ok(hit(room,[-206,22.58,-206],[0,1,0],12).length,'vault spans the room');
    for(const {name,x,y,z} of northMouths){
      const ridge=[mesh(F.chunkGeo(name==='west'?1:3,0,step))];
      for(const dx of [-1,0,1]){
        assert.equal(hit(ridge,[x+dx,y+1.58,z-3],[0,0,1],10).length,0,'mouth '+[name,dx,step]);
        assert.ok(hit(ridge,[x+dx,y+1.58,z+2],[0,1,0],36).length);
      }
    }
  }
});

test('coarse and editor terrain cannot draw a wall across the grotto doorway',()=>{
  for(const step of [4,8]){
    const terrain=new T.Mesh(F.chunkGeo(2,1,step),new T.MeshBasicMaterial({side:T.DoubleSide}));
    const hit=(x,y,z,dx,dy,dz,far)=>new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz),0,far).intersectObject(terrain);
    for(const x of [-203,-202,-201]){
      assert.equal(hit(x,22.58,-195,0,0,-1,8).length,0,'blocked coarse portal '+[step,x]);
      assert.ok(hit(x,22.58,-201,0,1,0,32).length,'missing roof '+[step,x]);
    }
    terrain.geometry.dispose();terrain.material.dispose();
  }
});

test('lake, jump clearance, third person and packed weather at actual walking heights',async()=>{
  const {createCaveWeather}=await import('../js/weatherRoofs.js');
  const u=createCaveWeather(F,(x,z)=>[37-z,x-9]);
  const {data,width,height}=u.uCaveMap.value.image;
  const row=Math.round(u.uCaveLimit.value.y*height);
  let surface=0;
  for(const p of [...D.routes.spine,...D.routes.west,...D.routes.east,D.hub]){
    const [x,z]=real(p),y=p[1]+O.y;
    F.setLayer(y);
    assert.equal(F.waterAt(x,z),null);
    assert.ok(Math.abs(F.skullJumpCeiling(x,z,y)-y-3.55)<.01);
    const clip=F.skullTunnelCam(x,y+1.55,z,x,y+8,z);
    assert.ok(clip>0&&clip<.4,'ceiling at '+[x,y,z,clip]);
    const q=new T.Vector3(z+9,37-x,1).applyMatrix3(u.uFallsUV.value);
    const i=Math.floor(q.x*2),j=Math.floor(q.y*2);
    const offset=4*((row+(j>>1))*width+(i>>1))+(j&1)*2+(i&1);
    assert.ok(Math.abs((data[offset]-1)/8-y)<.25,'shelter at '+[x,y,z]);
    F.setLayer(67);
    if(F.waterAt(x,z)>50)surface++;
  }
  assert.ok(surface>10);
  F.setLayer(null);
});

test('non-folding floor, protected surface layer and continuous walls',()=>{
  const area=(a,b,c)=>(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
  for(const {a,b,c,d,name,index} of D.spans){
    assert.ok(area(a,c,d)*area(a,d,b)>0,'folded tread '+[name,index]);
    const [x,z]=real(D.routes[name][index]),y=D.routes[name][index][1]+O.y;
    assert.ok(Math.abs(D.bed(x,z,.8)-y)<.001);
    if(F.H(x,z)>y+7)assert.equal(D.level(x,z,F.H(x,z)),null);
    const [u,v]=real(c);
    assert.equal(D.block(u,v,x,z,y),true,'wall at '+[name,index]);
  }
  for(const p of D.lamps){
    const [x,z]=real(p);assert.ok(D.prop(x,z));
  }
  assert.equal(D.camera(-202,22.6,-204,-202,22.6,-208),1);
  const clip=D.camera(-202,22.6,-204,-191,22.6,-204);
  assert.ok(clip>.48&&clip<.76,'camera reaches the new wall');
  assert.equal(D.camera(-206,22.6,-201,-206,25.4,-193),1,'clear third person view across the old wall');
});

test('persisted cliff edits cannot bury the centre of the hall at any detail tier',()=>{
  const E=F.TERRAIN,original=E.dump(),edited={...original};
  for(const x of [-212,-208,-204,-200]){
    edited[E.IDX(...E.cell(x,-200))]=-150;
    edited[E.IDX(...E.cell(x,-196))]=850;
  }
  try{
    E.replace(edited);F.setLayer(21);
    assert.ok(F.H(-208,-200)>40,'reproduce the legacy cliff');
    for(const step of [1,2,4,8]){
      const g=F.chunkGeo(2,1,step),mesh=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}));
      for(let x=-211;x<=-201;x+=.5){
        for(const y of [21.26,22.65,24.98]){
          const ray=new T.Raycaster(new T.Vector3(x,y,-187.5),new T.Vector3(0,0,-1),0,26);
          assert.equal(ray.intersectObject(mesh).length,0,'cliff '+[x,y,step]);
        }
        assert.equal(D.level(x,-197,21),21);
        assert.equal(F.waterAt(x,-197),null);
      }
      g.dispose();mesh.material.dispose();
    }
    assert.equal(E.dump()[E.IDX(...E.cell(-208,-200))],-150);
  }finally{F.setLayer(null);E.replace(original);}
});
