// Run with node --import ./tests/helpers/threeRegister.mjs --test tests/musketSight.test.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {createViewHands} from '../js/viewHands.js';
import {MUSKET_IDS,musketGeo,musketMuzzle} from '../js/onfoot/swords.js';
import {decorateMusket} from '../js/onfoot/weaponDecor.js';
import {adsZoomAt} from '../js/onfoot/tpsMath.js';
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),cache=new Map();
async function streamed(id,lod){
  const base=id.replace(/^relic_/,'');
  const key=base+'_'+lod;
  if(!cache.has(key)){
    const b=await readFile(new URL('../assets/pirates/items/v5/weapon_musket_'+key+'.glb',import.meta.url));
    const {scene}=await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
    scene.updateMatrixWorld(true);
    scene.traverse(o=>{if(o.isMesh)cache.set(key,o.geometry.clone().applyMatrix4(o.matrixWorld));});
  }
  assert.ok(cache.has(key));return cache.get(key);
}
function arena(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(78,1.75,.085,9000);
  const hands=createViewHands(scene),w={eyeRay:{},camYaw:0};
  const st={recoil:0},rig={st},battle={zone:2,tps:{st:{ads:1}},rig};
  camera.position.set(4,23,-12);camera.rotation.set(.27,-.94,.07,'YXZ');camera.updateMatrixWorld();
  let t=0;
  function draw(ads=1,scope=false,vr=null){
    camera.zoom=adsZoomAt(ads,{scope});camera.updateProjectionMatrix();
    battle.tps.st.ads=ads;
    hands.update(camera,battle,w,'foot',t+=.25,vr);scene.updateMatrixWorld(true);
  }
  function equip(id,g,ornate,scope){
    const gun=new T.Mesh(g,new T.MeshToonMaterial({vertexColors:true}));
    const shell=new T.Mesh(g,new T.MeshBasicMaterial({side:T.BackSide}));
    shell.userData.outline=true;gun.add(shell);
    if(ornate)decorateMusket(gun,id,{musket:'legendary',accBits:15,acc:{scope,stock:true,horn:true,bayonet:true}});
    rig.musketId=id;rig.musket=gun;
    draw(0);return gun;
  }
  // The former centre-only test passed even with an entire gold buttplate in
  // the lower half of the view. Include every drawn child, in screen space.
  function measure(){
    const gun=scene.getObjectByName('View musket');
    assert.ok(gun);assert.ok(w.eyeRay.barrel.equals(gun.matrixWorld));
    let top=-Infinity,stock=-Infinity,tip=-Infinity,arm=-Infinity;
    const local=gun.matrixWorld.clone().invert();
    const p=new T.Vector3(),view=new T.Matrix4(),toGun=new T.Matrix4();
    const cover=node=>{
      if(!node.isMesh||!node.layers.mask)return;
      view.multiplyMatrices(camera.matrixWorldInverse,node.matrixWorld);
      toGun.multiplyMatrices(local,node.matrixWorld);
      const a=node.geometry.attributes.position;
      for(let i=0;i<a.count;i++){
        p.fromBufferAttribute(a,i).applyMatrix4(view);
        if(p.z>=-camera.near)continue;
        const sy=p.y*camera.projectionMatrix.elements[5]/-p.z;
        if(!Number.isFinite(sy))throw Error('nonfinite vertex');
        top=Math.max(top,sy);
        p.fromBufferAttribute(a,i).applyMatrix4(toGun);
        if(p.z<.095)stock=Math.max(stock,sy);
        if(p.z>1)tip=Math.max(tip,sy);
      }
    };
    gun.traverseVisible(cover);
    for(const name of ['Left glove','Right glove']){
      const hand=scene.getObjectByName(name);
      for(const child of hand.children){
        if(!child.visible||child===gun)continue;
        view.multiplyMatrices(camera.matrixWorldInverse,child.matrixWorld);
        const a=child.geometry.attributes.position;
        for(let i=0;i<a.count;i++){
          p.fromBufferAttribute(a,i).applyMatrix4(view);
          if(p.z< -camera.near)arm=Math.max(arm,p.y*camera.projectionMatrix.elements[5]/-p.z);
        }
      }
    }
    return {top,stock,tip,arm};
  }
  return {scene,camera,hands,w,st,rig,battle,draw,equip,measure};
}
for(const lod of ['hi','lo'])test('all ten '+lod+' muskets clear the reticle, with the butt fully below the screen',async()=>{
  const a=arena();
  let high=-Infinity,heel=-Infinity,arms=-Infinity,lowest=Infinity,n=0;
  for(const id of MUSKET_IDS)for(const scope of [false,true]){
    const g=await streamed(id,lod);
    const gun=a.equip(id,g,true,scope),mask=gun.layers.mask;
    const width=gun.children.length;
    const forged=id.startsWith('relic_');
    assert.equal(a.scene.getObjectByName('View musket').layers.mask,mask);
    assert.equal(mask===0,forged);
    for(const [fov,aspect] of [[60,16/9],[78,21/9],[78,.49],[100,4/3]]){
      a.camera.fov=fov;a.camera.aspect=aspect;a.draw(1,scope);
      const {top,stock,tip,arm}=a.measure(),label=[lod,id,fov,aspect,scope,top,stock,tip,arm].join(' ');
      assert.ok(stock< -1,label+' butt visible');
      assert.ok(top< (scope?-1:-.178),label+' obscures aim');
      assert.ok(arm<-.135,label+' hand above sight');
      if(!scope)assert.ok(tip>-.87,label+' no muzzle visible');
      high=Math.max(high,top);heel=Math.max(heel,stock);arms=Math.max(arms,arm);
      if(!scope)lowest=Math.min(lowest,tip);
      n++;
    }
    assert.equal(gun.children.length,width);assert.equal(gun.layers.mask,mask);assert.equal(gun.geometry,g);
  }
  console.log({lod,cases:n,high,heel,arms,lowest});
});
test('hip, raise, wall, recoil and reload stay clear through the blended poses',()=>{
  const a=arena();
  for(const id of ['dragoon','blunder_gold','relic_bone']){
    a.equip(id,musketGeo(id),true,false);
    for(const wall of [0,1]){
      a.w.eyeWall=wall;a.w.speed=5;
      for(let i=0;i<=16;i++){
        a.w.camYaw+=.5;a.draw(i/16);
        const r=a.measure();assert.ok(r.top<-.12&&r.arm<-.08,[id,wall,i,JSON.stringify(r)].join(' '));
      }
      a.st.reloadLength=1.2;
      for(let i=0;i<=16;i++){
        a.st.recoil=Math.max(0,1-i*.4);a.st.reloadTime=1.2*(1-i/16);a.draw();
        const r=a.measure();assert.ok(r.top<-.12&&r.arm<-.08,[id,wall,i,JSON.stringify(r)].join(' '));
      }
    }
  }
});
test('late GLB replacement remeasures the sight and reuses the displayed gun',async()=>{
  const a=arena(),id='blunder_gold',g=musketGeo('navy').clone();
  a.equip(id,g,false,false);a.draw();
  const copy=a.scene.getObjectByName('View musket');
  g.copy(await streamed(id,'hi'));a.draw();
  assert.equal(copy,a.scene.getObjectByName('View musket'));assert.equal(copy.geometry,g);
  const r=a.measure();assert.ok(r.stock< -1&&r.top<-.178);
  assert.ok(musketMuzzle(id).applyMatrix4(a.w.eyeRay.barrel).distanceTo(a.camera.position)>.7);
});
test('VR respects the tracked grip and leaves head and world weapons alone through tracking loss',()=>{
  const a=arena(),gun=a.equip('navy',musketGeo('navy'),true,true);
  const pose=x=>({position:new T.Vector3(x,-.07,-.23),quaternion:new T.Quaternion(),tracked:true});
  const vr={left:pose(-.16),right:pose(.09)},view=a.camera;
  view.position.set(0,0,0);view.quaternion.identity();view.updateMatrixWorld();
  const initial=gun.matrixWorld.clone();
  a.draw(1,true,vr);
  const hand=a.scene.getObjectByName('Right glove');
  assert.ok(hand.position.equals(vr.right.position));assert.ok(hand.quaternion.equals(vr.right.quaternion));
  assert.ok(view.position.length()===0&&view.quaternion.w===1);
  assert.ok(initial.equals(gun.matrixWorld));
  vr.right.tracked=false;a.draw(1,true,vr);
  assert.equal(hand.visible,false);assert.equal(a.w.eyeRay.barrel,null);
  a.draw();assert.equal(hand.visible,true);assert.ok(a.measure().stock< -1);
});
test('outfits keep their palette, pending hook stays hidden and the sword stays in its left hand',()=>{
  const a=arena(),gear={outfit:'coat',skinColor:5,hook:'hook',hookSide:'R'};
  a.equip('dragoon',musketGeo('dragoon'),true,false);
  const l=a.scene.getObjectByName('Left glove'),r=a.scene.getObjectByName('Right glove');
  let t=1;
  const dress=appearance=>a.hands.update(a.camera,a.battle,a.w,'foot',t+=.25,null,null,appearance);
  const look={gear,gearColors:{cloth:'#345faa',trim:'#f1c26b'}};
  const first=mesh=>new T.Color().fromBufferAttribute(mesh.geometry.attributes.color,0);
  dress(look);
  assert.equal(r.getObjectByName('hook').visible,false);
  const sleeve=l.getObjectByName('sleeve'),hand=r.getObjectByName('grip');
  const coat=sleeve.geometry,grip=hand.geometry,skin=first(hand),ver=grip.attributes.color.version;
  assert.ok(first(sleeve).b>first(sleeve).r);
  dress(look);assert.equal(grip.attributes.color.version,ver);
  dress({gear:{outfit:'tank',skinColor:3}});
  assert.notEqual(coat,sleeve.geometry);assert.notDeepEqual(skin,first(hand));
  dress({...look,pirateSkin:'pilly'});assert.ok(first(hand).g>first(hand).r);
  dress({...look,scubaVisual:true});assert.notEqual(sleeve.geometry,coat);
  dress(look);assert.equal(sleeve.geometry,coat);assert.equal(hand.geometry,grip);
  a.battle.zone=1;a.rig.sword=new T.Mesh(new T.BoxGeometry(.01,.7,.02));a.rig.swordHand='L';
  dress(look);assert.equal(r.getObjectByName('hook').visible,false);
  assert.ok(l.children.some(c=>c.geometry===a.rig.sword.geometry));
  assert.equal(a.w.eyeRay.barrel,null);
});
test('support hand follows the barrel length, stays on one mesh throughout reload, and frees up on a zipline',()=>{
  const a=arena(),l=a.scene.getObjectByName('Left glove'),r=a.scene.getObjectByName('Right glove');
  const grip=l.getObjectByName('grip');
  a.equip('blunder',musketGeo('blunder'),true,false);a.draw();
  const gap=l.position.distanceTo(r.position);
  a.equip('navy',musketGeo('navy'),true,false);a.draw();
  const g=grip.geometry;
  assert.ok(l.position.distanceTo(r.position)>gap+.05);
  a.st.reloadLength=1;
  for(let i=0;i<=10;i++){
    a.st.reloadTime=1-i/10;a.draw();assert.equal(grip.geometry,g);
  }
  const point=new T.Vector3(3,4,5);
  const zip={kind:'zip',heading:0,contacts:[true,true],reach:[point,point]};
  a.hands.update(a.camera,a.battle,a.w,'foot',9,null,zip);
  assert.notEqual(grip.geometry,g);assert.deepEqual(point,l.position);assert.notDeepEqual(point,r.position);
});

