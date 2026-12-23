import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
import {readFileSync} from 'node:fs';
const T=await import('three'),{createBattery}=await import('../js/dock/battery.js');
const {FORT_BATTERY}=await import('../js/island/areas/fort.js');
const {createGuns}=await import('../js/island/battery.js');
function setup(i){
 const root=new T.Group(),art=createGuns(root,null,null,true,FORT_BATTERY),g=art.guns[i],scene=new T.Scene();
 const along=(x,z)=>(x-g.x)*Math.sin(g.rest)+(z-g.z)*Math.cos(g.rest);
 const hits=[],warnings=[],impacts=[],mask={from:8,to:30};
 const protectedAt=(x,z)=>along(x,z)>=mask.from&&along(x,z)<=mask.to;
 const fx={muzzle(){},hit(){impacts.push('land')},smoke(){},splash(){impacts.push('water')}};
 const b=createBattery({scene,world:{footGroup:root,foot:{battery:art},ground:()=>g.y-2},
  layout:{footToHarbor:(x,z)=>[x,z],interact:[]},fx,camera:new T.PerspectiveCamera(),
  toast:t=>warnings.push(t),roofProtected:protectedAt,
  hitShip(p){const d=along(p.x,p.z);hits.push(d);return d>37;}});
 const shoot=pitch=>{
   g.pitch=g.tp=pitch;g.yaw=g.rest;
   return b.fire(b.points[i],{x:g.sx,z:g.sz,y:g.y});
 };
 return {b,g,shoot,hits,mask,warnings,impacts};
}
for(const i of [0,6,9,12,15])test('gun '+i+' rejects a protected landing and still clears the same zone',()=>{
 const {b,g,shoot,hits,warnings}=setup(i);
 assert.equal(shoot(-.25),false);assert.equal(b.balls,0);assert.equal(g.cool,0);
 assert.deepEqual(b.netState(),{});assert.match(warnings[0],/SAFE ZONE/);
 assert.ok(shoot(.21));assert.equal(b.netState().bc[1],i);
 b.tick(.46,null,false);
 assert.ok(hits.at(-1)>37);assert.ok(hits.every(d=>d<8||d>30));
 assert.equal(b.balls,0);
});
test('a protected landing that changes after launch fizzles without an impact',()=>{
 const {b,shoot,mask,impacts,hits}=setup(7);
 mask.from=50;assert.ok(shoot(-.25));mask.from=1;b.tick(.35,null,false);
 assert.equal(b.balls,0);assert.deepEqual(impacts,[]);assert.deepEqual(hits,[]);
});
test('target centre and impact receive independent checks in both zones',()=>{
 const source=readFileSync(new URL('../js/pvp.js',import.meta.url),'utf8');
 const code=source.slice(source.indexOf('  function batteryProtected('),source.indexOf('  // ---------------- [v347]',source.indexOf('  function batteryProtected(')));
 for(const x of [1,2]){
   const target={alive:true,mesh:{},x,z:0};
   const f=new Function('K','inSafeH','P','where','enemies','inside',code+';return batteryStep;')(
    {dock:{zone:{inside:x=>x===1}}},x=>x===2,()=>({}),'harbor',[target],()=>true);
   assert.equal(f({x:0,z:0},9),false);
   target.x=0;assert.equal(f({x,z:0},9),false);
 }
 assert.match(source,/if \(bat\).*batteryProtected\(pl\)/);
 assert.match(source,/shoreBattery = .*batteryProtected\(K.dock\?\.walker\?\.w\)/);
});
