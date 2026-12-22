import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.location = new URL('https://test.invalid/?coast=1');
const T=await import('three');
const {chunkGeo,coastSD}=await import('../js/island/foot.js');
const {terrainProbeGeometry,renderedTreeGround}=await import('../js/island/forestHorizon.js');

test('terrain tiles keep tree heights and torch contacts at all LODs without changing live draw ranges',t=>{
  const mesh=new T.Mesh(),scratch=mesh.geometry;
  const ray=new T.Raycaster(),origin=new T.Vector3(),down=new T.Vector3(0,-1,0);
  function floor(g,x,z){
    mesh.geometry=g;
    ray.set(origin.set(x,1000,z),down);
    return ray.intersectObject(mesh,false)[0]?.point.y??null;
  }
  let probes=0,full=0,narrow=0,hits=0;
  // Urban fine patch, lagoon seam, Skull tunnel openings and the short east chunk.
  for(const [ci,cj,step,x,z] of [[1,2,1,-524,-84],[2,1,2,-264,-180],[3,3,2,90,188],[1,2,4,-552,-80],[5,2,8,698,-116]]){
    const g=chunkGeo(ci,cj,step);
    const clone=new T.BufferGeometry().setIndex(g.index).setAttribute('position',g.attributes.position);
    assert.equal(terrainProbeGeometry(clone,x,z,scratch),clone,'arbitrary geometry uses full scan');
    const x0=-940+ci*320,z0=-820+cj*320;
    const points=[[x,z],[x+.12,z-.12],[x-.12,z+.12],[x0,z0],[x0-.125,z0+1],[x0+320,z0+160],
      [x0+8-1e-6,z0+8+1e-6],[x0+8+1e-6,z0+8-1e-6],[x0+160,z0+160],[x0+320,z0+320]];
    for(let i=0;i<23;i++)points.push([x0+((i*43.271)%(ci===5?40:320)),z0+((i*17.184)%320)]);
    for(const [px,pz] of points){
      assert.equal(renderedTreeGround(g,px,pz),renderedTreeGround(clone,px,pz),'tree root at '+[px,pz,step]);
      const original=floor(g,px,pz),probe=terrainProbeGeometry(g,px,pz,scratch);
      assert.equal(floor(probe,px,pz),original,'vertical ray at '+[px,pz,step]);
      assert.deepEqual(g.drawRange,{start:0,count:Infinity});
      assert.equal(probe.index,g.index);
      assert.equal(probe.attributes.position,g.attributes.position);
      probes++;hits+=original!==null;full+=g.index.count/3;narrow+=probe.drawRange.count/3;
    }
    g.setDrawRange(3,6);
    assert.equal(terrainProbeGeometry(g,x,z,scratch),g);
    g.dispose();
  }
  t.diagnostic(JSON.stringify({probes,hits,full,narrow}));
  assert.ok(hits>100&&hits<probes);
  assert.ok(narrow<full/10);
});

test('terrain noise reuses exact corners on both sides of the origin',t=>{
  const sin=t.mock.method(Math,'sin');
  for(const [x,z] of [[-745,-435],[560,-420],[16,-84],[90,188],[-150,-770],[-192,-128]]){
    const n=sin.mock.callCount();
    const v=coastSD(x,z);
    assert.ok(Number.isFinite(v));
    assert.ok(sin.mock.callCount()-n<=4,'only coastline and harbor harmonics remain');
  }
});
