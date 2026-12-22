import '../helpers/threeRegister.mjs';
import * as T from 'three';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createAboardParrot} from '../../js/dock/aboardParrot.js';
import {CAPTAIN_PARROT_PERCH as ROOST} from '../../js/shipAccess.js';
import {isParrotStowed} from '../../js/parrotFlight.js';
const queue=()=>new Promise(r=>setImmediate(r));
const mkShip=()=>{
  const ship=new T.Group(),body=new T.Group(),frame=new T.Group(),helm=new T.Group();
  frame.name='pvpLift';shift(helm,frame);shift(frame,body);shift(body,ship);
  ship.userData={body,captainRoute:{plan:{closetX:-1.7,closetZ:-5.8,floor:1.2}}};
  return {ship,frame,helm};
};
function shift(child,parent){parent.add(child);}
test('only the equipped aboard parrot perches in the active captain cage; ashore resets both follower flags',async()=>{
  const {ship,frame,helm}=mkShip(),walk=new T.Group(),other=mkShip(),fx=[];
  const player=new T.Group();walk.add(player);
  const cage=createAboardParrot({load:async id=>{
    const b=new T.Group();b.userData.dispose=()=>{fx.push('dispose');b.removeFromParent();};fx.push(['load',id]);return b;
  },pose:(b,t)=>{b.userData.pose=t;},paint:(_,id)=>fx.push(['paint',id])});
  const t={ship,walker:walk,slot:'parrot_red',aboard:true,t:3,camera:null};
  cage.step(t);assert.ok(isParrotStowed(helm)&&isParrotStowed(player));assert.ok(!isParrotStowed(other.helm));
  await queue();const bird=frame.getObjectByName('captain-caged-parrot');
  assert.ok(bird?.visible);assert.equal(bird.position.z,-6.39);assert.ok(Math.abs((bird.position.y-bird.scale.y*.188)-(1.2+ROOST.y+ROOST.thickness/2))<.0021,'toes contact the actual shared perch top');
  cage.step({...t,slot:'parrot_blue'});assert.equal(bird.userData.pose,3);
  assert.equal(frame.children.filter(o=>o.name==='captain-caged-parrot').length,1);
  assert.deepEqual(fx,[['load','parrot_red'],['paint','parrot_red'],['paint','parrot_blue']]);
  cage.step({...t,aboard:false});assert.equal(frame.getObjectByName('captain-caged-parrot'),undefined);
  assert.ok(!isParrotStowed(helm)&&!isParrotStowed(player));assert.equal(fx.at(-1),'dispose');
});
test('late rig cannot follow ashore, appear aboard a replaced ship or turn a ground pet into a parrot',async()=>{
  const a=mkShip(),b=mkShip(),walker=new T.Group(),res=[];
  const cage=createAboardParrot({load:()=>new Promise(r=>res.push(r)),pose(){},paint(){}});
  const request={aboard:true,walker,slot:'parrot_red',t:1};
  cage.step({...request,ship:a.ship});
  cage.step({...request,ship:b.ship,slot:'cat'});
  assert.equal(res.length,1);assert.ok(!isParrotStowed(walker));
  cage.step({...request,ship:b.ship});
  const old=new T.Group();let disposed=false;old.userData.dispose=()=>{disposed=true;};
  res[0](old);await queue();assert.ok(disposed);assert.equal(a.frame.getObjectByName('captain-caged-parrot'),undefined);
  const latest=new T.Group();latest.userData.dispose=()=>latest.removeFromParent();res[1](latest);await queue();
  assert.equal(b.frame.getObjectByName('captain-caged-parrot'),latest);
  cage.clear();assert.equal(latest.parent,null);
});
