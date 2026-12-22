import assert from 'node:assert/strict';
import test from 'node:test';
import {mountDeckSurface} from '../js/dock/deckWalk.js';
import {stepBody,newBody} from '../js/onfoot/physics.js';

test('a fast walk cannot turn existing aft timber into an unsupported grounded layer',()=>{
  for(const scaleY of [1,1.31]){
    const lower={x:1.55,width:1.8,fromZ:-2,toZ:-3.2,y:1,top:2.2,count:5,tread:.24,riser:.24};
    const upper={x:0,width:1.7,fromZ:-4.3,toZ:-5.5,y:2.2,top:3.4,count:5,tread:.24,riser:.24};
    const start={x:0,y:1,z:.4}, r={lower,upper,stand:start,helm:{x:0,z:-7},path:[start],door:{z:-2.3,width:1.2,closed:true},upperWidth:2.7,sternZ:-8,plinthAft:-7.5};
    const frame={x:13,y:.42,z:-32,yaw:.6,scale:1.16,scaleY,scaleZ:1.27};
    const actor={body:newBody()};
    const s=mountDeckSurface({captainRoute:r,walkInfo:{deckY:()=>1,half:()=>2.45,z1:8}},frame,()=>actor);
    for(const [x,z,f,dz] of [[1.55,-2.7,lower,-.24],[.04,-5.04,upper,-.22]]){
      const q=s.deck.layers(x,z).find(v=>v.stage==='stairs'||v.stage==='upperStairs');
      const [wx,real,wz]=s.global(x,q.y,z),[,nextReal]=s.global(x,q.y+f.riser,z+dz);
      Object.assign(actor,{x:wx,y:real-.62*scaleY,z:wz});
      Object.assign(actor.body,{last:real,y:actor.y,off:actor.y-real,air:false});
      assert.equal(s.ground(wx,wz),real);
      const [nx,,nz]=s.global(x,q.y,z+dz);
      assert.equal(s.blocked(nx,nz,wx,wz),true,'do not relax the extant movement gate while feet are low');
      for(let i=0;i<18;i++){
        stepBody(actor.body,s,wx,wz,1/60,0);
        assert.equal(actor.body.last,real);assert.equal(actor.body.air,false);
        actor.y=actor.body.y;
      }
      assert.equal(s.blocked(nx,nz,wx,wz),false,'normal step access resumes once the easing catches up');
      assert.ok(Math.abs(s.ground(nx,nz)-nextReal)<1e-9);
      const [ox,,oz]=s.global(9,q.y,z);
      assert.equal(s.blocked(ox,oz,wx,wz),true,'never invent support past the rail');
      actor.y=real-.62*scaleY;actor.body.air=true;assert.equal(s.ground(wx,wz),actor.y,'a normal airborne jump keeps its existing layer policy');
      actor.body.air=false;
    }
  }
});
