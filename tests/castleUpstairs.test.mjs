import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
globalThis.location=new URL('https://localhost/?coast=1');
const F=await import('../js/island/foot.js'),{FORT,FORT_BATTERY,FORT_OPTICS}=await import('../js/island/areas/fort.js');
const {CASTLE_ZIP,zipLines}=await import('../js/dock/zipline.js');
const atlas=new Proxy({},{get:()=>[0,0,1,1]});
F.buildStreet(atlas,true,[]);F.buildInland(atlas,true,[]);F.buildCoast(atlas,true,[],false);
const {x,z,y,wallTop}=FORT;
function clear(a,b,h){
 F.setLayer(h);
 assert.equal(F.hitCollider(a,b,.45),false,'blocked '+[a,b,h]);
 assert.ok(Math.abs((F.areaDeckAt(a,b)??F.H(a,b))-h)<.03,'floor '+[a,b,h]);
}
test('perimeter and all stations remain connected above the open gateway',()=>{
 for(const g of FORT_BATTERY)clear(g.sx,g.sz,wallTop);
 for(const q of FORT_OPTICS)clear(q.x-Math.sin(q.scopeYaw)*1.36,q.z-Math.cos(q.scopeYaw)*1.36,wallTop);
 for(const s of [-1,1])for(let i=-10.4;i<10.4;i+=.08){
  clear(x+s*10.4,z+i,wallTop);clear(x+i,z+s*10.4,wallTop);
 }
 for(let i=-13;i<=8;i+=.08)for(const o of [-.92,0,.92])clear(x+i,z+o,y);
 for(const s of [-1,1])for(let i=-12.15;i<=-7.69;i+=.08)clear(x+i,z+s*3.57,y);
 for(const s of [-1,1])for(let i=0;i<7.65;i+=.05)clear(x-7.83,z+s*i,y);
});
test('NE tower has clear central access to the original cable',()=>{
 const q=zipLines(F).castleLine;
 assert.equal(q.gA,wallTop);assert.equal(q.turret,CASTLE_ZIP);assert.ok(q.minClr>=2.6);
 assert.equal(CASTLE_ZIP.x,-395);assert.equal(CASTLE_ZIP.z,-57);
 for(let r=-1.5;r<=4.6;r+=.04)clear(-395+r*Math.cos(q.zipA),-57+r*Math.sin(q.zipA),wallTop);
});
test('native mound rings leave the full fort footprint and gate lane clear', async () => {
  const {moundRings}=await import('../js/island/areas/hillRound.js');
  const walls=moundRings((x,z)=>65-Math.hypot(x+408,z+44)*2);
  assert.ok(walls.length > 0,'the mound still has wall segments outside the fort');
  for (const w of walls) {
    assert.ok(Number.isFinite(w.x+w.z+w.L+w.yaw) && w.L>0);
    // Check the whole wall, not only its midpoint. Each sample is no more
    // than 14cm apart, including both endpoints near the gate.
    for(let i=0;i<=40;i++){
      const t=(i/40-.5)*w.L, x=w.x+Math.sin(w.yaw)*t,z=w.z+Math.cos(w.yaw)*t;
      assert.ok(!(x>-426&&x<-390&&z>-62&&z<-26), JSON.stringify({x,z}));
      assert.ok(!(x>-440&&x<-418&&Math.abs(z+44)<4.5),JSON.stringify({x,z}));
    }
  }
});
test('the rooftop spyglass prompt does not steal interactions on the level below',()=>{
 const dock = readFileSync(new URL('../js/dock/index.js',import.meta.url),'utf8');
 const select=runInNewContext(dock.slice(dock.indexOf('function nearestHarborPrompt('))+';nearestHarborPrompt');
 const scope={x:5,z:8,r:2.6,yReach:1.05,scopeFloor:42,id:'fort_spyglass'}, hall={x:5.3,z:8.4,r:2.6,id:'war_room'};
 assert.equal(select({x:5,z:8,y:37},[hall],[scope],[],true),hall);
 assert.equal(select({x:5,z:8,y:42},[hall],[scope],[],true),scope);
});
