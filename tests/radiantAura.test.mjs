import './helpers/threeRegister.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
const T=await import('three');
const {createNftAura}=await import('../js/dock/nftAura.js');
const {AURA_COLORS}=await import('../js/collectionAuthority.js');
const {PRESTIGE_SILVER}=await import('../js/dock/prestigeAura.js');

function fixture(opts={}){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(55,1,.05,100);
 const hero=new T.Group(),peers=new Map();
 scene.add(hero);camera.position.set(0,1,4);camera.updateMatrixWorld();
 const clock={t:1000};
 const effect=createNftAura({local:()=>hero,peers:()=>peers,scene,now:()=>clock.t,
  net:()=>'',wallet:()=>'wallet',room:()=>'harbor',enabled:()=>true,signedProof:()=>'held',...opts});
 function show(first=false,suppress=false){
  effect.presentSelf(camera,first,clock.t,suppress);
  scene.updateMatrixWorld(true);camera.updateMatrixWorld();
  const mesh=scene.children.find(o=>o.visible&&o.name.startsWith('local-'));
  mesh?.onBeforeRender(null,scene,camera);
  return mesh;
 }
 return {scene,camera,hero,effect,peers,clock,show,tick:()=>effect.tick(true,camera)};
}
function attach(obj,female=false){
 const bones=['root','spine','head','forearm.L','forearmR','thighL','thighR','shin.L','shinR','upperarmL','upperarmR'].map(name=>{
  const b=new T.Bone();b.name=name;obj.add(b);return b;
 });
 obj.userData.v4={female,atlasMeshes:[{skeleton:{bones}}],items:{}};
 return Object.fromEntries(bones.map(b=>[b.name,b]));
}
const tint=m=>m.material.uniforms.uTint.value.getHex();
const sources=m=>m.material.uniforms.uSource.value;

