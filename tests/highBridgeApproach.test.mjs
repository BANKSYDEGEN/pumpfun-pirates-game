import test from 'node:test';
import assert from 'node:assert/strict';
import { AREA_DECKS, H, MAP_PATHS, areaDeckAt } from '../js/island/foot.js';
import hillRound, { eastLandingPavers, rampFootings } from '../js/island/areas/hillRound.js';

test('the paved high-bridge approach stays level enough to walk both ways', () => {
  assert.equal(AREA_DECKS.length, 0);
  let bridge;
  const noop = () => {};
  try {
    hillRound.register({ H, AREA_DECKS, addCirc: noop, addBox: noop, poi: noop, INTERACT: [],
      addHighBridge: b => { bridge = b; },
      addDeck: d => AREA_DECKS.push({ ...d, c: Math.cos(d.yaw), s: Math.sin(d.yaw) }),
    });
    const paths = MAP_PATHS().areas, path = paths.find(p => p.id === 'rb_plateau_path'), fish = paths.find(p => p.id === 'fish_approach');
    const falls = paths.find(p => p.id === 'wf_hill_trail'), skull = paths.find(p => p.id === 'skull_public_approach');
    assert.ok(path.pave && fish.pave);
    assert.deepEqual(path.pts.at(-1), fish.pts[0], 'the bridge path joins a single paved fishing lane');
    assert.deepEqual(fish.pts.at(-1), [-205, -62.5], 'the shared lane still reaches Gill dock');
    assert.deepEqual(falls.pts[0], [-266, -60]);
    assert.deepEqual(skull.pts.at(-1), [90,180]);
    assert.equal(skull.pave,false);
    const pts = [[bridge.bx, bridge.bz], ...path.pts, ...fish.pts.slice(1)];
    let last = areaDeckAt(...pts[0]);
    assert.ok(Number.isFinite(last), 'the landing begins on its actual deck');
    for (let k = 1; k < pts.length; k++) {
      const [x, z] = pts[k - 1], [nx, nz] = pts[k];
      const n = Math.ceil(Math.hypot(nx - x, nz - z) / 0.14);
      for (let i = 1; i <= n; i++) {
        const px = x + (nx - x) * i / n, pz = z + (nz - z) * i / n;
        const y = areaDeckAt(px, pz) ?? H(px, pz);
        assert.ok(Math.abs(y - last) < 0.22, `a step at ${px.toFixed(2)}, ${pz.toFixed(2)} rises or drops ${Math.abs(y - last).toFixed(2)} m`);
        last = y;
      }
    }
  } finally { AREA_DECKS.length = 0; }
});

test('landing flags cover their real deck, and ramp masonry reaches the terrain without changing the walk surface', () => {
  const noop=()=>{};let bridge;
  try{
    hillRound.register({H,AREA_DECKS,addCirc:noop,addBox:noop,poi:noop,INTERACT:[],addHighBridge:b=>{bridge=b},addDeck:d=>AREA_DECKS.push({...d,c:Math.cos(d.yaw),s:Math.sin(d.yaw)})});
    const land=AREA_DECKS.find(d=>d.id==='rb_hb_east_land'),ramp=AREA_DECKS.find(d=>d.id==='rb_hb_east_ramp');
    const tiles=eastLandingPavers();
    assert.equal(tiles.length,54,'preserve old editor piece count');
    assert.ok(Math.abs(tiles.reduce((s,t)=>s+t.w*t.l,0)-4*land.hl*land.hw)<1e-6);
    for(let d=-.39;d<=7.39;d+=.07)for(let o=-5.19;o<=5.19;o+=.09)
      assert.ok(tiles.some(t=>Math.abs(t.d-d)<=t.l/2+1e-8&&Math.abs(t.o-o)<=t.w/2+1e-8),`uncovered stone at ${d},${o}`);
    const f=rampFootings(H), u=Math.sin(bridge.yaw),v=Math.cos(bridge.yaw);
    assert.equal(f.length,6);
    assert.ok(Math.abs(f[0].d-f[0].span/2-7.4)<1e-6);
    assert.ok(Math.abs(f.at(-1).d+f.at(-1).span/2-15.2)<1e-6);
    for(const q of f)for(const h of [-q.span/2,0,q.span/2])for(const o of [-ramp.hw,0,ramp.hw]){
      const x=bridge.bx+u*(q.d+h)+v*o,z=bridge.bz+v*(q.d+h)-u*o;
      assert.ok(q.bottom<=H(x,z)-.239);
      const top=q.top+h*q.slope;
      const walk=bridge.yb+(q.d+h-7.2)*(ramp.y1-ramp.y)/8;
      assert.ok(Math.abs(walk-top-.131)<1e-6);
    }
  }finally{AREA_DECKS.length=0;}
});
