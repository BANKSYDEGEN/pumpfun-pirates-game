import {register} from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';
register('./helpers/threeLoader.mjs',import.meta.url);
// COAST_ON is fixed when the coast module is first evaluated. Match a real
// Harbor tab before importing the island or its stair module.
globalThis.location=new URL('http://localhost/?coast=1');
const THREE=await import('three');
const {ASCENT,RAMP,hillWorks,rampY,stairTreadAt}=await import('../js/island/batteryWorks.js');
const {newBody,placeBody,stepBody}=await import('../js/onfoot/physics.js');

test('Cannon Hill rendered High/Low treads and landings match solid contact, including bevels', () => {
  let samples=0;
  const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0),0,40);
  for(const low of [false,true]) {
    const art=hillWorks(low,[],[],true);
    art.updateMatrixWorld(true);
    for(const side of [-3.45,0,3.45]) for(let i=0;i<1040;i++){
      const lx=RAMP.lx0+.003+i*.05, floor=stairTreadAt(lx,side);
      ray.ray.origin.set(lx,rampY(lx)+.30,side);
      const top=ray.intersectObject(art,true)[0]?.point.y;
      assert.ok(top!==undefined&&Math.abs(top-floor)<.028,`quality low=${low} floor/mesh at ${lx},${side}: ${floor}/${top}`);
      samples++;
    }
  }
  assert.equal(samples,6240);
  assert.equal(stairTreadAt(145,4.01),null);
  assert.equal(stairTreadAt(121.99,0),null);
  assert.equal(stairTreadAt(174.01,0),null);
  const run=(RAMP.lx1-RAMP.lx0-ASCENT.rest*(ASCENT.flights-1))/ASCENT.flights;
  for(let i=0;i<ASCENT.flights-1;i++){
    const lx=RAMP.lx0+i*(run+ASCENT.rest)+run;
    assert.equal(stairTreadAt(lx+.1,0),stairTreadAt(lx+ASCENT.rest-.1,0));
  }
});

test('the body solver carries captain and crew up and down each tread at 60 Hz and 24 Hz',()=>{
  const world={
    ground:(x,z)=>stairTreadAt(x,z)??rampY(x),
    stairContact:(x,z)=>stairTreadAt(x,z)!==null,
    water:()=>null,
  };
  for(const hz of [24,60])for(const speed of [3.1,5.4])for(const direction of [-1,1]) {
    const b=newBody(),begin=direction===1?121.8:174.2;
    placeBody(b,world,begin,0);
    let prev=b.y;
    for(let i=0;i<Math.ceil(52.4*hz/speed);i++){
      const x=begin+(i+1)*speed*direction/hz;
      stepBody(b,world,x,0,1/hz,speed);
      if(stairTreadAt(x,0)!==null){
        assert.equal(b.y,world.ground(x,0));
        assert.equal(b.air,false);
        assert.ok(Math.abs(prev-b.y)<.205);
      }
      prev=b.y;
    }
  }
});

test('real island floor and stair blocking carry every lane in both directions, even over lowered terrain', async()=>{
  const F=await import('../js/island/foot.js');
  const CO=await import('../js/island/coast.js');
  const mat=new THREE.MeshLambertMaterial(), MATS=new Proxy({},{get:()=>mat});
  const atlas={R:new Proxy({},{get:()=>[0,0,1,1]})};
  const prevImage=globalThis.Image,prevCreate=globalThis.document?.createElement,prevCreateNS=globalThis.document?.createElementNS;
  const ctx=new Proxy({measureText:s=>({width:10*s.length}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(t,k)=>t[k]??(()=>ctx)});
  globalThis.Image=class {};
  globalThis.document??={};
  globalThis.document.createElement=()=>({style:{},getContext:()=>ctx});
  globalThis.document.createElementNS=()=>({addEventListener(){}});
  try {
    const floor=F.createFoot({scene:new THREE.Scene(),MATS,OUT:MATS,low:true,atlas,uTime:{value:0},uWaves:{value:0},decorHulls:false});
    for(const side of [-3.45,0,3.45]) for(const sign of [-1,1]){
      let p=CO.t2w(sign===1?121.0:175.1,side);
      for(let i=1;i<=1082;i++){
        const lx=(sign===1?121.0:175.1)+sign*i*.05, q=CO.t2w(lx,side);
        assert.equal(floor.blocked(...q,...p),false,`stage blocker at ${lx}, ${side} in dir ${sign}: ${floor.whyBlocked(...q,...p)}`);
        const tread=stairTreadAt(lx,side);
        if(tread!==null)assert.ok(Math.abs(floor.groundAt(...q)-tread)<.001,
          `native coast floor at ${lx}, ${side} in dir ${sign}: ${floor.groundAt(...q)} vs ${tread}`);
        p=q;
      }
    }
    assert.equal(floor.blocked(...CO.t2w(145,4.3),...CO.t2w(145,3.9)),true,'stone parapet still blocks lateral exit');
    const pos=CO.t2w(146.27,.2),g=F.TERRAIN;
    const i=Math.floor((pos[0]-g.X0)/g.G),j=Math.floor((pos[1]-g.Z0)/g.G);
    const ids=[g.IDX(i,j),g.IDX(i+1,j),g.IDX(i,j+1),g.IDX(i+1,j+1)],original=ids.map(q=>g.delta.get(q)||0);
    const solid=floor.groundAt(...pos);
    try {
      g.set(ids.map(q=>[q,-.9]));
      assert.ok(solid-F.H(...pos)>.8,'nominal terrain falls below the drawn stair');
      assert.ok(Math.abs(floor.groundAt(...pos)-solid)<1e-6,'physical treads keep supporting the body');
      g.set(ids.map(q=>[q,2]));
      assert.ok(Math.abs(floor.groundAt(...pos)-solid)<1e-6,'edited earth cannot cover authored steps');
      assert.ok(F.H(...pos)<solid,'effective terrain remains below the stone tread');
      assert.ok(ids.every(q=>g.delta.get(q)===2),'original saved terrain edit remains intact');
    } finally {g.set(ids.map((q,i)=>[q,original[i]]));}
  } finally {
    globalThis.Image=prevImage;
    globalThis.document.createElement=prevCreate;
    globalThis.document.createElementNS=prevCreateNS;
  }
});
