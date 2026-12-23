import test from 'node:test';
import assert from 'node:assert/strict';
import {dryDockContext,dryDockSupport,dryDockFollowerStart} from '../js/onfoot/dockFollowerFooting.js';
const deck=(x,z)=> Math.abs(x)<1.6&&z>=0&&z<8?2.907:null;
const world={deckAt:deck,blocked:(x,z)=>Math.abs(x)>.9&&z>.3&&z<.8,groundAtHeight:(x,z)=>deck(x,z)??(z>=8?2.9:-3),waterAtHeight:(x,z)=>deck(x,z)===null&&z<8?0:null};
const captain={x:0,z:.2,y:2.907,yaw:0,swim:false,air:false};
test('dry dock entry selects supported distinct slots instead of open water behind the captain',()=>{
 assert.ok(dryDockContext(world,captain));
 assert.equal(dryDockSupport(world,0,-1,2.907),false);
 const a=dryDockFollowerStart(world,captain,1.2,0),b=dryDockFollowerStart(world,captain,2.1,1);
 assert.ok(dryDockSupport(world,...a,captain.y));assert.ok(dryDockSupport(world,...b,captain.y));assert.notDeepEqual(a,b);
 assert.deepEqual(dryDockFollowerStart(world,{...captain,z:4},1.2,0),[0,2.8]);
});
test('captain actually swimming, airborne or on different floor never applies dry-dock constraint',()=>{
 for(const w of [{...captain,swim:true},{...captain,body:{swim:true}},{...captain,air:true},{...captain,y:0},{...captain,z:9}])assert.equal(dryDockContext(world,w),false);
 assert.ok(dryDockSupport(world,0,9,2.907),'dry connected promenade allowed');
 const allBlocked={...world,blocked:()=>true};assert.deepEqual(dryDockFollowerStart(allBlocked,captain,1.2,1),[0,.2]);
});
