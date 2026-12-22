import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./helpers/threeLoader.mjs', import.meta.url);
globalThis.location = { search: '?coast=1' };
const F = await import('../js/island/foot.js');
const CO = await import('../js/island/coast.js');
const { newBody, placeBody, stepBody } = await import('../js/onfoot/physics.js');
const { riverGeometry, upgradeRiver } = await import('../js/island/riverWater.js');
const { waveHeight, createOcean, tidalSurface, tidalWeight, stepSeaWeather, riverGrade } = await import('../js/ocean.js');

function riverPoints(minX, maxX) {
  const path = F.MAP_PATHS().river, out = [];
  for (let i = 0; i < path.length - 1; i++) {
    const [x, z] = path[i], [a, b] = path[i + 1], n = Math.ceil(Math.hypot(a - x, b - z) / 0.185);
    for (let j = 0; j < n; j++) {
      const lx = x + (a - x) * j / n, lz = z + (b - z) * j / n;
      if (lx >= minX && lx <= maxX) out.push([lx, lz]);
    }
  }
  return out;
}

test('lake outlet tracks the actual ribbon without a height step or leaving swim in either direction', () => {
  const path = riverPoints(-158, -131), tags = new Set();
  for (const points of [path, [...path].reverse()]) {
    const body = newBody(), world = { ground: F.H, water: F.waterAt };
    placeBody(body, world, ...points[0]);
    let last = body.y;
    for (const [x, z] of points) {
      const ev = stepBody(body, world, x, z, 1 / 30, 5.55);
      tags.add(F.WATER_KIND.k);
      assert.equal(ev, null);
      assert.ok(body.swim && !body.air && !body.climb);
      assert.ok(Math.abs(body.y - last) < 0.04, 'no snap at the old lake mask or 4 m river cells');
      last = body.y;
    }
  }
  assert.deepEqual(tags, new Set(['lake', 'river']));
  for (const low of [false, true]) {
    const g = riverGeometry({ H: F.H, LAKE: F.LAKE, RIVERP: F.MAP_PATHS().river, low });
    const p = g.attributes.position, f = g.attributes.aFlow;
    let compared = 0;
    for (let i = 0; i < p.count; i++) {
      if (f.getZ(i) !== 0 || Math.abs(f.getY(i)) > 1e-6 || p.getX(i) < -153 || p.getX(i) > -112) continue;
      assert.ok(Math.abs(F.waterAt(p.getX(i), p.getZ(i)) - p.getY(i)) < 0.04, 'query follows drawn outlet elevation');
      compared++;
    }
    assert.ok(compared > 5);
    g.dispose();
  }
});

test('swell enters before the water tag changes and the centre stays swimmable in both directions', () => {
  const path=riverPoints(365,519.9);
  let worstDepth=Infinity, worstSwitch=0;
  const water=(x,z,t) => {
    const s=F.waterAt(x,z);
    return F.WATER_KIND.k==='river' && !F.WATER_KIND.mouth ? s : tidalSurface(x,z,s,...CO.toHarbor(x,z),t);
  };
  try {
    for (const weather of [null,0,1]) {
      for(let i=0;i<240;i++)stepSeaWeather(.1,weather);
      for (const t of [.2,2,5,11,22,59]) {
        let last=null, switches=0, sawTide=false;
        for (const [x,z] of path) {
          const s=F.waterAt(x,z), {k,h,mouth}=F.WATER_KIND;
          assert.ok(k==='river'||k==='sea');
          const result=water(x,z,t), sea=F.FOOT_SWIM.seaY+waveHeight(...CO.toHarbor(x,z),t);
          if (x<445) assert.equal(result,s);
          if (x>465 && k==='river') {
            assert.ok(mouth);
            if (Math.abs(result-s)>.01) sawTide=true;
          }
          if (last && last.k!==k) {
            switches++;
            worstSwitch=Math.max(worstSwitch,Math.abs(result-last.result));
          }
          worstDepth=Math.min(worstDepth,result-h);
          if (x>516) assert.ok(Math.abs(result-sea)<.36);
          last={k,result};
        }
        assert.equal(switches,1);
        assert.ok(sawTide);
      }
    }
    for(const points of [path,[...path].reverse()]){
      const body=newBody(),world={ground:F.H,water:(x,z)=>water(x,z,5)};
      placeBody(body,world,...points[0]);
      for(const [x,z] of points){
        stepBody(body,world,x,z,1/30,5.55);
        assert.ok(body.swim&&!body.air&&!body.climb,'swim at '+x);
      }
    }
    console.log({samples:path.length*18,worstDepth,worstSwitch});
    assert.ok(worstSwitch<.12);
    assert.ok(worstDepth>F.FOOT_SWIM.depth);
    assert.equal(tidalWeight(530,-60),1);
    assert.equal(tidalWeight(457,-100),1);
  } finally {stepSeaWeather(0,null);}
});

