import assert from 'node:assert/strict';
import {crewStartSpot,makeMover,makeTrail,followStep} from '../js/onfoot/followPath.js';
const {fixture}=await import('./helpers/bridgeFootFixture.mjs');
const CO=await import('../js/island/coast.js');
for(const low of [true,false]){
 const {floor,path}=fixture(low),points=[CO.t2w(0,-10),CO.t2w(35,-20),path[0]];
 let total=0;
 for(const [x,z] of points){
  const y=floor.groundAt(x,z),leader={x,z,y,yaw:0},crew=[];
  const free=(x,z,px,pz)=>{const g=floor.groundAt(x,z),s=floor.waterAt(x,z);return !floor.blocked(x,z,px,pz)&&Number.isFinite(g)&&Math.abs(y-g)<.7&&(!Number.isFinite(s)||s-g<.13);};
  floor.setLayer(y);try{
   for(let i=0;i<3;i++){const slot=crewStartSpot(leader,i,crew,free);if(!slot)continue;assert.ok(free(...slot,x,z));for(const c of crew)assert.ok(Math.hypot(slot[0]-c.x,slot[1]-c.z)>=.9);crew.push({x:slot[0],z:slot[1]});}
  }finally{floor.setLayer(null);}
  console.log(low?'Low':'High','point',x.toFixed(2),z.toFixed(2),'valid formation slots',crew.length);total+=crew.length;
 }
 assert.equal(total,9);console.log('PASS native actual map supported slots',total);
}
