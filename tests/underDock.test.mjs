import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./helpers/threeLoader.mjs', import.meta.url);
const {createHarborDeckLookup}=await import('../js/dock/world.js');
const {eastPort,eastPileStations}=await import('../js/dock/eastPort.js');
const {newBody,placeBody,stepBody,jumpBody}=await import('../js/onfoot/physics.js');

test('suspended dock roof covers the physical edge, not the inset walking footprint',()=>{
  const d={x:0,z:0,y:2.8,yaw:0,hw:3,hl:6,timber:.48};
  const deck=createHarborDeckLookup([d,{...d,y:4.5},{...d,y:9,timber:0,x:4}]);
  assert.equal(deck(0,0),4.5);
  assert.equal(deck(0,0,true),2.8-.48);
  assert.equal(deck(-2.9,0),null);
  assert.equal(deck(-2.9,0,true),2.8-.48);
  assert.equal(deck(-3.1,0,true),null);
  assert.equal(deck(4,0,true),null);
});

test('Crimson support layout follows all four real spans and leaves clear swim lanes',()=>{
  const east=eastPort(), found=east.piles.filter(q=>q.z< -206 && q.z> -220);
  const xs=eastPileStations(535,609);
  for (const x of xs) for(const z of [-213-6.42,-213+6.42]) {
    const p=found.find(q=>Math.hypot(x-q.x,z-q.z)<1e-6);
    assert.ok(p&&p.y0< -10&&p.y1>1&&p.r<.45);
  }
  assert.ok(!found.some(q=>q.x>550&&Math.abs(q.z+213)<2));
  assert.equal(east.decks.length,4);
  assert.equal(east.ladders.length,6);
});

test('the normal surface kick lands back in water without jumping through a dock roof',()=>{
  const b=newBody(), ceiling=.32;
  const world={water:()=>.12,ground:()=>-6,swimCeiling:()=>ceiling};
  placeBody(b,world,0,0);
  assert.ok(b.swim&&jumpBody(b,1.1));
  let peak=b.y;
  for(let i=0;i<100;i++) {
    stepBody(b,world,0,0,1/90,0);
    peak=Math.max(peak,b.y);
  }
  assert.ok(peak>-.66&&peak+.94<=ceiling+1e-5);
  assert.equal(b.y,-1);
  assert.ok(b.swim&&!b.air);
});
