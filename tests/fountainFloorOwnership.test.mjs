import test from 'node:test';
import assert from 'node:assert/strict';
import { AREA_DECKS, areaDeckAt, pieceBlockers, H } from '../js/island/foot.js';
import hillRound, { RB2 } from '../js/island/areas/hillRound.js';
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
