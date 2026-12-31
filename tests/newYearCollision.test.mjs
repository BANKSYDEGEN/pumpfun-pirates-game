import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
globalThis.location={hostname:'localhost',search:'?coast=1',href:'http://localhost/?coast=1'};
const T=await import('three'),FM=await import('../js/island/foot.js'),CO=await import('../js/island/coast.js');
const {createHolidayDisplay,newYearTowerBlocked}=await import('../js/island/holidayDisplay.js');

test('countdown plinth and clock casing stop a full player capsule at every compass angle',()=>{
  for(const yaw of [0,Math.PI/3,Math.PI*1.45]){
    const site={x:27,z:-38,y:3,yaw}, c=Math.cos(yaw),s=Math.sin(yaw);
    const local=(x,z)=>[site.x+x*c+z*s,site.z-x*s+z*c];
    const at=(x,z,y,...prior)=>newYearTowerBlocked(site,...local(x,z),site.y+y,...(prior.length?local(...prior):[]));
    for(let k=0;k<32;k++){
      const a=k*Math.PI/16, x=Math.cos(a),z=Math.sin(a);
      assert.equal(at(x*2.3,z*2.3,0),true);
      assert.equal(at(x*2.7,z*2.7,0),true);
      assert.equal(at(x*3.1,z*3.1,0),false);
      assert.equal(at(x*2.65,z*2.65,0,x*2.9,z*2.9),true);
      assert.equal(at(x*2.65,z*2.65,0,x*2.4,z*2.4),false);
    }
    assert.equal(at(0,0,0,0,0),true);
    assert.equal(at(.2,.2,0,0,0),false);
    assert.equal(at(2.1,0,2),true);
    assert.equal(at(2.0,2.0,2),true);
    assert.equal(at(2.3,0,2),false);
    assert.equal(at(2.65,0,4.6),true);
    assert.equal(at(2.3,0,7),false);
    assert.equal(at(.7,0,7),true);
    assert.equal(at(0,0,22),false);
  }
});

for(const low of [true,false])test('seasonal blocker follows real streamed plaza and cleans up, low='+low,()=>{
  const parent=new T.Group(),site={x:-628,z:-84,yaw:CO.t2wYaw(0),groundY:()=>3};
  const opt={parent,CO,FM,ground:FM.H,theme:'newyear',low,now:()=>0,
    foot:{H:FM.H,lighthouses:[]},layout:{harborToFoot:(x,z)=>[x,z],footToHarbor:(x,z)=>[x,z],decks:[]},plaza:site};
  const d=createHolidayDisplay(opt);
  assert.equal(d.blocked(site.x,site.z,3),false);
  d.update({x:site.x,y:5,z:site.z},0,4520,1000);
  const group=parent.getObjectByName('newyear_plaza');
  assert.ok(group?.visible);
  assert.equal(group.position.y,3);
  assert.equal(d.blocked(group.position.x,group.position.z,3),true);
  assert.equal(d.blocked(group.position.x+2.7,group.position.z,3),true);
  assert.equal(d.blocked(group.position.x+3.2,group.position.z,3),false);
  d.update({x:site.x+500,y:5,z:site.z},1,4520,1000);
  assert.equal(d.blocked(site.x,site.z,3),false);
  d.dispose();
  assert.equal(d.blocked(site.x,site.z,3),false);
  assert.equal(parent.children.length,0);
  const other=createHolidayDisplay({...opt,theme:'valentine'});
  other.update({x:site.x,y:5,z:site.z},1,4520,1000);
  assert.equal(other.blocked(site.x,site.z,3),false);
  other.dispose();
});