test('all saved colors, fallback and precedence over prestige',()=>{
 let key,proof='held';
 const h=fixture({selfColor:()=>key,signedProof:()=>proof,prestigeSelf:()=>true});
 h.tick();
 for(const [name,val] of Object.entries(AURA_COLORS)){
  key=name;assert.equal(tint(h.show()),val.rgb);
 }
 key='__proto__';assert.equal(tint(h.show()),AURA_COLORS.gold.rgb);
 proof='none';const silver=h.show();
 assert.equal(tint(silver),PRESTIGE_SILVER);
 assert.equal(silver.material.uniforms.uSilver.value,1);
});
test('no proof, opt-out or inactive room means no visible aura',()=>{
 let proof='checking',allow=true;
 const h=fixture({showSelf:()=>allow,signedProof:()=>proof});
 h.tick();assert.equal(h.show(),undefined);
 proof='held';assert.ok(h.show()?.visible);
 allow=false;h.tick();assert.equal(h.show(),undefined);
 allow=true;h.tick();assert.ok(h.show());
 h.effect.tick(false,h.camera);assert.equal(h.show(),undefined);
});
test('the wallet-free owner preview uses gold and reuses its mesh on login',()=>{
 let w='';
 const h=fixture({wallet:()=>w,ownerPreview:()=>true,selfColor:()=>'tide'});
 h.tick();const preview=h.show();
 assert.equal(preview.name,'local-owner-aura-preview');assert.equal(tint(preview),AURA_COLORS.gold.rgb);
 w='wallet';h.tick();assert.equal(h.show(),preview);assert.equal(tint(preview),AURA_COLORS.tide.rgb);
});
test('owner preview tints both body and periphery; wallet and peer colors stay independent',()=>{
 let w='',key='violet',owner=true;
 const h=fixture({wallet:()=>w,ownerPreview:()=>owner,ownerPreviewColor:()=>key,selfColor:()=>'tide'});
 h.tick();const m=h.show();assert.equal(m.name,'local-owner-aura-preview');
 for(const [name,val] of Object.entries(AURA_COLORS)){key=name;assert.equal(tint(h.show()),val.rgb);h.show(true);assert.equal(tint(h.scene.getObjectByName('personal-nft-aura-periphery')),val.rgb);}
 key='__proto__';assert.equal(tint(h.show()),AURA_COLORS.gold.rgb);
 owner=false;assert.equal(h.show(),undefined);
 owner=true;key='ember';assert.equal(tint(h.show()),AURA_COLORS.ember.rgb);
 w='wallet';h.tick();assert.equal(tint(h.show()),AURA_COLORS.tide.rgb);
});
test('linked owner preview is local fallback only, yields to held proof and requires owner visibility',()=>{
 let proof='none',owner=true;
 const h=fixture({wallet:()=>'wallet',signedProof:()=>proof,ownerPreview:()=>owner,linkedOwnerPreview:()=>true,ownerPreviewColor:()=>'violet',selfColor:()=>'tide'});
 h.tick();const m=h.show();assert.equal(m.name,'local-owner-aura-preview');assert.equal(tint(m),AURA_COLORS.violet.rgb);
 owner=false;assert.equal(h.show(),undefined);owner=true;proof='held';assert.equal(h.show(),m);assert.equal(m.name,'local-verified-pirate-aura');assert.equal(tint(m),AURA_COLORS.tide.rgb);
});
test('near camera and cave suppression hide the mesh, first person keeps the existing periphery',()=>{
 const h=fixture();h.tick();const aura=h.show();
 assert.ok(aura.visible);assert.equal(h.show(true),undefined);
 assert.equal(h.scene.getObjectByName('personal-nft-aura-periphery').visible,true);
 assert.equal(h.show(true,true),undefined);
 assert.equal(h.scene.getObjectByName('personal-nft-aura-periphery').visible,false);
 h.camera.position.z=.5;assert.equal(h.show(),undefined);
 h.camera.position.z=36;assert.equal(h.show(),aura);
 h.hero.visible=false;assert.equal(h.show(),undefined);
});
test('late swim pitch, hand and boot motion follow the current world matrices',()=>{
 const h=fixture(),figure=new T.Group();h.hero.add(figure);const b=attach(figure);
 h.tick();const m=h.show();
 b.head.position.set(0,1,.13);b['forearm.L'].position.set(.37,.86,0);b.shinR.position.set(-.17,.3,0);
 h.hero.rotation.set(1.34,.7,-.35);h.hero.position.set(2,.3,-4);
 h.scene.updateMatrixWorld(true);m.onBeforeRender(null,h.scene,h.camera);
 const points=sources(m);
 for(const [i,bone,x,y,z] of [[0,b.head,0,.266,-.053],[7,b['forearm.L'],.127,-.018,-.032],[16,b.shinR,-.054,-.164,.026]]){
  const expected=bone.localToWorld(new T.Vector3(x,y,z));
  assert.ok(expected.distanceTo(new T.Vector3().copy(points[i]))<1e-6);
 }
 for(const pt of points){
  const eye=new T.Vector3().copy(pt).applyMatrix4(h.camera.matrixWorldInverse);
  assert.ok(m.material.uniforms.uBack.value>=-eye.z+pt.w);
 }
});
test('loading pose, female body replacement and helm all refresh their sources',()=>{
 let obj;
 const h=fixture({local:()=>obj});obj=h.hero;h.tick();const m=h.show();
 assert.equal(sources(m)[0].y,1.78);
 const b=attach(obj,true);b.head.position.y=1.1;
 h.show();assert.ok(Math.abs(sources(m)[0].y-1.354)<1e-6);
 const bare=sources(m)[1].y;obj.userData.v4.items.head={id:'hat_tricorn'};
 h.show();assert.ok(sources(m)[1].y>bare);
 obj=new T.Group();obj.userData.captain={};h.scene.add(obj);const helm=attach(obj);
 obj.position.x=4;helm.head.position.y=1;
 assert.equal(h.show(),m);assert.equal(sources(m)[0].x,4);
});
test('confirmed peers share geometry but poses, expiry and cleanup stay independent',async()=>{
 const h=fixture({net:()=>'viewer12',call:async(name,req)=>{
  assert.equal(name,'nft_aura');assert.deepEqual(req.peers,['peer111','peer222','peer333']);
  return {ok:true,peers:{peer111:1000},prestigePeers:{peer222:5000}};
 }});
 const actors=['peer111','peer222','peer333'].map(id=>{
  const o=new T.Group();h.peers.set(id,{pirate:{object:o}});h.scene.add(o);return o;
 });
 await h.tick();h.tick();
 const m=h.show(),a=actors[0].children[0],b=actors[1].children[0];
 assert.equal(actors[2].children.length,0);assert.equal(a.geometry,m.geometry);
 assert.equal(a.geometry,b.geometry);assert.notEqual(a.material,b.material);
 assert.equal(tint(a),AURA_COLORS.gold.rgb);assert.equal(tint(b),PRESTIGE_SILVER);
 actors[1].rotation.x=1.4;h.scene.updateMatrixWorld(true);
 a.onBeforeRender(null,h.scene,h.camera);b.onBeforeRender(null,h.scene,h.camera);
 assert.notEqual(sources(a)[0].z,sources(b)[0].z);
 h.clock.t+=1100;h.tick();assert.equal(a.visible,false);assert.equal(b.visible,true);
 h.peers.delete('peer111');h.tick();assert.equal(a.parent,null);
 let disposed=0;m.geometry.addEventListener('dispose',()=>disposed++);
 h.effect.clear();h.effect.clear();assert.equal(disposed,1);assert.equal(b.parent,null);assert.equal(m.parent,null);
});
test('low and high keep their respective peer cutoffs',async()=>{
 for(const low of [true,false]){
  const h=fixture({low,net:()=>'viewer12',call:async()=>({ok:true,peers:{peer111:1000}})});
  const o=new T.Group();h.peers.set('peer111',{pirate:{object:o}});
  await h.tick();h.tick();const glow=o.children[0];
  o.position.z=4-(low?25:43);h.tick();assert.equal(glow.visible,false);
  o.position.z+=2;h.tick();assert.equal(glow.visible,true);
 }
});
test('mesh is depth-tested, non-pickable, static between frames and lighter on Low',()=>{
 const counts=[];
 for(const low of [true,false]){
  const h=fixture({low});h.tick();const m=h.show(),pos=m.geometry.attributes.position;
  counts.push(m.geometry.index.count/3);
  assert.ok(m.material.depthTest&&!m.material.depthWrite&&m.material.forceSinglePass);
  assert.equal(m.material.blending,T.AdditiveBlending);
  assert.ok(m.geometry.boundingBox.isEmpty());
  const hits=[];m.raycast(null,hits);assert.deepEqual(hits,[]);
  const old=m.material.uniforms.uTime.value;
  h.clock.t+=16;assert.equal(h.show(),m);assert.notEqual(m.material.uniforms.uTime.value,old);
  assert.equal(m.geometry.attributes.position,pos);assert.equal(pos.version,0);
  assert.ok(pos.array.every(Number.isFinite));assert.ok(m.geometry.index.array.every(i=>i<pos.count));
 }
 assert.ok(counts[0]<counts[1]/3);
});

test('far zero-alpha ribbons use shared 34-triangle glow-only geometry with no new material; both retire once',()=>{
 const h=fixture();h.tick();const m=h.show(),full=m.geometry,material=m.material;
 let a=0,b=0;full.addEventListener('dispose',()=>a++);
 h.camera.position.z=20;h.show();const halo=m.geometry;assert.notEqual(halo,full);
 assert.equal(halo.index.count/3,34);assert.equal(m.material,material);assert.equal(material.fog,true);
 halo.addEventListener('dispose',()=>b++);
 h.camera.position.z=4;h.show();assert.equal(m.geometry,full);
 h.camera.position.z=20;h.show();assert.equal(m.geometry,halo);
 h.effect.clear();h.effect.clear();assert.deepEqual([a,b],[1,1]);
});
