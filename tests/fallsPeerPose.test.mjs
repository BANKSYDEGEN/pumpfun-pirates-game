import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
globalThis.location=new URL('http://localhost/?coast=1');
const {fallsPoseCode,validatedPeerFalls,peerFallsVisual}=await import('../js/onfoot/net.js');
const F=await import('../js/island/foot.js'),D=F.FALLS_PASSAGE,O=D.origin;
const world={peerFallsFloor:(x,z,y)=>y===undefined?D.bed(x,z):D.level(x,z,y)};
const locationOf=([x,y,z])=>[O.x-x,O.z-z,O.y+y];
test('only genuine underground height sends the optional visual code; above-water surface and other modes remain unchanged',()=>{
 for(const points of Object.values(D.routes))for(const q of points.slice(4,-4)){
  const [x,z,y]=locationOf(q),ft=[Math.round(x*2)/2,Math.round(z*2)/2,0,0];
  const w={x,z,y};
  const code=fallsPoseCode(w,ft,world);
  assert.ok(code>0&&validatedPeerFalls(code,ft,world));
  assert.equal(fallsPoseCode({...w,y:F.H(x,z)},ft,world),0);
  assert.equal(fallsPoseCode({...w,swim:true},ft,world),0);
  assert.equal(fallsPoseCode({...w,ride:true},ft,world),0);
  assert.equal(validatedPeerFalls(code+1,ft,world),false);
  assert.equal(validatedPeerFalls(undefined,ft,world),false);
 }
});
test('receiver uses survey not packet height, and keeps the ordinary physical/damage body untouched',()=>{
 const [x,z,bed]=locationOf(D.routes.spine[35]),top=F.H(x,z),ft=[x,z,0,0];
 const code=fallsPoseCode({x,z,y:bed},ft,world);
 const p={x,z,body:{y:top,swim:false},fallsHint:validatedPeerFalls(code,ft,world)};
 const before={...p.body},v=peerFallsVisual(p,world);
 assert.ok(v&&Math.abs(v.y-bed)<.01);assert.deepEqual(p.body,before);assert.notEqual(v,p.body);
 p.fy=18;assert.equal(peerFallsVisual(p,world),null);assert.deepEqual(p.body,before);
 p.fy=null;p.cn=[0,0,0];assert.equal(peerFallsVisual(p,world),null);
 p.cn=null;p.x=550;assert.equal(peerFallsVisual(p,world),null);
 assert.equal(validatedPeerFalls(code,[550,z,0,0],world),false);
 assert.equal(validatedPeerFalls(2e4,ft,world),false);
});