import {tailoredTop} from '../js/pirateTailoring.js';
import {createMotion,groundPose} from '../js/viewMotion.js';
import {createStations} from '../js/viewStations.js';
import {SKIN_SWATCHES} from '../js/pirateGear.js';
const names='root spine thighL thighR shinL shinR upperarmL upperarmR forearmL forearmR'.split(' ');
const skeleton={bones:names.map(name=>({name}))};
test('real male and female shirt, tee and coat cuffs reuse both sides of the dyed garment',()=>{
  const a=arena(),m=createMotion();m.kind='ground';let t=0;
  const paint=app=>a.hands.update(a.camera,a.battle,a.w,'foot',t+=.04,null,m,app);
  for(const female of [false,true])for(const low of [false,true])for(const id of ['cloth_coat','suit','shirt','cloth_tshirt']){
    const gear={outfit:id.replace('cloth_',''),skinColor:5},v4={female,items:{}};
    const look={gear,v4};
    const geo=tailoredTop(female,names,id,low,{shirt:'#e22413',coat:'#e22413',accent:'#2a4453'});
    const old=geo.attributes.color.array.slice();
    paint(look);
    v4.items.outfit={id,nativeCut:true,obj:{geometry:geo,skeleton}};
    paint(look);
    const fitted=[];
    for(const name of ['Left glove','Right glove']){
      const h=a.scene.getObjectByName(name),s=h.getObjectByName('sleeve').geometry;
      assert.equal(s.name,'Worn sleeve / '+id);
      assert.ok(s.index.count>h.userData.style.bare.index.count+30);
      const pos=s.attributes.position;
      const edge=id==='cloth_tshirt'?.445:id==='shirt'?.149:.07;
      const maxRadius=id==='cloth_tshirt'?.0731:.0421;
      for(let j=0;j<h.userData.style.bare.attributes.position.count;j++){
        if(pos.getZ(j)>=edge)assert.ok(Math.hypot(pos.getX(j),pos.getY(j))<=maxRadius,'skin outside cuff');
      }
      const col=s.attributes.color;
      let found=false;
      for(let j=0;j<col.count;j++)if(col.getX(j)>col.getY(j)*12){found=true;break;}
      assert.ok(found,id+' sleeve dye');
      assert.ok(s.attributes.position.array.every(Number.isFinite));fitted.push(s);
    }
    paint(look);
    assert.equal(a.scene.getObjectByName('Right glove').getObjectByName('sleeve').geometry,fitted[1]);
    let released=0;fitted.forEach(g=>g.addEventListener('dispose',()=>released++));
    v4.items.outfit=null;paint(look);assert.equal(released,2);
    assert.deepEqual(geo.attributes.color.array,old);
  }
});
test('all skin swatches follow a live change to the same gear object at the wheel',()=>{
  const a=arena(),m=createMotion(),gear={outfit:'shirtless'},appearance={gear};
  m.kind='wheel';m.contacts.fill(true);
  const h=a.scene.getObjectByName('Left glove');
  for(let i=1;i<=SKIN_SWATCHES.length;i++){
    gear.skinColor=i;
    a.hands.update(a.camera,null,null,'helm',i,null,m,appearance);
    const sleeve=h.getObjectByName('sleeve').geometry;
    const col=new T.Color().fromBufferAttribute(sleeve.attributes.color,0);
    const expected=new T.Color(SKIN_SWATCHES[i-1][1]).multiplyScalar(.98);
    assert.ok(Math.abs(col.r-expected.r)+Math.abs(col.g-expected.g)+Math.abs(col.b-expected.b)<.0001);
  }
});
test('both grips follow the rotating wheel tangent, roll with the hull and release in VR',()=>{
  const a=arena(),m=createMotion(),mesh=new T.Group(),body=new T.Group();
  mesh.add(body);body.rotation.set(.2,.7,-.14);mesh.position.set(4,0,-1);
  const wheel=new T.Vector3(0,1.2825,.54),u={value:0},p={mesh,hp:100,yaw:.7};
  Object.assign(mesh.userData,{body,anchors:[{role:'captain',wheel}],crew:{uSteer:u,uS:{value:1.35}}});
  const game={t:0},s=createStations({player:()=>p,scene:a.scene,game,dock:()=>null});
  for(let j=0;j<=80;j++){
    u.value=-1+j*.025;game.t+=1/60;
    s.update(m,new T.Vector3(),null,p,'helm');
    a.hands.update(a.camera,null,null,'helm',game.t,null,m);
    for(const [i,name] of ['Left glove','Right glove'].entries()){
      const h=a.scene.getObjectByName(name);
      const up=new T.Vector3(0,1,0).applyQuaternion(h.quaternion);
      const r=body.worldToLocal(h.position.clone()).sub(wheel);r.z=0;
      assert.ok(up.dot(r.transformDirection(body.matrixWorld))>.9999);
      assert.equal(h.getObjectByName('grip').geometry,h.userData.style.rim);
      assert.ok(m.rimLift[i]>=0&&m.rimLift[i]<=1);
    }
  }
  const hand=i=>({position:m.reach[i].clone(),quaternion:new T.Quaternion(),tracked:true,b:[false,true]});
  const vr={left:hand(0),right:hand(1)};
  a.hands.update(a.camera,null,null,'helm',2,vr,m);
  const left=a.scene.getObjectByName('Left glove');
  assert.equal(left.getObjectByName('grip').geometry,left.userData.style.rim);
  vr.left.b[1]=false;vr.left.position.x+=.25;
  a.hands.update(a.camera,null,null,'helm',2.1,vr,m);
  assert.ok(left.getObjectByName('open').visible);assert.deepEqual(left.position,vr.left.position);
});
test('sprint pumps alternate below the center, with bounded cadence and a smooth stop at 30, 60 and 90 Hz',()=>{
  for(const hz of [30,60,90]){
    const m=createMotion(),h=[new T.Group(),new T.Group()],w={body:{},speed:9.6};
    const extent=[Infinity,-Infinity];let closest=-1,cycles=0,last=0;
    for(let j=0;j<3*hz;j++){
      m.tick(1/hz,j/hz,w,null,'foot',null,false);
      if(m.stride<last)cycles++;last=m.stride;
      for(let i=0;i<2;i++){
        const old=h[i].position.clone();groundPose(h[i],i,m);
        const p=h[i].position;
        if(j>0)assert.ok(old.distanceTo(p)<.088,'jump in gait');
        closest=Math.max(closest,p.y);
        extent[0]=Math.min(extent[0],p.z);extent[1]=Math.max(extent[1],p.z);
      }
      if(j>hz)assert.ok(Math.abs(h[0].position.z+h[1].position.z+.798)<.002);
    }
    assert.ok(closest<-.22);assert.ok(extent[1]-extent[0]>.21);assert.equal(cycles,5);
    w.speed=0;
    for(let i=0;i<hz;i++)m.tick(1/hz,3+i/hz,w,null,'foot',null,false);
    groundPose(h[0],0,m);assert.ok(h[0].position.y<-.42);
  }
});
test('v923 ledge climb frees both hands, then returns to the active gun',()=>{
  const a=arena(),m=createMotion();
  a.equip('navy',musketGeo('navy'),false,false);
  a.w.ride={mantle:true};a.w.mantle=.5;
  m.tick(.016,1,a.w,null,'foot',null,false);
  assert.equal(m.kind,'mantle');
  a.hands.update(a.camera,a.battle,a.w,'foot',1,null,m);
  assert.equal(a.w.eyeRay.barrel,null);
  for(const side of ['Left','Right']){
    assert.ok(a.scene.getObjectByName(side+' glove').getObjectByName('open').visible);
  }
  a.w.ride=null;
  m.tick(.016,2,a.w,null,'foot',null,false);
  a.hands.update(a.camera,a.battle,a.w,'foot',2,null,m);
  assert.ok(a.w.eyeRay.barrel);
});
test('original forearm colour is sampled once, ignores ink and yields to explicit tints',()=>{
  const a=arena(),m=createMotion(),h=a.scene.getObjectByName('Left glove');
  const saved=globalThis.document;
  const g=new T.BufferGeometry();
  const coords=[.28,.76,0,.29,.76,0,.30,.76,0,.305,.76,0,.31,.76,0];
  g.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  g.setAttribute('_tint',new T.Float32BufferAttribute([0,0,0,0,1],1));
  g.setAttribute('uv',new T.Float32BufferAttribute([.1,.4,.2,.5,.4,.5,.5,.5,.7,.5],2));
  const image={width:512,height:512},mesh={geometry:g,material:{map:{image,flipY:false}}};
  const u={v7On:{value:new T.Vector3()},v7Skin:{value:new T.Color(0x8f3d28)}};
  const look={gear:{outfit:'shirtless'},v4:{v7:true,_v7Tint:u,atlasMeshes:[mesh]}};
  let samples=0;
  const pixel={drawImage(){samples++},getImageData(){return {data:[0,0,0,255,146,91,51,255,146,91,51,255,205,156,120,255]}}};
  const check=hex=>{
    a.hands.update(a.camera,null,a.w,'foot',2,null,m,look);
    const c=new T.Color().fromBufferAttribute(h.getObjectByName('sleeve').geometry.attributes.color,0);
    assert.equal(c.multiplyScalar(1/.98).getHex(),hex);
  };
  try{
    globalThis.document={createElement:()=>({getContext:()=>pixel})};
    check(0x925b33);
    u.v7On.value.x=1;check(0x8f3d28);
    u.v7Skin.value.set(0xf2c9a0);check(0xf2c9a0);
    u.v7On.value.x=0;check(0x925b33);
    assert.equal(samples,4);
  }finally{if(saved===undefined)delete globalThis.document;else globalThis.document=saved;}
});
import {wheelFov} from '../js/viewStations.js';
function helmRig(){
  const a=arena(),m=createMotion(),mesh=new T.Group(),body=new T.Group(),lift=new T.Group();
  mesh.add(body);body.add(lift);lift.name='pvpLift';lift.position.set(0,1.7,0);
  body.rotation.set(.15,.53,-.12);mesh.position.set(-7,4,-3);
  const wheel=new T.Vector3(.32,1.2825,-2.46),u={value:0},p={mesh,hp:100,yaw:.53};
  Object.assign(mesh.userData,{body,anchors:[{role:'captain',wheel}],crew:{uSteer:u,uS:{value:1.35}}});
  const game={t:0},s=createStations({player:()=>p,scene:a.scene,game,dock:()=>null});
  const pose=(turn,appearance,vr)=>{
    u.value=turn;game.t+=1/90;
    s.update(m,a.camera.position,null,p,'helm',vr);
    a.hands.update(a.camera,null,null,'helm',game.t,vr,m,appearance);
  };
  return {a,m,wheel,body,lift,pose,s};
}
test('wheel distance comes from the physical pivot, with unchanged grip reach on narrow screens and free look',()=>{
  const {a,m,wheel,lift,pose}=helmRig();
  const eq=(x,y)=>assert.ok(Math.abs(x-y)<.00001);
  let ref;
  for(const aspect of [2.3,1.6,1,.72,.54,.45]){
    a.camera.aspect=aspect;a.camera.fov=wheelFov(78,aspect);
    a.camera.rotation.set(.21,.85+aspect,-.31);pose(0);
    const eye=lift.worldToLocal(a.camera.position.clone()).sub(wheel);
    eq(eye.z,-.575);eq(eye.y,.706);eq(eye.x,0);
    assert.ok(Math.tan(a.camera.fov*Math.PI/360)*aspect>.79);
    const h=a.scene.getObjectByName('Left glove').userData.style.joint;
    if(ref)eq(h.elbow.distanceTo(ref),0);
    ref=h.elbow.clone();
  }
  assert.equal(wheelFov(78,16/9),78);
  assert.equal(wheelFov(100,16/9),100);
  const vr={left:{tracked:false},right:{tracked:false}};
  pose(0,null,vr);
  eq(lift.worldToLocal(a.camera.position.clone()).z-wheel.z,-.555);
  const initial=m.reach[0].clone();
  a.camera.position.z+=.18;
  assert.deepEqual(m.reach[0],initial);
});
test('both elbows bend through a continuous sweep with fixed forearms and upper arms on pitched ships',()=>{
  const {a,m,body,pose}=helmRig();
  for(const size of [1,1.24]){
    body.scale.setScalar(size);
    const prev=[];
    for(let k=-200;k<=200;k++){
      pose(k/200);
      const span=m.reach[0].distanceTo(m.reach[1]);
      assert.ok(span>.19*size);
      for(const [i,side] of ['Left','Right'].entries()){
        const h=a.scene.getObjectByName(side+' glove'),j=h.userData.style.joint;
        assert.ok(Math.abs(j.wrist.distanceTo(j.elbow)-.278*size)<1e-6);
        assert.ok(Math.abs(j.shoulder.distanceTo(j.elbow)-.316*size)<1e-6);
        if(prev[i])assert.ok(prev[i].distanceTo(j.elbow)<.045*size);
        prev[i]=j.elbow.clone();
        assert.ok(j.uniforms.elbowTurn.value.elements.every(Number.isFinite));
        assert.equal(h.children[1].material,j.material);
      }
    }
  }
});
test('grip fingers relax on the lift and settle back on the rim without switching meshes',()=>{
  const {a,m,pose}=helmRig();
  const hand=a.scene.getObjectByName('Left glove').children[0];
  pose(0);
  const grip=hand.geometry;
  const relaxed=grip.morphAttributes.position[0],closed=grip.attributes.position;
  assert.equal(relaxed.count,closed.count);
  assert.notDeepEqual(relaxed.array,closed.array);
  let peak=0;
  for(let i=-90;i<=90;i++){
    pose(i/90);
    assert.equal(hand.geometry,grip);
    assert.equal(hand.morphTargetInfluences[0],m.rimLift[0]);
    peak=Math.max(peak,hand.morphTargetInfluences[0]);
  }
  assert.ok(peak>.99);
  pose(0);assert.ok(hand.morphTargetInfluences[0]<.0001);
});
