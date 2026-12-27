import './helpers/threeRegister.mjs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
const T=await import('three');
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const {MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js');
const {refitDeckSandals}=await import('../js/trouserFit.js');
const {bootKeep}=await import('../js/bootPeg.js');
globalThis.self=globalThis;
async function asset(sex,lod='hi'){
  const folder=sex==='female'?'v7f_fit':'v7m_fit';
  const raw=readFileSync(new URL('../assets/pirates/items/'+folder+'/sandals_'+sex+'_'+lod+'.glb',import.meta.url));
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register(()=>({name:'geometryOnly',loadMaterial:()=>Promise.resolve(new T.MeshBasicMaterial())}));
  const gltf=await loader.parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'');
  let mesh;gltf.scene.traverse(o=>{if(o.isSkinnedMesh)mesh=o;});return mesh;
}
function attrs(g){
  return Object.fromEntries(Object.entries(g.attributes).map(([k,a])=>[k,a.array.slice()]));
}
for(const sex of ['female','male'])test('High '+sex+' fitted deck sandals preserve sources and both peg routes',async()=>{
  const src=await asset(sex),orig=src.geometry,names=src.skeleton.bones.map(b=>b.name),f=sex==='female';
  const before=attrs(orig),index=orig.index.array.slice(),g=orig.clone();
  assert.ok(refitDeckSandals(g,names,f,orig));
  assert.ok(g.attributes.position.count<orig.attributes.position.count,'vertices reduced');
  assert.ok(g.index.count<orig.index.count,'triangles reduced');
  assert.deepEqual(attrs(orig),before,'source unchanged');
  assert.deepEqual(orig.index.array,index);
  const P=g.attributes.position,J=g.attributes.skinIndex,W=g.attributes.skinWeight,M=g.attributes._bootdye;
  const shin=names.map(n=>n.replace(/[^a-z]/gi,'').toLowerCase());
  let minY=Infinity,maxY=-Infinity,minX=Infinity,minZ=Infinity,maxZ=-Infinity; let masks={0:0,1:0};
  for(let i=0;i<P.count;i++){
    const x=P.getX(i),y=P.getY(i),z=P.getZ(i);
    assert.ok(Number.isFinite(x+y+z));assert.ok(Math.abs(x)>.025,'sandals never span the centreline');
    minX=Math.min(minX,Math.abs(x));minY=Math.min(minY,y);maxY=Math.max(maxY,y);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);
    assert.equal(shin[J.getX(i)],x>0?'shinl':'shinr');assert.equal(W.getX(i),1);assert.equal(W.getY(i)+W.getZ(i)+W.getW(i),0);
    masks[M.getX(i)]++;
  }
  assert.ok(minY>-.016&&minY<0&&maxY>.095&&maxY<.14);
  assert.ok(minZ<-.065&&maxZ>.15&&maxZ<.20);
  assert.ok(masks[0]>0&&masks[1]>0,'explicit leather versus metal/trim mask');
  for(let i=0;i<g.index.count;i+=3){
    const ids=[g.index.getX(i),g.index.getX(i+1),g.index.getX(i+2)];
    assert.ok(ids.every(id=>id<P.count));
    assert.ok(ids.every(id=>Math.sign(P.getX(id))===Math.sign(P.getX(ids[0]))));
    const [a,b,c]=ids.map(id=>new T.Vector3().fromBufferAttribute(P,id));
    assert.ok(b.sub(a).cross(c.sub(a)).lengthSq()>1e-21,'no tiny/degenerate cap triangles');
  }
  for(const left of [true,false]){
    const keep=bootKeep(P,g.index.array,left,!left);
    assert.equal(keep.length,g.index.count/2);
    assert.ok(keep.every(i=>P.getX(i)*(left?1:-1)<0));
  }
  assert.deepEqual(bootKeep(P,g.index.array,true,true),[]);
  assert.deepEqual(bootKeep(P,g.index.array,false,false),Array.from(g.index.array));
  const exact=attrs(g),cache=orig.clone();assert.ok(refitDeckSandals(cache,names,f,orig));assert.deepEqual(attrs(cache),exact);
  g.attributes.position.setX(0,777);g.index.setX(0,123);
  const third=orig.clone();assert.ok(refitDeckSandals(third,names,f,orig));assert.deepEqual(attrs(third),exact);
  assert.deepEqual(third.index.array,cache.index.array,'cache not poisoned');
  const low=(await asset(sex,'lo')).geometry;
  assert.equal(refitDeckSandals(low.clone(),names,f,low),false,'authored low remains unchanged');
  const bad=orig.clone();assert.equal(refitDeckSandals(bad,names.map(n=>n.replace(/shin[.]?L/i,'unset')),f,orig),false);
  assert.deepEqual(attrs(bad),before,'unsupported rig untouched');
  assert.equal(refitDeckSandals(orig,names,f,orig),false,'never replace the cached source itself');
  console.log(sex,{oldVertices:orig.attributes.position.count,newVertices:P.count,oldTriangles:orig.index.count/3,newTriangles:cache.index.count/3,minX,minY,maxY,minZ,maxZ,masks});
});

