import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {GILLY_WEATHER_ROOM as R,HOUSE,LANDING_Y} from '../js/island/areas/gillySite.js';
import {fisherySections} from '../js/island/areas/gillyLanding.js';
import {buildGuildHall,disposeGuildHall} from '../js/island/guildFinish.js';
import {createCaveWeather,footWeatherVolume,makeRoofUniforms,writeRoofs} from '../js/weatherRoofs.js';

test('Gilly weather mask fits inside the actual loft ceiling at every quality tier',()=>{
 const section=fisherySections(()=>20).find(row=>row.id==='gilly_supply');
 const samples=[-1,-.65,0,.65,1];
 for(const [low,far] of [[false,false],[true,false],[true,true]]){
  const room=buildGuildHall(section,low,far);
  try{
   for(const i of samples)for(const j of samples){
    const p=new T.Vector3(i*(R.hw-.005),4.26,R.z-HOUSE[1]+j*(R.hd-.005));
    const hits=new T.Raycaster(p,new T.Vector3(0,1,0),0,.44).intersectObject(room.children[0]);
    assert.ok(hits.length>0,'no ceiling above '+p.toArray());
    assert.ok(hits[0].point.y+LANDING_Y<R.ceil);
   }
  } finally { disposeGuildHall(room); }
 }
});

test('local loft mask is oriented in Harbor space, excludes the apron/roof, and consumes no town slot',()=>{
 const fromFoot=(x,z)=>[120-z,x-44],toFoot=(x,z)=>[z+44,120-x];
 const vol=footWeatherVolume(R,toFoot), uniforms=makeRoofUniforms();
 assert.deepEqual([vol.x,vol.z],fromFoot(R.x,R.z));
 const contained=(x,y,z)=>{
  const [u,v]=fromFoot(HOUSE[0]+x,HOUSE[1]+z),dx=u-vol.x,dz=v-vol.z;
  return y>=vol.y0&&y<=vol.ceil&&Math.abs(dx*vol.ux+dz*vol.uz)<vol.hw&&Math.abs(-dx*vol.uz+dz*vol.ux)<vol.hd;
 };
 assert.ok(contained(1.5,LANDING_Y+.02,-.8));
 assert.ok(!contained(1.5,LANDING_Y+1,4.2),'open porch stays exposed');
 assert.ok(!contained(0,LANDING_Y+9.8,0),'roof stays exposed');
 const caveWeather=createCaveWeather(null,toFoot);
 writeRoofs(uniforms,{len:0,caveWeather});
 assert.equal(uniforms.uRoofCount.value,0);
 assert.equal(uniforms.uGillyEnabled.value,1);
 assert.equal(createCaveWeather(null,null).uGillyEnabled.value,0);
 writeRoofs(uniforms,null);
 assert.equal(uniforms.uGillyEnabled.value,0);
 assert.equal(caveWeather.uGillyEnabled.value,1);
});
