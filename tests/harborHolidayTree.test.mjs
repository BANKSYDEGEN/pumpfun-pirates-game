import test from 'node:test';
import assert from 'node:assert/strict';
import * as modules from 'node:module';
import { existsSync } from 'node:fs';

// Use the same Three build as the browser without a package install.
const vendor=new URL('../vendor/three-0.165.0/build/three.module.min.js',import.meta.url);
const hook=existsSync(vendor) && modules.registerHooks?.({
  resolve(id,context,next){
    return id==='three' ? {url:vendor.href,format:'module',shortCircuit:true} : next(id,context);
  }
});
const THREE=await import('three').catch(error=>{
  if(error.code!=='ERR_MODULE_NOT_FOUND') throw error;
});
const api=THREE && await import('../js/island/harborHolidayTree.js');
if(hook)hook.deregister();

const near={x:13,z:-7}, far={x:near.x+230,z:near.z};
function geometry(group,low){
  assert.equal(group.children.length,4);
  let tris=0;
  const bounds=new THREE.Box3();
  const data=group.children.map(mesh=>{
    assert.ok(mesh.isMesh && !Array.isArray(mesh.material) && mesh.userData.noMerge);
    const g=mesh.geometry, n=g.attributes.position.count;
    assert.ok(n>0 && g.index.count>0 && g.index.count%3===0);
    assert.ok(g.index.array.every(i=>i<n));
    tris+=g.index.count/3;
    for(const a of Object.values(g.attributes)){
      assert.equal(a.count,n);
      assert.ok(a.array.every(Number.isFinite),mesh.name);
    }
    g.computeBoundingBox();
    bounds.union(g.boundingBox);
    return [mesh.name,g.index.array,...Object.values(g.attributes).map(a=>a.array)];
  });
  assert.ok(tris<=(low?20000:62000),tris+' triangles');
  assert.ok(bounds.min.y>=-.01 && bounds.min.y<=.01);
  assert.ok(bounds.max.y>12 && bounds.max.y<=13.2);
  for(const k of ['x','z']){
    assert.ok(bounds.min[k]>=-3.8 && bounds.min[k]<-2.8);
    assert.ok(bounds.max[k]<=3.8 && bounds.max[k]>2.8);
  }
  return data;
}

for(const low of [false,true]) test('Harbor fir lifecycle and geometry on '+(low?'low':'high'),{
  skip:!THREE && 'Use Node 24 with the bundled Three module or install three.'
},()=>{
  assert.deepEqual(api.HARBOR_HOLIDAY_SITE,{lx:6,lz:-12.4,revealR:230});
  let winter=false, ground=NaN, probes=0;
  const parent=new THREE.Group();
  const tick=api.attachHarborHolidayTree({parent,...near,yaw:.7,low,
    isWinter:()=>winter,groundY:()=>{probes++;return ground;}});
  tick(near,0);
  winter=true;
  tick(far,1);
  assert.equal(probes,0);
  tick(near,2);
  assert.equal(parent.children.length,0);
  ground=5;
  tick(near,3);
  assert.equal(parent.children.length,1);
  const tree=parent.children[0], first=geometry(tree,low);
  assert.deepEqual(tree.position.toArray(),[13,5,-7]);
  assert.equal(tree.rotation.y,.7);
  const garland=tree.getObjectByName('harbor_christmas_light_garland');
  const sh={...THREE.ShaderLib.basic,uniforms:{}};
  garland.material.onBeforeCompile(sh);
  const clock=sh.uniforms.uHolidayTime;
  assert.equal(clock.value,3);
  assert.equal(clock,tree.getObjectByName('harbor_fir_soft_light').material.uniforms.uHolidayTime);
  assert.match(sh.vertexShader,/lamp\(aBlink,uHolidayTime\)/);

  const disposed=[];
  for(const m of tree.children)for(const resource of [m.geometry,m.material,m.material.map]){
    if(resource)resource.addEventListener('dispose',()=>disposed.push(resource));
  }
  tick(far,4);
  assert.equal(tree.visible,false);
  tick(near,5);
  assert.equal(parent.children[0],tree);
  assert.ok(tree.visible);
  assert.equal(clock.value,5);
  assert.equal(disposed.length,0);
  winter=false;
  tick(far,6);
  tick(near,7);
  assert.equal(parent.children.length,0);
  assert.equal(disposed.length,9); // Four geometries, four materials and a needle map.
  assert.equal(new Set(disposed).size,9);
  winter=true;
  tick(near,8);
  assert.notEqual(parent.children[0],tree);
  assert.deepEqual(geometry(parent.children[0],low),first);
  winter=false;
  tick(near,9);
});

test('Harbor fir staggered load, distance detail, offline fallback and late maps',{
  skip:!THREE && 'Use Node 24 with the bundled Three module or install three.'
},t=>{
  const saved={document:globalThis.document,requestAnimationFrame:globalThis.requestAnimationFrame};
  const oldLoad=THREE.TextureLoader.prototype.load;
  const requests=[];
  t.after(()=>{
    THREE.TextureLoader.prototype.load=oldLoad;
    for(const [key,v] of Object.entries(saved)){
      if(v===undefined)delete globalThis[key];else globalThis[key]=v;
    }
  });
  globalThis.document={};
  globalThis.requestAnimationFrame=()=>{throw Error('A second render loop was started');};
  THREE.TextureLoader.prototype.load=function(url,done,_,fail){
    const map=new THREE.Texture();
    const req={url,map,done:()=>done(map),fail,disposed:0};
    map.addEventListener('dispose',()=>req.disposed++);
    requests.push(req);
    return map;
  };
  for(const low of [false,true]){
    let winter=true;
    const parent=new THREE.Group();
    const tick=api.attachHarborHolidayTree({parent,...near,yaw:0,low,groundY:()=>0,isWinter:()=>winter});
    function load(){
      for(let i=0;i<60&&!parent.children.length;i++)tick(near,i);
      assert.equal(parent.children.length,1);
      const group=parent.children[0];
      const request=requests.at(-1);
      assert.equal(request.url,new URL('../assets/island/harbor-fir'+(low?'-lo':'')+'.webp',import.meta.url).href);
      assert.ok(existsSync(new URL(request.url)));
      return {group,request,m:group.getObjectByName('harbor_fir_needle_sprays').material};
    }
    const {group,request,m}=load();
    assert.ok(m.map.isDataTexture);
    request.done();
    assert.equal(m.map,request.map);
    assert.equal(m.map.colorSpace,THREE.SRGBColorSpace);
    const count=()=>group.children.reduce((n,o)=>n+Math.min(o.geometry.drawRange.count,o.geometry.index.count),0);
    const high=count();
    tick({x:near.x+112,z:near.z},36);
    assert.ok(group.visible && count()<high*.83);
    tick(near,37);
    assert.equal(count(),high);
    winter=false;tick(near,38);
    assert.equal(request.disposed,1);
    winter=true;
    const offline=load();offline.request.fail();
    assert.ok(offline.m.map.isDataTexture);
    assert.equal(offline.request.disposed,1);
    winter=false;tick(near,39);
    winter=true;
    const late=load();
    winter=false;tick(near,40);late.request.done();
    assert.equal(late.request.disposed,1);
    assert.notEqual(late.m.map,late.request.map);
    assert.equal(parent.children.length,0);
  }
});