// Actual production V9 equip route (real native rig and GLBs; texture upload
// and final pixels are intentionally verified in the separate browser lane).
const {nodeDraco}=await import('./helpers/armDraco.mjs');
const {PirateGLB}=await import('../js/pirateGLB.js');
const {gfxFlags}=await import('../js/phoneMode.js');
const {equip,unequip}=await import('../js/pirateItems.js');
async function geometryOnly(url){
  const raw=readFileSync(new URL('../'+new URL(url,'file:///').pathname.slice(1),import.meta.url));
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setDRACOLoader(nodeDraco);
  loader.register(()=>({name:'geometryOnly',loadMaterial:()=>Promise.resolve(new T.MeshBasicMaterial())}));
  return loader.parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'');
}
for(const female of [true,false])test('actual V9 '+(female?'female':'male')+' equip keeps body coverage, peg routing and disposes private sandal exactly once',async(t)=>{
  const old={...gfxFlags},globals={self:globalThis.self,document:globalThis.document,Image:globalThis.Image};
  t.after(()=>{Object.assign(gfxFlags,old);for(const [k,v] of Object.entries(globals)){if(v===undefined)delete globalThis[k];else globalThis[k]=v;}});
  globalThis.self=globalThis;globalThis.Image=class{set src(s){queueMicrotask(()=>this.onload?.());}};
  globalThis.document={baseURI:'file:///',createElement:()=>({getContext:()=>null})};
  t.mock.method(GLTFLoader.prototype,'loadAsync',geometryOnly);
  t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture());
  Object.assign(gfxFlags,{ultra:false,nativeTex:true,compact:false,phoneMode:false});
  const p=await PirateGLB.create({female,body:'v9',lod:'hi'});
  assert.ok(p.v9);p.worldLitWardrobe=true;
  await equip(p,'classic_pants');await equip(p,'shirt');
  function body(){return p.atlasMeshes.map(m=>m.geometry.index?.array?.slice()||null);}
  const opts={colors:{recolor:'#315e68'}};
  // Desktop Low can retain a high rig; force its actual legacy item route.
  gfxFlags.nativeTex=false;
  const orig=await equip(p,'sandals',opts);
  const originalBody=body(),origIndices=orig.geometry.index.array.slice();
  assert.equal(orig.geometry.attributes.position.count,female?2738:4818);
  assert.equal(orig.userData.deckSandalCut,undefined);
  await equip(p,'peg_l');const leftBody=body();unequip(p,'legL');
  await equip(p,'peg_r');const rightBody=body();unequip(p,'legR');
  assert.deepEqual(orig.geometry.index.array,origIndices);
  // Actual high route creates the replacement on the same skeleton.
  gfxFlags.nativeTex=true;
  const fit=await equip(p,'sandals',opts);
  assert.equal(fit.geometry.attributes.position.count,2464);
  assert.equal(fit.geometry.index.count,12240);
  assert.equal(fit.userData.deckSandalCut,true);
  assert.equal(fit.userData.gearRecolor.hasBootDye,true);
  assert.equal(fit.skeleton,p.atlasMeshes[0].skeleton);
  assert.deepEqual(body(),originalBody,'same body and foot coverage as the legacy item');
  // Inspect native body footbed contact in actual V9 bind space. The
  // sole's widest closed row is row 4 of 36 perimeter samples per side.
  const BP=p._v9Body, SP=fit.geometry.attributes.position;
  for(const side of [1,-1]){
    const off=(side>0?0:SP.count/2)+4*36;
    const poly=Array.from({length:36},(_,k)=>[SP.getX(off+k),SP.getZ(off+k)]);
    let count=0,miss=0,maxOutside=0;
    for(let i=0;i<BP.count;i++){
      const x=BP.getX(i),y=BP.getY(i),z=BP.getZ(i);
      if(x*side<=0||Math.abs(x)>.4||y<.010||y>.025)continue;
      count++;let inside=false,dist=Infinity;
      for(let j=0,k=poly.length-1;j<poly.length;k=j++){
        const [ax,az]=poly[k],[bx,bz]=poly[j];
        if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside;
        const dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
        dist=Math.min(dist,Math.hypot(x-ax-t*dx,z-az-t*dz));
      }
      if(!inside){miss++;maxOutside=Math.max(maxOutside,dist);}
    }
    assert.ok(count>30);assert.equal(miss,0,'native footbed sits under every sampled sole-level foot vertex');
    console.log('native foot outline',female,side,{count,miss,maxOutside});
  }
  const full=fit.geometry.index.array.slice();
  await equip(p,'peg_l');
  assert.equal(fit.geometry.index.count,6120);assert.deepEqual(body(),leftBody);
  unequip(p,'legL');assert.deepEqual(fit.geometry.index.array,full);
  await equip(p,'peg_r');
  assert.equal(fit.geometry.index.count,6120);assert.deepEqual(body(),rightBody);
  unequip(p,'legR');assert.deepEqual(fit.geometry.index.array,full);
  p.play('run');p.footState='run';p.footSpeed=4.5;p.update(1/60);
  let disposed=0;fit.geometry.addEventListener('dispose',()=>disposed++);
  unequip(p,'boots');assert.equal(disposed,1);
  const again=await equip(p,'sandals',opts);assert.deepEqual(again.geometry.index.array,full);
  assert.notEqual(fit.geometry.attributes.position,again.geometry.attributes.position);
  gfxFlags.compact=true;
  const excluded=await equip(p,'sandals',opts);assert.equal(excluded.geometry.attributes.position.count,female?2738:4818);
  gfxFlags.compact=false;gfxFlags.phoneMode=true;
  const phone=await equip(p,'sandals',opts);assert.equal(phone.geometry.attributes.position.count,female?2738:4818);
  unequip(p,'boots');
});
