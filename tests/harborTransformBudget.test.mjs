import './helpers/threeRegister.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {freezeStatic, retainHarborTransforms} from '../js/opt.js';

function harbor(retain, blocks=12, width=20) {
  const scene=new T.Scene(), world=new T.Group(), frame=new T.Group(), foot=new T.Group();
  scene.add(world); world.add(frame); frame.add(foot);
  frame.position.set(132,4,-572);frame.rotation.y=.37;foot.name='foot';
  const houses=[];
  for(let b=0;b<blocks;b++){
    const g=new T.Group(); houses.push(g);
    g.position.set(b%12,1,3*b);g.rotation.y=.28*b;
    foot.add(g);
    for(let j=0;j<width;j++){
      const n=new T.Object3D();
      n.position.set(j*.7,j%3,-j); n.rotation.z=j*.15;
      g.add(n);
    }
  }
  const live=new T.Group(); live.name='ship';world.add(live);
  const npc=new T.Group();npc.name='pirate';foot.add(npc);
  const child=new T.Bone();npc.add(child);
  const lamp=new T.PointLight(0xffaa22);foot.add(lamp);
  const lod=new T.LOD();lod.addLevel(new T.Group(),0);lod.addLevel(new T.Group(),60);foot.add(lod);
  freezeStatic(foot);
  if(retain)retainHarborTransforms(scene,world,frame);
  scene.updateMatrixWorld();
  return {scene,world,frame,foot,houses,live,npc,child,lamp,lod};
}

test('fixed harbor frames preserve animated and edited world matrices through motion and stream changes',()=>{
  const a=harbor(false),b=harbor(true);
  for(let i=0;i<38;i++){
    for(const h of [a,b]){
      h.live.position.set(-3,i/9,8);h.live.rotation.x=Math.sin(i);
      h.npc.position.z=i; h.child.rotation.y=i/4;
      h.lamp.position.set(3,i,-8);
      if(i===2)h.frame.rotation.y-=.8;
      if(i===4)h.houses[1].add(h.houses[0].children[0]);
      if(i===5){h.houses[4].position.y++;h.houses[4].updateMatrix();}
      if(i===6)h.world.scale.set(2,1.3,.5);
      if(i===10)h.scene.position.x=130;
      if(i===11)h.foot.visible=false;
      if(i===15)h.foot.visible=true;
      if(i===16)h.scene.rotation.y=.2;
      if(i===20){const g=new T.Group();g.position.y=20;g.add(new T.Object3D());freezeStatic(g);h.houses[2].add(g);}
      if(i===26)h.frame.position.z=-560;
      if(i===32)h.houses[8].matrixWorldNeedsUpdate=true;
      h.scene.updateMatrixWorld(i===33);
    }
    const ref=[];a.scene.traverse(o=>ref.push(o.matrixWorld));
    let n=0;
    b.scene.traverse(o=>assert.ok(o.matrixWorld.equals(ref[n++]),'frame '+i+' node '+n));
    assert.equal(n,ref.length);
    assert.ok(b.lod.matrixAutoUpdate&&b.live.matrixAutoUpdate&&b.npc.matrixAutoUpdate);
  }
});

test('stationary island avoids repeated world multiplications while ships, lights and players update',t=>{
  const count=retain=>{
    const h=harbor(retain,64,64);
    let n=0;
    const original=T.Matrix4.prototype.multiplyMatrices;
    T.Matrix4.prototype.multiplyMatrices=function(a,b){n++;return original.call(this,a,b);};
    try {
      for(let i=0;i<60;i++){
        h.live.position.y=Math.sin(i);
        h.npc.position.x=i;
        h.scene.updateMatrixWorld();
      }
    } finally {T.Matrix4.prototype.multiplyMatrices=original;}
    return n;
  };
  const before=count(false),after=count(true);
  t.diagnostic(JSON.stringify({staticProps:4096,frames:60,before,after}));
  assert.ok(after>0 && after<before*.01);
});
