import test from 'node:test';import assert from 'node:assert/strict';import {register} from 'node:module';
import {fileURLToPath} from 'node:url';import {readFile} from 'node:fs/promises';
register('./helpers/threeLoader.mjs', import.meta.url);
const THREE=await import('three');
const native=await import('../js/crewAiPilly.js');
test('native model keeps its fitted prop directly in the weighted hand at each pose',async()=>{
  const doc=globalThis.document,fetcher=globalThis.fetch,old=globalThis.ProgressEvent;
  globalThis.document={baseURI:'https://offline.invalid/'};
  globalThis.fetch=async req=>{const u=new URL(req.url||String(req));assert.equal(u.origin,'https://offline.invalid');const b=await readFile(fileURLToPath(new URL('..'+u.pathname,import.meta.url)));return new Response(b,{status:200,headers:{'content-length':String(b.length)}});};
  globalThis.ProgressEvent ??= class extends Event {constructor(n,p){super(n);Object.assign(this,p);}};
  try{
    for(const low of [false,true]){
      const actor=await native.makePillyRaider({low,armed:true});
      assert.ok(actor.tris<=9000);assert.equal(actor.root.getObjectByName('arm_R').isBone,true);
      const {musket}=actor,hand=actor.root.getObjectByName('pilly-patrol-right-hand');
      const positions=[];
      for(const [mode,moving,phase] of [['carry',true,0],['aim',false,.9],['fire',false,.4],['reload',false,.5],['melee',false,0]]){
        for(let i=0;i<12;i++){actor.update({moving,chase:moving,swing:mode==='melee'?.24:0,dt:.035,t:i*.035});actor.setWeaponPose({mode,progress:phase,pitch:-.07});}
        actor.root.updateMatrixWorld(true);
        const grip=musket.localToWorld(new THREE.Vector3(0,-.014,.365)), point=hand.getWorldPosition(new THREE.Vector3());
        assert.ok(grip.distanceTo(point)<1e-6,mode);
        assert.ok(Math.abs(point.x)>.22&&point.x<0,'right hand, never center torso');
        assert.equal(musket.visible,mode!=='melee');assert.equal(actor.sword.visible,mode==='melee');
        let nearest=Infinity;
        actor.root.traverse(mesh=>{
          if(!mesh.isSkinnedMesh)return;
          const bone=mesh.skeleton.bones.findIndex(b=>b.name==='arm_R');
          const weights=mesh.geometry.attributes.skinWeight, joints=mesh.geometry.attributes.skinIndex;
          for(let i=0;i<weights.count;i++){
            const v=new THREE.Vector3();
            let sum=0;for(let k=0;k<4;k++)if(joints.getComponent(i,k)===bone)sum+=weights.getComponent(i,k);
            if(sum<.7)continue;
            mesh.getVertexPosition(i,v);v.applyMatrix4(mesh.matrixWorld);nearest=Math.min(nearest,point.distanceTo(v));
          }
        });
        assert.ok(nearest<.12,mode+': grip sits within the skinned right hand');
        positions.push({pos:point.clone(),rx:musket.rotation.x});
      }
      assert.ok(positions[0].pos.distanceTo(positions[1].pos)>.1,'arm is raised, not root-mounted');
      assert.ok(positions[1].rx-positions[2].rx>.1,'fire cosmetic recoil');
      assert.ok(positions[3].rx-positions[1].rx>.45,'reload pose is distinct');
      actor.dispose();
    }
    const untouched=await native.makePillyRaider({low:true});assert.ok(untouched.tris<3500);assert.equal(untouched.musket,undefined);untouched.dispose();
  }finally{globalThis.document=doc;globalThis.fetch=fetcher;globalThis.ProgressEvent=old;}
});
