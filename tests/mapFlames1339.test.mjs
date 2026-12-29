import test from 'node:test';import assert from 'node:assert/strict';
import {buildFlames} from '../js/island/look.js';
test('all existing anchors and gains preserved, one reduced billboard instance per emitter',()=>{
 const src=[{x:1,y:3,z:-5,lamp:true,flameGain:.48},{x:8,y:2,z:3,fire:true},{x:0,y:2,z:9,cave:true,flameGain:.41},{x:7,y:12,z:2,lamp:true,flameGain:0}];
 const m=buildFlames(src,{value:3}),a=m.geometry.attributes;
 assert.equal(a.position.count,6);assert.equal(m.geometry.instanceCount,4);
 assert.deepEqual([...a.aKind.array],[1,2,0,1]);
 for(let i=0;i<src.length;i++){assert.ok(Math.abs(a.aP.getX(i)-src[i].x)<1e-5);assert.ok(Math.abs(a.aP.getY(i)-src[i].y-.1)<1e-5);assert.ok(Math.abs(a.aP.getZ(i)-src[i].z)<1e-5);assert.ok(Math.abs(a.aGain.getX(i)-(src[i].flameGain??1))<1e-5)}
 assert.equal(m.material.transparent,true);assert.equal(m.material.depthWrite,false);assert.equal(m.renderOrder,4);assert.equal(m.name,'island_flames');
 assert.match(m.material.fragmentShader,/data.y>.5 && data.y<1.5/);assert.match(m.material.fragmentShader,/data.z<.001/);
 assert.match(m.material.vertexShader,/attribute vec3 aP/);m.geometry.dispose();m.material.dispose();
});
