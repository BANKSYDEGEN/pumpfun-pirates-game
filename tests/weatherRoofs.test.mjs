import test from 'node:test';import assert from 'node:assert/strict';import {register} from 'node:module';
register('./helpers/threeLoader.mjs',import.meta.url);
globalThis.location={search:'?coast=1'};
const {makeRoofUniforms,nearbyRoofs,makeRoofSelection,writeRoofs,ROOF_LIMIT,privateRoomWeather}=await import('../js/weatherRoofs.js');
const {townWeatherRoom,createHarborShelter}=await import('../js/dock/weatherShelter.js');
const {CASINO_HALL,CASINO_WING,CASINO_Y}=await import('../js/island/casinoData.js');
const {createRain,createSnow}=await import('../js/ocean.js');
const { t2w }=await import('../js/island/coast.js');
const tr=(x,z)=>[1000-z,2000+x];
const fixed=(i)=>({id:i,x:i*4,z:0,ux:0,uz:1,hw:2,hd:2,y0:0,ceil:4});
test('weather roofs choose the four closest bounded rectangles with zero nearby outdoor',()=>{
 const items=Array.from({length:22},(_,i)=>fixed(i)),state=makeRoofSelection();
 const N=nearbyRoofs({x:35,y:2,z:0},items,state);assert.equal(N.len,ROOF_LIMIT);
 assert.ok([8,9].includes(N.rooms[0].id));
 const uniforms=makeRoofUniforms();writeRoofs(uniforms,N);
 assert.equal(uniforms.uRoofCount.value,ROOF_LIMIT);
 assert.equal(uniforms.uRoofFrame.value[0].w,1);
 writeRoofs(uniforms,nearbyRoofs({x:35,y:40,z:0},items,state));assert.equal(uniforms.uRoofCount.value,0);
});
test('metadata packs the casino hall and connected wing in rotated harbor coordinates',()=>{
 const q=createHarborShelter({footToHarbor:tr,camRooms:[],hillPlaces:[],hall:()=>null});
 for(const [id,b] of [['casino',CASINO_HALL],['casino_wing',CASINO_WING]]){
   const {x,z}=townWeatherRoom(id,b.inner,CASINO_Y,CASINO_Y+8,tr);
   assert.ok(q({x,y:CASINO_Y+1.5,z}).rooms.slice(0,q({x,y:CASINO_Y+1.5,z}).len).some(r=>r.id===id));
 }
 const [a,b]=tr(...t2w(5,-51));
 assert.equal(q({x:a,y:100,z:b}).len,0);
});
test('private cottage and hull are suppressed only while on; particle batches are unchanged',()=>{
 const house={inHouse:true},hull={inHull:true};
 assert.equal(privateRoomWeather(true,house),true);assert.equal(privateRoomWeather(true,null,hull),true);
 assert.equal(privateRoomWeather(false,house,hull),false);assert.equal(privateRoomWeather(true,{inHouse:false},{inHull:false}),false);
 const rain=createRain(17),snow=createSnow(17);
 assert.equal(rain.mesh.geometry.attributes.position.count,34);assert.equal(snow.mesh.geometry.attributes.position.count,17);
 assert.equal(rain.uniforms.uRoofCount.value,0);assert.equal(snow.uniforms.uRoofCount.value,0);
});
