import './helpers/threeRegister.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

// Exercise the actual battle post-mixer helpers with the authored V7
// skeleton AND animation channels, not an idealised T-pose arm.
const source=readFileSync(new URL('../js/onfoot/battle.js',import.meta.url),'utf8');
const helpers=source.slice(source.indexOf('  const _q ='),source.indexOf('  const ringGeo2'));
const v3=(x,y,z)=>new THREE.Vector3(x,y,z).normalize();
const P_MUSKET=new Function('v3',source.match(/^const P_MUSKET = .+;$/m)[0]+';return P_MUSKET;')(v3);
const V=()=>new THREE.Vector3();
const readGLB=path=>{
  const b=readFileSync(new URL('../'+path,import.meta.url)),n=b.readUInt32LE(12);
  return [JSON.parse(b.toString('utf8',20,20+n)),b.subarray(28+n)];
};
const weaponIds=['rusty','navy','blunder','dragoon','bone','blunder_gold'];
const grips=Object.fromEntries(weaponIds.map(id=>{
  const [g]=readGLB('assets/pirates/items/v5/weapon_musket_'+id+'_hi.glb');
  return [id,Object.fromEntries(g.nodes.filter(n=>n.name.startsWith('grip')).map(n=>[n.name,new THREE.Vector3(...n.translation)]))];
}));
const pose=new Function('THREE','location','P_MUSKET','v3','weaponEmpty',
  'const Z_PIT=1,Z_RANGE=2;'+helpers+';return pose;'
)(THREE,{search:''},P_MUSKET,v3,(_kind,id,n)=>grips[id][n]);
globalThis.ProgressEvent ||= class { constructor(type, props) { Object.assign(this, props); } };

async function nativeRig(female){
  const [g,b]=readGLB('assets/pirates/pirate_'+(female?'female':'male')+'_v7_hi.glb');
  // Node can decode all real animation channels and joints without loading
  // WebGL textures / Draco body meshes. Neither the hierarchy nor clips change.
  for(const n of g.nodes){delete n.mesh;delete n.skin}
  for(const k of ['extensionsUsed','extensionsRequired','meshes','skins','textures','images','materials','samplers'])delete g[k];
  g.extensionsUsed=['EXT_meshopt_compression'];
  g.buffers[0].uri='data:application/octet-stream;base64,'+b.toString('base64');
  const f=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(JSON.stringify(g),'');
  const fig=new THREE.Group(),root=new THREE.Group();root.scale.setScalar(1.25);fig.add(root);root.add(f.scene);
  const bones=Object.fromEntries(Object.entries({uR:'upperarmR',uL:'upperarmL',fR:'forearmR',fL:'forearmL',spine:'spine',head:'head',root:'root'})
    .map(([k,n])=>[k,f.scene.getObjectByName(n)]));
  const musket=new THREE.Group();musket.scale.setScalar(.7);root.add(musket);
  return {fig,root,bones,st:{zone:2,w:1,recoil:0},musket,v4:{v7:true,female},mixer:new THREE.AnimationMixer(f.scene),clips:f.animations};
}
const snapshot=R=>Object.values(R.bones).map(b=>[b,b.quaternion.clone(),b.position.clone()]);
const restore=sn=>{for(const [b,q,p] of sn){b.quaternion.copy(q);b.position.copy(p)}};
for (const female of [false,true]) test((female?'female':'male')+' V7 musket grips clear chest during native idle/walk/run plus recoil/reload', async()=>{
  const r=await nativeRig(female),bind=snapshot(r);let n=0;
  for(const id of weaponIds){
    r.musketId=id;
    for(const clip of ['idle','walk','run']){
      r.mixer.stopAllAction();restore(bind);
      const a=r.mixer.clipAction(r.clips.find(c=>c.name===clip));a.play();
      for(let sample=0;sample<10;sample++){
        r.mixer.setTime(sample*a.getClip().duration/10);
        const base=snapshot(r);
        for(const [recoil,settle] of [[0,0],[1,0],[0,.5],[0,1]]){
          restore(base);r.st.recoil=recoil;r.fig.updateMatrixWorld(true);
          r.musket.rotation.set(-.04-recoil*.22+.34*settle,.04+.12*settle,-.21*settle);
          pose(r);
          for(const side of ['R','L']){
            const B=r.bones,F=B['f'+side],sign=side==='R'?-1:1;
            const elbow=F.getWorldPosition(V()),hand=elbow.clone().addScaledVector(V().set(sign,0,0).applyQuaternion(F.getWorldQuaternion(new THREE.Quaternion())),.15);
            const target=grips[id]['grip_'+side.toLowerCase()].clone().applyMatrix4(r.musket.matrixWorld);
            assert.ok(hand.distanceTo(target)<.004,'hand missed actual weapon empty');
            const E=B.spine.worldToLocal(elbow),H=B.spine.worldToLocal(hand);
            // The rear elbow must stay OUTSIDE the upper torso; the trigger
            // palm must be beside the ribcage and forward of its centreline.
            if(side==='R'){
              assert.ok(E.x< B.uR.position.x-.01,'rear elbow folded inward past shoulder');
              assert.ok(H.x < B.uR.position.x*.65 && H.z > .05,'rear grip inside torso');
            } else {
              assert.ok(E.x>B.uL.position.x*.65 && H.z>.12,'supporting arm folded into torso');
            }
            n++;
          }
        }
        restore(base);
      }
    }
  }
  assert.equal(n,1440);
  // One-handed zipline still leaves the left arm and torso to the trolley grip.
  restore(bind);r.v4._zip={w:1,free:'R'};r.st.recoil=0;r.musket.rotation.set(-.04,.04,0);
  const left=[r.bones.uL,r.bones.fL,r.bones.spine].map(b=>[b,b.quaternion.clone()]);
  pose(r);
  for(const [b,q] of left)assert.ok(b.quaternion.equals(q));
});
