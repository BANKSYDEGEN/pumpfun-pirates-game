// Isolated, opt-in preview renderer. No live player, network, currency or save API.
import * as T from 'three';
import {PirateGLB} from './pirateGLB.js';
import {equip,unequip} from './pirateItems.js';
import {tailoredTop,previewPiece} from './privateerMixPreview.js';

export async function createPreviewRig({female=false,lod='lo'}={}){
 const rig=await PirateGLB.create({female,lod,v8Display:true});
 if(!rig.v7||!rig.atlasMeshes.length)throw Error('Preview requires the native pirate rig');
 let extras=[],disposed=false;
 function clearExtras(){for(const o of extras){o.removeFromParent();o.geometry.dispose();o.material.dispose()}extras=[]}
 function attach(g,name){if(!g)return;const b=rig.atlasMeshes[0];const m=new T.SkinnedMesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));m.name=name;m.frustumCulled=false;b.parent.add(m);m.bind(b.skeleton,b.bindMatrix);extras.push(m)}
 async function dress({cut=0,hat=-1,trim=0,pants='classic_pants',boots='boots_classic',pose='idle'}={}){
  if(disposed)throw Error('Preview is closed');
  clearExtras();
  const b=rig.atlasMeshes[0],names=b.skeleton.bones.map(b=>b.name),low=lod==='lo';
  // Equip the existing coat on this preview mannequin only. Replace that
  // preview mesh with the independent tailored pattern, then refresh coverage
  // by fitting the trousers. No production item ID or power is created.
  const suit=await equip(rig,'suit');
  const top=tailoredTop(female,names,'suit',low,{style:13+cut*5,hideHat:true});
  if(!suit||!top)throw Error('Preview coat could not be fitted');
  const old=suit.geometry;suit.geometry=top;top.userData.baseIndex=top.index;old.dispose();
  // Material of normal V8 art may have an atlas-specific shader; make the
  // procedural colors authoritative on this mannequin without touching caches.
  suit.material.dispose();
  suit.material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  await equip(rig,pants);
  if(boots==='none')unequip(rig,'boots');else await equip(rig,boots);
  attach(previewPiece(female,names,'suit',low,cut,'hat',hat),'preview_privateer_hat');
  attach(previewPiece(female,names,'suit',low,cut,'trim',trim),'preview_privateer_accessory');
  rig.play(pose);rig.update(.03);
  return {female,lod,cut,hat,trim,pants,boots,parts:extras.map(p=>p.name),triangles:rig.stats().tris};
 }
 function dispose(){if(disposed)return;disposed=true;clearExtras();for(const slot of Object.keys(rig.items||{}))unequip(rig,slot);rig.mixer.stopAllAction();rig.mixer.uncacheRoot(rig.scene);rig.root.removeFromParent();
 // Base GLB geometry and texture buffers may be shared with actual players;
 // never dispose shared assets. The private render context is released below.
 }
 return {rig,dress,dispose};
}
export function mountCollectionRenderer(stage,{low=true}={}){
 const scene=new T.Scene(),renderer=new T.WebGLRenderer({antialias:!low,alpha:false,powerPreference:'low-power'});
 const camera=new T.PerspectiveCamera(37,1,.02,20);camera.position.set(0,.85,3.45);camera.lookAt(0,.76,0);
 scene.background=new T.Color(0x1e3641);
 renderer.setPixelRatio(1);renderer.outputColorSpace=T.SRGBColorSpace;stage.append(renderer.domElement);
 scene.add(new T.HemisphereLight(0xffeed7,0x55778b,2.3));
 const key=new T.DirectionalLight(0xfff1ce,2.25);key.position.set(2,3,3);scene.add(key);
 const rim=new T.DirectionalLight(0x9fcfff,1.5);rim.position.set(-1,2,-3);scene.add(rim);
 let model=null,modelKey='',queue=Promise.resolve(),closed=false,angle=0;
 const repaint=()=>{if(closed)return;const w=Math.max(1,Math.min(560,stage.clientWidth)),h=Math.max(1,Math.min(560,stage.clientHeight));if(renderer.domElement.width!==w||renderer.domElement.height!==h){renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}renderer.render(scene,camera)};
 const resize=new ResizeObserver(repaint);resize.observe(stage);
 function show(selection){
  const req={...selection};
  queue=queue.catch(()=>{}).then(async()=>{
   if(closed)return null;
   const opts={female:req.body===1,lod:req.detail||'lo'},k=JSON.stringify(opts);
   if(k!==modelKey){model?.dispose();model=await createPreviewRig(opts);if(closed){model.dispose();model=null;return null}modelKey=k;scene.add(model.rig.root)}
   const result=await model.dress(req);if(closed)return null;model.rig.root.rotation.y=angle;repaint();return result;
  });
  return queue;
 }
 let start=null;
 stage.addEventListener('pointerdown',e=>{start=e.clientX;stage.setPointerCapture?.(e.pointerId)});
 stage.addEventListener('pointermove',e=>{if(start!==null&&model){angle+=(e.clientX-start)*.012;start=e.clientX;model.rig.root.rotation.y=angle;repaint()}});
 stage.addEventListener('pointerup',()=>start=null);stage.addEventListener('pointercancel',()=>start=null);
 function close(){if(closed)return;closed=true;resize.disconnect();renderer.domElement.remove();renderer.dispose();renderer.forceContextLoss();queue.catch(()=>{}).finally(()=>model?.dispose())}
 return {show,close};
}
