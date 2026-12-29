import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./helpers/threeLoader.mjs',import.meta.url);
const T=await import('three');
globalThis.document={createElement(){throw new Error('test fixture must own canvas stub')}};
test('Both offshore lighthouse settlements preserve exact High envelopes and visual waterline approach parity',async()=>{
 const {createIslands}=await import('../js/props.js');
 const old=document.createElement, paint={fillRect(){},beginPath(){},ellipse(){},fill(){},stroke(){},moveTo(){},lineTo(){},createRadialGradient(){return {addColorStop(){}}}};
 document.createElement=()=>({getContext:()=>paint});let hi,lo;
 try{hi=createIslands('high');lo=createIslands('low');}finally{document.createElement=old;}
 for(const sea of [hi,lo])sea.setHarbor({clearR:1350});
 const sites=s=>s.lighthousesIn(-5000,5000,-5000,5000);
 assert.deepEqual(sites(hi),sites(lo));
 const seen=new Set();
 for(const p of sites(hi)){
  hi.update(0,p);lo.update(0,p);
  const mesh=s=>s.group.children.find(o=>o.position.x===p.x&&o.position.z===p.z);
  const phase=mesh(hi).getObjectByName('lighthouse').userData.phase;if(seen.has(phase))continue;seen.add(phase);
  const radius=phase===1?36.64918251582857:40.471494568984866;
  const lightY=phase===1?49.15121101107216:54.54008821499301;
  const circ=s=>s.circlesNear(p.x,p.z).filter(c=>Math.hypot(c.x-p.x,c.z-p.z)<100);
  const cs=circ(hi);assert.deepEqual(cs,circ(lo));assert.equal(cs[0].r,radius);
  for(const sea of [hi,lo]){
   const o=mesh(sea),rock=o.getObjectByName('granite-breakwater'),lh=o.getObjectByName('lighthouse');
   assert.equal(lh.position.y,lightY);assert.ok(rock);assert.equal(o.children.filter(q=>q.isMesh).length,1);
   assert.ok(rock.geometry.attributes.position.count/3<=(sea===lo?2300:3100));
   assert.equal(rock.material.type,'MeshToonMaterial');assert.ok(rock.geometry.attributes.uv);assert.equal(rock.receiveShadow,false);
   o.updateMatrixWorld(true);
   const ray=new T.Raycaster();ray.far=115;
   for(let i=0;i<72;i++){
    const a=i*Math.PI*2/72,dx=Math.cos(a),dz=Math.sin(a);
    ray.ray.origin.set(p.x+dx*115,.25,p.z+dz*115);ray.ray.direction.set(-dx,0,-dz);
    const hit=ray.intersectObject(rock,false)[0];assert.ok(hit);
    let bound=0;for(const c of cs){const x=c.x-p.x,z=c.z-p.z,v=x*dx+z*dz,t=x*dz-z*dx;if(Math.abs(t)<=c.r)bound=Math.max(bound,v+Math.sqrt(c.r*c.r-t*t));}
    assert.ok(115-hit.distance-bound<=1.0,'visible rock outside envelope');
    assert.ok(115-hit.distance-bound>=-10.5,'invisible collision margin');
    for(const dist of [bound-1,bound+1,bound+15,bound+22])assert.equal(hi.isFree(p.x+dist*dx,p.z+dist*dz),lo.isFree(p.x+dist*dx,p.z+dist*dz));
   }
  }
  if(seen.size===2)break;
 }
 assert.deepEqual([...seen].sort(),[1,5]);
});
