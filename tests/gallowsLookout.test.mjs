import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import * as THREE from '../vendor/three-0.165.0/build/three.module.min.js';
register('./helpers/threeLoader.mjs', import.meta.url);
const F = await import('../js/island/foot.js');
const { addGallowsLookout, GALLOWS_LOOKOUT: site, GALLOWS_SPUR, GALLOWS_TRAILS, gallowsGrade, gallowsSurface } = await import('../js/island/gallowsLookout.js');
const { zipLines } = await import('../js/dock/zipline.js');
const { PATROL_SITE } = await import('../js/dock/pillyPatrol.js');
const { x, stairIn, stairOut, end, half, stairHalf } = site;
const ground = (a,b) => F.areaDeckAt(a,b) ?? F.H(a,b);
F.buildInland(new Proxy({}, {get: () => [0,0,1,1]}), true, []);

test('dry, flat approach and traversable risers in both directions', () => {
  for (const dx of [-0.6, 0, 0.6]) {
    let previous = ground(x + dx, stairIn - 1);
    for (let z = stairIn - 1; z <= end - 1.6; z += .05) {
      const y = ground(x + dx,z);
      assert.equal(F.hitCollider(x + dx,z),false,[x + dx,z]);
      assert.equal(F.waterAt(x + dx,z),null);
      assert.ok(Math.abs(y - previous) <= .065,[z,y,previous]);
      previous = y;
    }
  }
  assert.ok(Math.abs(ground(x, end - 2) - F.H(x, stairIn) - 1.68) < 1e-6);
  for(const s of [-1,1]) {
    assert.equal(F.hitCollider(x + s * (half - .3), stairOut + 1.5),true);
    assert.equal(F.hitCollider(x + s * stairHalf, stairIn + 2),true);
    assert.equal(F.areaDeckAt(x + s * (half + .05),stairOut + 1.5),null);
  }
  assert.equal(F.hitCollider(x,end - .22),true);
});

test('existing trail centerlines, clue areas, cables and patrol clear the added footprint', () => {
  const box = [x - half, x + half, stairIn, end];
  const distance = ([a,b]) => Math.hypot(Math.max(box[0]-a,0,a-box[1]),Math.max(box[2]-b,0,b-box[3]));
  const {A,B,areas} = F.MAP_PATHS();
  for (const p of [...A,...B,...areas.filter(a=>a.id!=='gallows_signal_path').flatMap(a => a.pts)]) assert.ok(distance(p) > 3.4, p);
  assert.ok(distance(GALLOWS_SPUR.at(-1))<.01);
  assert.deepEqual(areas.find(p=>p.id==='gallows_signal_path').pts.at(-1),GALLOWS_SPUR.at(-1));
  const clue = F.FOOT_POIS.find(p => p.id === 'gallows');
  assert.deepEqual([clue.x,clue.z],[110,-320]);
  for (const p of [[clue.x,clue.z],[110.5,-327],[95,-335],[140,-312],[120,-342]]) assert.ok(distance(p)>6,p);
  const {skullLine,castleLine} = zipLines(F);
  for (const l of [skullLine,castleLine]) for (let i=0;i<=100;i++) {
    const t=i/100;
    assert.ok(distance([l.A[0]*(1-t)+l.B[0]*t,l.A[1]*(1-t)+l.B[1]*t])>5);
  }
  assert.ok(distance(PATROL_SITE.home)>PATROL_SITE.leash + 12);
});

test('merged, unlit ruin is bounded to under 450 Low / 600 High triangles and feet stay above bare terrain', () => {
  for(const low of [true,false]) {
    let tris=0;
    addGallowsLookout({ H:F.H, addBox(){}, addDeck(){}, W(_k,g,_c,_mid,m,outline){
      assert.equal(outline,false);
      g.applyMatrix4(m); g.computeBoundingBox();
      assert.ok(g.boundingBox.min.y>49);
      assert.ok(g.boundingBox.max.y<57);
      tris += (g.index?.count ?? g.attributes.position.count)/3;
      g.dispose();
    }, box:(...a)=>new THREE.BoxGeometry(...a),cyl:(...a)=>new THREE.CylinderGeometry(...a),M:(a,b,c)=>new THREE.Matrix4().makeTranslation(a,b,c),low });
    assert.ok(tris>300 && tris<(low?450:600), tris);
    for(let z=stairIn+.2;z<=end-.2;z+=.25) assert.ok(ground(x,z)>=F.Htri(x,z));
  }
});

test('authored west and east routes have no hard grade break and the patrol basin is untouched',()=>{
  for (const P of GALLOWS_TRAILS) for(let i=1;i<P.length;i++){
    const [ax,az]=P[i-1], [bx,bz]=P[i], n=Math.ceil(Math.hypot(bx-ax,bz-az)*4);
    let y=F.Htri(ax,az);
    for(let j=1;j<=n;j++){
      const x=ax+(bx-ax)*j/n,z=az+(bz-az)*j/n,h=F.Htri(x,z);
      assert.ok(Math.abs(h-y)/(Math.hypot(bx-ax,bz-az)/n)<.95,[x,z,h,y]);
      assert.equal(F.waterAt(x,z),null);
      y=h;
    }
  }
  for(const p of [PATROL_SITE.home,...PATROL_SITE.stops,[12,-150],[105,-430],[110,-320]]) {
    assert.equal(gallowsGrade(...p,39),39,p);
    if(p[0]!==110)assert.deepEqual(gallowsSurface(...p,1),[0,0],p);
  }
  const [track,bank]=gallowsSurface(147,-312,.95);
  assert.ok(track>.7&&bank>.85);
});
