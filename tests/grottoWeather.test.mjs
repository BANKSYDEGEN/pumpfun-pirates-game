import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {grottoWeatherVolume,createCaveWeather,makeRoofUniforms,writeRoofs} from '../js/weatherRoofs.js';
import {GROTTO} from '../js/island/areas/lagoon.js';
import {grottoRockGeometry} from '../js/island/areas/lagoonArt.js';

test('roof shadow is inside the original grotto on both authored art tiers',()=>{
 const identity=(x,z)=>[x,z],g=grottoWeatherVolume(GROTTO,identity);
 const includes=(x,y,z)=>y>=g.y0&&y<=g.ceil&&Math.abs(x-g.x)<g.hw&&Math.abs(z-g.z)<g.hd;
 for(const low of [true,false]){
  const {g:geo}=grottoRockGeometry(GROTTO,low),m=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide}));
  let n=0;
  for(let i=0;i<=10;i++)for(let j=0;j<=8;j++){
   const x=g.x+(i-5)*(g.hw-.012)/5,z=g.z+(j-4)*(g.hd-.012)/4;
   assert.ok(includes(x,GROTTO.y+.1,z));
   const hits=new T.Raycaster(new T.Vector3(x,GROTTO.y+.1,z),new T.Vector3(0,1,0)).intersectObject(m);
   assert.ok(hits[0]?.point.y>GROTTO.y+5.5,'real overhead rock '+[x,z]);
   assert.ok(hits.at(-1)?.point.y>g.ceil,'exposed roof above the mask');
   n++;
  }
  assert.equal(n,99);geo.dispose();m.material.dispose();
 }
 assert.equal(includes(g.x,GROTTO.y+.2,GROTTO.z1+.1),false);
 assert.equal(includes(GROTTO.x0-.2,GROTTO.y+.2,g.z),false);
 assert.equal(includes(g.x,GROTTO.y+7.35,g.z),false);
});
test('world orientation and weather state stay independent of the existing four town roofs',()=>{
 const tr=(x,z)=>[135-z,x+67],inv=(x,z)=>[z-67,135-x],g=grottoWeatherVolume(GROTTO,inv);
 const [cx,cz]=tr((GROTTO.x0+GROTTO.x1)/2,(GROTTO.z0+.15+GROTTO.z1-.345)/2);assert.ok(Math.hypot(cx-g.x,cz-g.z)<1e-11);
 assert.equal(g.ux,0);assert.equal(g.uz,1);
 const bank=createCaveWeather({GROTTO},inv),u=makeRoofUniforms();
 writeRoofs(u,{len:0,caveWeather:bank});
 assert.equal(u.uGrottoEnabled.value,1);assert.equal(u.uCaveEnabled.value,0);assert.equal(u.uRoofCount.value,0);
 writeRoofs(u,null);assert.equal(u.uGrottoEnabled.value,0);assert.equal(bank.uGrottoEnabled.value,1);
 assert.equal(grottoWeatherVolume(null,inv),null);
});