test('both mesh densities keep a continuous cross-section regardless of bed edits',()=>{
  for(const low of [false,true]){
    const args={LAKE:F.LAKE,RIVERP:F.MAP_PATHS().river,low,tidal:true};
    const normal=riverGeometry({...args,H:F.H}),trench=riverGeometry({...args,H:(x,z)=>z< -61?-7:.4});
    const p=normal.attributes.position;
    let matched=0;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i), z=p.getZ(i);
      if(x<399||x>512)continue;
      assert.ok(Math.abs(p.getY(i)-riverGrade(x,0))<.00001);
      assert.equal(p.getY(i),trench.attributes.position.getY(i));
      if(Math.abs(normal.attributes.aFlow.getY(i))<.01){
        assert.ok(Math.abs(p.getY(i)-F.waterAt(x,z))<.0001);
        matched++;
      }
    }
    assert.ok(matched>15);
    normal.dispose();trench.dispose();
  }
});

test('cold coast, delayed height map, retry, visibility, rebind and repeated river setup',async()=>{
  const T=await import('three');
  for(const tier of ['low','high','ultra']){
    const sea=createOcean(tier), U=sea.uniforms, root=new T.Group();
    const old=new T.Mesh(); old.name='foot_freshwater';root.add(old);
    const options={FM:F,low:tier==='low',ocean:U,tidal:true,uTime:U.uTime};
    const m=upgradeRiver(root,options);
    assert.equal(upgradeRiver(root,options),m);
    assert.equal(root.children.filter(c=>c.name==='foot_freshwater_fx').length,1);
    assert.equal(old.visible,false);
    assert.equal(m.material.uniforms.uRiverFrame,U.uRiverFrame);
    assert.equal(m.material.uniforms.uHarbor,U.uHarbor);
    let calls=0,freed=0;
    const coast={TERRAIN:{rev:0},heightTexture(){
      calls++;
      return calls%2===1?null:{dispose(){freed++}};
    }};
    sea.bindCoast(root,new T.Matrix3(),coast,null,CO.toHarbor);
    assert.deepEqual(U.uRiverFrame.value.toArray(),[...CO.toHarbor(520,-60),1,0]);
    const draw=()=>sea.mesh.onBeforeRender();
    root.visible=false;draw();assert.equal(calls,0);
    root.visible=true;draw();draw();draw();
    assert.equal(calls,2); assert.ok(U.uCoast.value);
    const first=U.uCoast.value;
    coast.TERRAIN.rev++;draw();assert.equal(U.uCoast.value,first);assert.equal(freed,0);
    draw();assert.notEqual(U.uCoast.value,first);assert.equal(freed,1);
    root.visible=false;draw();assert.equal(U.uHarbor.value,false);
    sea.bindCoast(root,new T.Matrix3(),coast);
    assert.equal(U.uRiverFrame.value.length(),0);
    root.traverse(c=>{c.geometry?.dispose();c.material?.dispose()});
    sea.mesh.geometry.dispose();sea.mesh.material.dispose();U.uNoise.value.dispose();
  }
});

test('lagoon and swim cove keep their original levels; dry terrain remains dry', () => {
  assert.equal(F.waterAt(F.LAKE.x, F.LAKE.z), F.LAKE.y + 0.05);
  assert.equal(F.WATER_KIND.k, 'lake');
  const C = CO.SWIM_COVE;
  assert.equal(F.waterAt(...CO.t2w(C.lx, C.lz + 4)), C.y);
  assert.equal(F.WATER_KIND.k, 'cove');
  assert.equal(F.waterAt(60, 70), null);
});
