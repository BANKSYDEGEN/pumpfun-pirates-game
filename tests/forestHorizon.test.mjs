import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
await import('../tools/roundabout_blender/node/reg.mjs');
const T=await import('three');
const {HORIZON_FOREST,horizonSites,renderedTreeGround,horizonGeometry,bakeCanopyMask,canopyShadeWeight,createCanopyShade}=await import('../js/island/forestHorizon.js');

test('horizon samples are stable existing trees, with no new geometry/collider positions',()=>{
  const spots=[];
  for(let i=-100;i<=100;i++)for(let j=-100;j<=100;j++){
   spots.push([i*8+Math.sin(j)*2,10+Math.sin(i),j*8+Math.cos(i)*2,.2+((i*j+12345)%997)/2000]);
  }
  const originals=new Set(spots),chunk={mesh:{visible:true}};
  for(const rules of Object.values(HORIZON_FOREST)){
    const a=horizonSites(spots,rules,()=>chunk),b=horizonSites([...spots].reverse(),rules,()=>chunk);
    assert.deepEqual(a.map(e=>e.t),b.map(e=>e.t));
    assert.ok(a.every(e=>originals.has(e.t)));
    assert.equal(a.length,new Set(a.map(e=>e.t)).size);
    const cells=new Set(a.map(({t})=>Math.floor(t[0]/rules.tile)+','+Math.floor(t[2]/rules.tile)));
    assert.equal(a.length,cells.size);
    assert.ok(a.length>rules.cap);
    assert.ok(rules.min>86&&rules.max>=960);
    assert.ok(rules.cap*4<=15200,'only four triangles per tree');
  }
});
test('tree roots match the actual drawn triangle, not a bilinear height or the skirt',()=>{
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([
  0,0,0, 10,2,0, 0,4,10, 10,16,10, 0,-6,0,10,-4,0
 ],3));g.setIndex([0,2,1,1,2,3,0,4,1,1,4,5]);
 assert.ok(Math.abs(renderedTreeGround(g,2,2)-1.2)<1e-6);
 assert.ok(Math.abs(renderedTreeGround(g,8,8)-10.8)<1e-6);
 assert.equal(renderedTreeGround(g,10,0),2);
 assert.equal(renderedTreeGround(g,-1,1),null);
 const n=g.clone();n.attributes.position.setY(3,26);
 assert.ok(Math.abs(renderedTreeGround(n,8,8)-16.8)<1e-6);
});
test('the same tiny atlas card represents each real variant without adding a shadow pass',()=>{
 for(const rules of Object.values(HORIZON_FOREST)){
  const g=horizonGeometry(rules.cap);
  assert.equal(g.index.count/3,4);assert.equal(g.attributes.position.count,8);
  assert.equal(g.attributes.horizonForm.count,rules.cap);
  g.computeBoundingBox();assert.ok(g.boundingBox.min.y<0&&g.boundingBox.max.y>=14);
 }
 const atlas=readFileSync(new URL('../assets/island/tex/forest-horizon.webp',import.meta.url));
 assert.equal(atlas.subarray(0,4).toString(),'RIFF');assert.ok(atlas.length<50000);
});
test('canopy field darkens only real planted locations with soft overlapping shade and removes retired trunks',()=>{
 const bounds={x:-40,z:-40,w:80,h:80,size:80};
 const a=[0,3,0,.5],b=[5,3,0,.55],opts={trees:[a,b],palms:[]};
 const mask=bakeCanopyMask(opts,bounds),single=bakeCanopyMask({trees:[a],palms:[]},bounds),none=bakeCanopyMask({trees:[],palms:[]},bounds);
 const at=(x,z)=>mask[(z+40)*80+x+40],one=(x,z)=>single[(z+40)*80+x+40];
 assert.ok(at(0,0)>180);assert.ok(at(7,0)>one(7,0));assert.ok(at(7,0)>at(13,0));assert.equal(at(30,30),0);
 assert.equal(none.reduce((s,v)=>s+v,0),0);
 const shade=createCanopyShade({...bounds,low:true});shade.update(opts);
 assert.equal(shade.uniforms.uCanopyOcclusion.value.image.width,512);
 const tex=shade.uniforms.uCanopyOcclusion.value;shade.update({trees:[],palms:[]});assert.equal(shade.uniforms.uCanopyOcclusion.value,tex);
 assert.equal(tex.image.data.reduce((s,v)=>s+v,0),0);
});
test('Low shade stays consistent everywhere; High crosses native shadow edge smoothly, no full double-black',()=>{
 assert.equal(canopyShadeWeight(2,true),canopyShadeWeight(800,true));
 assert.equal(canopyShadeWeight(0),.16);assert.equal(canopyShadeWeight(800),.54);
 for(let n=1;n<200;n++)assert.ok(canopyShadeWeight(n)-canopyShadeWeight(n-1)<=.017);
 const src=readFileSync(new URL('../js/island/ground.js',import.meta.url),'utf8');
 assert.match(src,/\.16\+\.38\*smoothstep\(9\.,44\.,length\(vViewPosition\)\)/);
 assert.match(src,/diffuseColor\.rgb\*=1\.-canopyCover\*canopyWeight/);
 assert.equal((src.match(/texture2D\(uCanopyOcclusion/g)||[]).length,1);
});
test('production foot code refreshes horizon as stationary terrain warms and preserves original plaza palms',()=>{
 const src=readFileSync(new URL('../js/island/foot.js',import.meta.url),'utf8');
 assert.match(src,/else if\(foliageChunksChanged&&ready\)fillHorizon/);
 assert.match(src,/renderedTrees\.add\(t\)/);
 assert.match(src,/if \(k === 'trees' && !horizon\?\.ready\(\)\) for/);
 assert.match(src,/if \(PV\.PALM_SPOTS && PV\.PALM_SPOTS\.length\) \{ const pv = nat \?/);
 assert.doesNotMatch(src,/woodland\.plaza\(/);
});
