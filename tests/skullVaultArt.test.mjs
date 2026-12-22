import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';

const three = new URL('../vendor/three-0.165.0/build/three.module.min.js',import.meta.url);
const h=registerHooks({resolve(id,ctx,next){
  return id==='three'?{url:three.href,shortCircuit:true,format:'module'}:next(id,ctx);
}});
const T=await import('three');
const C=await import('../js/island/skullCaveArt.js');
const {createVault}=await import('../js/island/skullVault.js');
h.deregister();

const anchor={x:90,y:30,z:188},far={x:-40,y:125,z:-230};
function construct(low,tunnels){
  const v=createVault(low,tunnels,{value:0},anchor);
  for(const {inside,g} of C.caveEnvelope(low,true,tunnels))if(inside)v.collect(g,'hall');
  if(tunnels)for(const {kind,g} of C.skullTunnelBuild(low))if(kind!=='cap')v.collect(g,kind);
  v.finish();return v;
}
for(const low of [false,true])test('batched '+(low?'low':'high')+' cave geometry and culling',()=>{
  const v=construct(low,true);
  v.update(far);assert.equal(v.root.children.length,2);
  v.update(anchor);v.update(anchor);
  const names=v.root.children.map(o=>o.name);
  assert.equal(new Set(names).size,5);
  assert.equal(names.length,5);
  let triangles=0;
  for(const obj of v.root.children){
    const {geometry:g}=obj;
    assert.ok(g.index.count>0&&g.index.count%3===0);
    triangles+=g.index.count/3;
    const p=g.attributes.position;
    assert.ok(g.index.array.every(i=>i<p.count),obj.name);
    for(const a of Object.values(g.attributes)){
      assert.equal(a.count,p.count,obj.name);
      assert.ok(a.array.every(Number.isFinite),obj.name);
    }
    if(obj.name==='skull_firelight')continue;
    assert.equal(g.attributes.color.normalized,true);
    assert.ok(g.attributes.aSurface.array.every(k=>k<=11));
    const n=g.attributes.normal;
    assert.ok(n.array.every(x=>Math.abs(x)<1.001));
    if(obj.name==='skull_limestone'){
      let corners=0;
      for(let i=0;i<p.count;i++)if(g.attributes.aSurface.getX(i)===10){
        assert.ok(Math.abs(p.getY(i)-.035)<1e-5);corners++;
      }
      assert.equal(corners,4);
    }
  }
  console.log('Cave-only triangle count:',triangles);
  assert.ok(triangles<(low?20000:50000));
  assert.equal(v.root.getObjectByName('skull_shipwreck'),undefined);
  v.update(far);
  for(const name of ['skull_treasury','skull_loop_stone','skull_firelight'])assert.equal(v.root.getObjectByName(name).visible,false);
  v.update(far,true);assert.ok(v.root.children.every(o=>o.visible));
  const pt=v.root.localToWorld(new T.Vector3(-4.1,0,-12.46));
  assert.ok(pt.distanceTo(new T.Vector3(94.1,30,200.46))<1e-6);
});

test('no lower gallery when the tunnel switch is off',()=>{
  const v=construct(true,false);v.update(anchor,true);
  assert.equal(v.root.getObjectByName('skull_shipwreck'),undefined);
  assert.equal(v.root.getObjectByName('skull_gallery'),undefined);
  assert.ok(v.root.getObjectByName('skull_treasury'));
});

test('new art files are present in the service worker shell',()=>{
  const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
  for(const name of ['Vault','VaultLook','Gallery','Reliquary','Ribs','Hoard','Mines']){
    assert.ok(sw.includes('./js/island/skull'+name+'.js'),name);
  }
});
