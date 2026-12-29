import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {fireGeometry,attachFire} from '../assets/ships/pvp/flameFlow.js';
const A=[0,0,0,1,1,1],S=[.25,2.8,.5,.75,3.1,.6];
const make=(low,fitted)=>{const ship=new T.Group(),draws=[],geo=fireGeometry(A,S,low,!low,fitted);const mesh=attachFire(ship,{quality:low?'low':'high',add:o=>draws.push(o)},geo,{value:1});return {mesh,draws,geo,shader:mesh.material.fragmentShader}};
const sm=T.MathUtils.smoothstep;
for(const low of [true,false])test('fitted smoke retains exact flame/ember geometry and existing smoke blend, low='+low,()=>{
 const a=make(low,false),b=make(low,true);
 assert.equal(a.draws.length,2);assert.equal(b.draws.length,2);
 for(const k of ['position','seed','corner'])assert.deepEqual(a.mesh.geometry.attributes[k].array,b.mesh.geometry.attributes[k].array);
 assert.deepEqual(a.mesh.geometry.index.array,b.mesh.geometry.index.array);
 assert.deepEqual(a.draws[1].geometry.attributes.position.array,b.draws[1].geometry.attributes.position.array);
 assert.equal(b.mesh.material.forceSinglePass,true);assert.equal(b.mesh.material.depthWrite,false);
 assert.equal(b.mesh.material.blending,T.CustomBlending);assert.equal(b.mesh.material.blendSrc,T.OneFactor);assert.equal(b.mesh.material.blendDst,T.OneMinusSrcAlphaFactor);
 assert.match(b.shader,/float hot=smoothstep\(-\.12,\.19,fuel\)\*edge\*\(1.-smoothstep\(\.70,\.90,h\)\);/);
 assert.match(b.shader,/float alpha=hot\*mix\(\.52,\.86,smoothstep\(\.02,\.64,fuel\)\)\*\(\.77\+\.23\*n\);/);
 if(low){assert.match(b.shader,/float smoke=edge\*smoothstep\(\.24,\.58,h\)\*smoothstep\(\.23,\.81,\.68\*n\+\.32\*detail-neck\*\.24\);/);
  assert.match(b.shader,/smoke\*=\.29\*\(1.-hot\*\.78\)\*\(1.-smoothstep\(\.69,1.,h\)\);/);
  return;
 }
 assert.match(b.shader,/float smoke=edge\*smoothstep\(\.28,\.55,h\)\*smoothstep\(\.12,\.68,\.68\*n\+\.32\*detail-neck\*\.22\);/);
 assert.match(b.shader,/smoke\*=\.56\*\(1.-hot\*\.85\)\*\(1.-smoothstep\(\.79,1.,h\)\);/);
 assert.match(b.shader,/flame\*alpha\+soot\*smoke\*\(1.-alpha\),alpha\+smoke\*\(1.-alpha\)/);
 assert.doesNotMatch(a.shader,/smoke\*=\.56/);
 assert.equal(b.shader.match(/sampleNoise\(/g).length,3);
 let oldSum=0,newSum=0,total=0;
 for(let hi=1;hi<100;hi++)for(let xi=-9;xi<=9;xi++)for(let ni=1;ni<10;ni++)for(let di=1;di<10;di++){
  const h=hi/100,x=xi/10,n=ni/10,detail=di/10,fold=n-.5,neck=Math.abs(x+.52*fold+(detail-.5)*.14);
  const edge=(1-sm(Math.abs(x),.55,1))*(1-sm(h,.72,1))*sm(h,0,.06);
  const fuel=1.05-1.44*h-neck*.87+(n-.5)*(.78+h*.9)+(detail-.5)*.37;
  const hot=sm(fuel,-.12,.19)*edge*(1-sm(h,.7,.9));
  const alpha=hot*(.52+.34*sm(fuel,.02,.64))*(.77+.23*n);
  const old=edge*sm(h,.24,.58)*sm(.68*n+.32*detail-neck*.24,.23,.81)*.29*(1-hot*.78)*(1-sm(h,.69,1));
  const smoke=edge*sm(h,.28,.55)*sm(.68*n+.32*detail-neck*.22,.12,.68)*.56*(1-hot*.85)*(1-sm(h,.79,1));
  assert.ok(alpha+smoke*(1-alpha)<=.86+1e-7);
  if(h<.25)assert.equal(smoke,0);
  if(h>=.45){oldSum+=old*(1-alpha);newSum+=smoke*(1-alpha);total++;}
 }
 assert.ok(newSum/total>oldSum/total*3.5);
 assert.ok(newSum/total<.1);
});
