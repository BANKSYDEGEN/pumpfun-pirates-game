import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createJungleRun, JUNGLE_RUN } from '../js/island/areas/jungleRun.js';
const p=(z,y=30,grounded=true,x=45)=>({x,y,z,grounded});
function traverse(run,fn=(z)=>p(z),start=0) {
  let t=start;
  for(let z=-439.8;z>=-465;z-=.16,t+=1/30) run.tick(fn(z),t);
  return t;
}
test('grounded legs across every checkpoint unlock the ruin chest, with small hops allowed between bands',()=>{
  const r=createJungleRun();
  const t=traverse(r,z=>z>-446.7&&z<-445.2 ? p(z,30.4,false) : p(z));
  assert.equal(r.progress,JUNGLE_RUN.gates.length);
  assert.equal(r.canOpen(t,p(-466)),true);
  assert.equal(r.canOpen(t,p(-466,34)),false);
  r.reset();
  assert.equal(r.canOpen(t),false);
});
test('roof bypasses, side corridors, direct chest visits and descending over gates without grounding do not count',()=>{
  for(const f of [
    z=>p(z,z< -441.5&&z> -462 ? 33 : 30),
    z=>p(z,30,true,z< -442&&z> -462 ? 48 : 45),
    z=>p(z,30.4,z> -442||z< -462),
  ]) {const r=createJungleRun();const t=traverse(r,f);assert.equal(r.canOpen(t),false);}
  const r=createJungleRun();r.tick(p(-439.8),0);r.tick(p(-466),.2);
  assert.equal(r.canOpen(.2),false);
});
test('leaving, teleporting or timing out invalidates a prior traversal; recrossing is allowed',()=>{
  const r=createJungleRun();const t=traverse(r);
  assert.equal(r.canOpen(t+2.1),false);
  r.tick(p(-452),t+.1); // jumped more than 2.8 m between observations
  assert.equal(r.canOpen(t+.1),false);
  assert.equal(r.canOpen(traverse(r,z=>p(z),t+1)),true);
});
test('story and regular chest interaction use the same gate before any reward path',()=>{
  const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
  assert.match(read('js/dock/index.js'),/JUNGLE_CHEST_ID[\s\S]*jungleRun\.canOpen\(t\)[\s\S]*if \(story\?\.interact\(q\)\)/);
  assert.match(read('js/island/areas/jungle.js'),/q\.id === JUNGLE_CHEST_ID && !jungleRun\.canOpen\(t\)[\s\S]*pfp-ruin/);
});

test('the real Temple Jungle terrain supports the doorway and every checkpoint', async () => {
  globalThis.location ??= {search:'',href:'http://127.0.0.1/'};
  const { H } = await import('../js/island/foot.js');
  const r=createJungleRun();
  for(const z of [JUNGLE_RUN.entry,...JUNGLE_RUN.gates,JUNGLE_RUN.exit,JUNGLE_RUN.altar])
    assert.ok(Math.abs(H(JUNGLE_RUN.x,z)-JUNGLE_RUN.y)<.1,'unwalkable checkpoint at '+z);
  assert.equal(r.canOpen(traverse(r,z=>p(z,H(JUNGLE_RUN.x,z)))),true);
});

test('thin center seam overlaps every daily brittle slab while the intact lane remains safe', async () => {
  const {touchesBrittleSlab}=await import('../js/island/areas/jungleRun.js');
  for (const side of [-1,1]) {
    assert.equal(touchesBrittleSlab(0,side),true);
    assert.equal(touchesBrittleSlab(-side*.08,side),true);
    assert.equal(touchesBrittleSlab(side,side),true);
    assert.equal(touchesBrittleSlab(-side,side),false);
  }
  assert.equal(touchesBrittleSlab(0,undefined),false);
  assert.equal(touchesBrittleSlab(NaN,1),false);
});
