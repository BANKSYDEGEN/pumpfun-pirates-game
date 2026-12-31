import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import './helpers/threeRegister.mjs';
globalThis.location={search:'?coast=1'};
const F=await import('../js/island/foot.js'), T=await import('three');
const {default:hill}=await import('../js/island/areas/hillRound.js');
const {default:fort}=await import('../js/island/areas/fort.js');

const atlas=new Proxy({}, {get:()=>[0,0,1,1]});
F.buildStreet(atlas,true,[]);F.buildInland(atlas,true,[]);F.buildCoast(atlas,true,[],false);
const mat=new T.MeshBasicMaterial({vertexColors:true}), MATS=new Proxy({}, {get:()=>mat}), OUT={plain:mat,sway:mat};
const ctx={H:F.H,MATS,OUT};
const path=(o,root)=>{
  const a=[];
  for(let x=o;x&&x!==root.parent;x=x.parent){
    const sib=x.parent?x.parent.children.filter(c=>c.name===x.name):[x];
    a.push((x.name||'g')+(sib.length>1?':'+sib.indexOf(x):''));
  }
  return a.reverse().join('/');
};
const keys=root=>{
  const seen=new Set(),out=new Map();
  root.traverse(o=>{
    const its=o.userData?.kitItems;
    if(!(its instanceof Map)||seen.has(its))return;
    seen.add(its);
    const base=path(o.parent&&!o.userData.bucket?.startsWith?.('sway')&&o.isMesh&&its===o.parent.userData.kitItems?o.parent:o,root);
    for(const it of its.values())out.set(base+'#'+it.key,it.box);
  });
  return out;
};
const corners=[[-421,-57],[-395,-57],[-421,-31],[-395,-31]];
const retired=(x,z)=>corners.some(([a,b])=>Math.abs(x-a)<.21&&Math.abs(z-b)<.21);
for(const low of [true,false])test('Hill Round retires only the obsolete upper standards, stable editor paths and existing Citadel colours ('+(low?'Low':'High')+')',()=>{
  const {near,far}=hill.build({...ctx,low}), map=keys(near);
  try{
    assert.equal(near.children.filter(o=>o.isMesh&&Math.abs(o.position.y-53.1)<.001&&corners.some(([x,z])=>Math.abs(o.position.x-x)<.01&&Math.abs(o.position.z-z-1.3)<.01)).length,0);
    for(const box of map.values()){
      const q=box.getCenter(new T.Vector3());
      assert.ok(!(retired(q.x,q.z)&&q.y>49.4&&q.y<54.8),'old pole/finial still emitted');
    }
    // Full saved-piece path set is the exact original build minus eight
    // pole and finial keys (the four cloth meshes never had an editor key).
    assert.equal(map.size,low?944:1010);
    assert.equal(createHash('sha256').update([...map.keys()].sort().join('\n')).digest('hex'),
      low?'a48ef588be8bb3c647c033905b62956a0ddcd3a9e336c3eb25a0dbd5724373fc':'6ce3ec2aed0eecf66fbbb60ce4a894e17a795a7585f636fc4b082f3e8fa2292c');
    const {near:active,far:farFort}=fort.build({...ctx,low});
    try{
      assert.ok(active.getObjectByName('fort_standards')?.geometry.attributes.position.count>0);
      assert.ok(active.getObjectByName('fort_flag_live')?.getObjectByName('fort_pfp_flag'));
    }finally{for(const root of [active,farFort])root.traverse(o=>{if(o.isMesh)o.geometry.dispose()});}
  }finally{for(const root of [near,far])root.traverse(o=>{if(o.isMesh)o.geometry.dispose()});}
});
