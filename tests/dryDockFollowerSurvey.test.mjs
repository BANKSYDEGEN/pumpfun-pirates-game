import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.location=new URL('http://localhost/?coast=1');
const {coastLayout}=await import('../js/dock/layout.js');
const {createHarborDeckLookup}=await import('../js/dock/world.js');
const {dryDockContext,dryDockSupport,dryDockFollowerStart}=await import('../js/onfoot/dockFollowerFooting.js');
test('authored public berth dry deck geometry offers supported companion starts',async()=>{
 const L=await coastLayout(),deckAt=createHarborDeckLookup(L.decks);
 const world={deckAt,blocked:()=>false}; // deck geometry only; native B1 test covers collision and physics.
 let checked=0;
 for(const b of L.berths){
  const y=deckAt(b.ashore.x,b.ashore.z);
  if(!Number.isFinite(y))continue;
  const w={x:b.ashore.x,z:b.ashore.z,y,yaw:b.yaw,swim:false,air:false};
  assert.ok(dryDockContext(world,w));
  for(let i=0;i<3;i++){const q=dryDockFollowerStart(world,w,1.2+i*.9,i);assert.ok(dryDockSupport(world,...q,w.y),b.id+':'+i);}
  checked++;
 }
 console.log('authored berth step-ashore points with a deck:',checked,'/',L.berths.length);
 assert.ok(checked>=12);
});
