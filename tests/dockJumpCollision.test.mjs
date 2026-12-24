import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.location=new URL('http://localhost/?coast=1');
const {coastLayout}=await import('../js/dock/layout.js');
const {createHarborDeckLookup,createDockStepCheck}=await import('../js/dock/world.js');
const {dryRopeReach}=await import('../js/shipAccess.js');

test('dry pier steps skip the previous terrain and water survey at every public berth',async()=>{
  const layout=await coastLayout(),deck=createHarborDeckLookup(layout.decks);
  let exact=0,steps=0;
  const blocked=createDockStepCheck({activeDeck:deck,stacks:{height:()=>null},
    stand(x,z){exact++;return deck(x,z);}});
  for(const {id,ashore:{x,z}} of layout.berths){
    const y=deck(x,z);
    assert.ok(Number.isFinite(y),id);
    for(let i=0;i<8;i++){
      const top=deck(x+.18*Math.cos(i*Math.PI/4),z+.18*Math.sin(i*Math.PI/4));
      if(top===null)continue;
      assert.equal(blocked(top,x,z,y),top-y>2.4,id);
      steps++;
    }
  }
  assert.ok(steps>=12*8);
  assert.equal(exact,0);
});

test('deck lower bound agrees with exact steps on slopes, overhangs and stacked layers',()=>{
  const deck=createHarborDeckLookup([
    {x:0,z:0,yaw:0,y:3,hw:2,hl:3,timber:.40},
    {x:0,z:5,yaw:0,hw:2,hl:3,section:{minA:-2,minB:-2,maxA:2,maxB:2,ya:3,yb:6}},
  ]);
  const stacks={height:x=>x===.5 ? .1 : null};
  const lighthouse={surface:(x,z,h)=>x===1&&h!=null&&h<4?{y:.3}:null};
  let layer=null;
  const activeDeck=(x,z)=>layer!=null&&layer<.4&&deck(x,z,true)!=null?null:deck(x,z);
  const stand=(x,z)=>stacks.height(x,z)??lighthouse.surface(x,z,layer)?.y??
    Math.max(activeDeck(x,z)??-Infinity,x===-1?4.1:-1); // high terrain or swimming
  const blocked=createDockStepCheck({activeDeck,stacks,lighthouse,stand});
  for(layer of [null,0,3,5]){
    for(const x of [-1,0,.5,1,1.9])for(const z of [-4,0,2,3,5,7])
      for(const top of [1.4,2.7,3,5.4,5.40001,6.2,8])
        assert.equal(blocked(top,x,z,layer),top-stand(x,z)>2.4,JSON.stringify({x,z,layer,top}));
  }
  assert.equal(blocked(12,undefined,undefined,0),false);
});

test('a short unassisted hop or an open-water fall does no takeoff obstacle survey',()=>{
  for(const edge of [1.4,Infinity]){
    let calls=0;
    const world={deckAt:x=>x>=edge?2.75:null,blocked(){calls++;return false;}};
    assert.equal(dryRopeReach({x:0,z:0},world,1,0,.4,3,1.3),null);
    assert.equal(calls,0);
  }
});

test('an assisted landing sweeps every original sample, including past a narrow false lip',()=>{
  const w={x:0,z:0}, start=.4, edge=3.6;
  const deckAt=(x,z)=>x>=edge?2.8:x>=2.5&&x<=2.72&&Math.abs(z)<.10?2.8:null;
  const plan=blocked=>dryRopeReach(w,{deckAt,blocked},1,0,start,3);
  const q=plan(()=>false);
  assert.equal(q.landingY,2.8);
  let t=start+.20;
  for(;t<edge;t+=.12)assert.equal(plan((x,z)=>x===t&&z===0),null);
  assert.equal(plan((x,z)=>x===t&&z===0),null,'blocker at lip');
  for(const side of [-.25,0,.25])
    assert.equal(plan((x,z)=>x>=edge+.35&&z===side),null,'both feet and center need support');
});
