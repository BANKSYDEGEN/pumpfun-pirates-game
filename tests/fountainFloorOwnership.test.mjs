import test from 'node:test';
import assert from 'node:assert/strict';
import { AREA_DECKS, areaDeckAt, pieceBlockers, H } from '../js/island/foot.js';
import hillRound, { RB2, CLIMB } from '../js/island/areas/hillRound.js';
test('hiding fountain art or deck-height inlays leaves the visible plaza floor solid', () => {
  const n=AREA_DECKS.length, noop=()=>{};
  try {
    hillRound.register({ H, AREA_DECKS, addCirc:noop, addBox:noop, poi:noop, INTERACT:[], addHighBridge:noop,
      addDeck:d=>AREA_DECKS.push({...d,c:Math.cos(d.yaw||0),s:Math.sin(d.yaw||0)}) });
    const deck=AREA_DECKS.find(d=>d.id==='rb_plaza');
    const box=(x,y,z,a,b,c)=>({min:{x,y,z},max:{x:a,y:b,z:c}});
    const x=deck.x,z=deck.z,y=deck.y;
    const fountain=box(x-6,y-.3,z-6,x+6,y+4,z+6);
    const inlay=box(x-deck.hw,y-.03,z-deck.hl,x+deck.hw,y+.045,z+deck.hl);
    const slab=box(x-deck.hw,y-.52,z-deck.hl,x+deck.hw,y+.03,z+deck.hl);
    const [fx,fz]=RB2.c;
    assert.equal(areaDeckAt(fx+4,fz+3),y);
    pieceBlockers(fountain,true); assert.equal(areaDeckAt(fx+4,fz+3),y);
    pieceBlockers(inlay,true); assert.equal(areaDeckAt(fx+4,fz+3),y);
    pieceBlockers(slab,true); assert.equal(deck.off,true);
    pieceBlockers(fountain,false); assert.equal(deck.off,true);
    pieceBlockers(slab,false); assert.equal(areaDeckAt(fx+4,fz+3),y);
  } finally { AREA_DECKS.length=n; }
});

test('cottage stair-head slabs support their full visible width even when trim is hidden', () => {
  const n = AREA_DECKS.length, noop = () => {};
  try {
    hillRound.register({ H, AREA_DECKS, addCirc:noop, addBox:noop, poi:noop, INTERACT:[], addHighBridge:noop,
      addDeck:d => AREA_DECKS.push({...d,c:Math.cos(d.yaw || 0),s:Math.sin(d.yaw || 0)}) });
    for (const id of ['rb_climb_land', 'rb_climb_rim']) {
      const d = AREA_DECKS.slice(n).find(f => f.id === id);
      assert.ok(d);
      for (const s of [-1, 1]) for (const t of [-1, 1]) {
        const u = s * (d.hw - 0.04), v = t * (d.hl - (id === 'rb_climb_land' ? CLIMB.d / 2 : 0) - 0.04);
        assert.ok(areaDeckAt(d.x + u * d.c + v * d.s, d.z - u * d.s + v * d.c) >= d.y - 1e-6);
      }
      const trim = { min:{ x:d.x-.18, y:d.y-.32, z:d.z-.2 }, max:{ x:d.x+.18, y:d.y+.85, z:d.z+.2 } };
      pieceBlockers(trim,true);
      assert.notEqual(d.off,true);
      assert.ok(areaDeckAt(d.x,d.z) >= d.y - 1e-6);
      const [x0,x1,z0,z1] = d.editFloor;
      const slab = { min:{ x:x0, y:d.y-.52, z:z0 }, max:{ x:x1, y:d.y+.015, z:z1 } };
      pieceBlockers(slab,true);
      assert.equal(d.off,true);
      pieceBlockers(slab,false);
      assert.equal(d.off,false);
    }
  } finally { AREA_DECKS.length=n; }
});
