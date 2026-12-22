import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dockBoardLanding} from '../js/shipAccess.js';

const ladders=[-1,1].map(side=>({side,L:{x:side*2.2,y:2.525,z:0},R:{x:side*3.1,y:2.6,z:0}}));
function fixture(sample){
 return {frame:{yaw:Math.PI/2},surface:{global:(x,y,z)=>[z+20,y+1,5-x],deck:{layers:sample}},bridge:{ladders}};
}
const plain=(x,z)=>Math.abs(x)<2.32&&Math.abs(z)<.3?[{stage:'deck',y:2.5}]:[];
test('uses nearest rope in world coordinates, a real main deck footprint and inward heading',()=>{
 assert.deepEqual(dockBoardLanding(fixture(plain),{x:20,z:1})?.position,[20,3.5,3]);
 assert.deepEqual(dockBoardLanding(fixture(plain),{x:20,z:9})?.position,[20,3.5,7]);
 assert.equal(dockBoardLanding(fixture(plain),{x:20,z:1})?.yaw,0);
});
test('tries next real slot when a rope is obstructed; never falls back to a hold or helm',()=>{
 const source={x:20,z:1};
 assert.equal(dockBoardLanding(fixture((x,z)=>x>0?[]:plain(x,z)),source)?.position[2],7);
 assert.equal(dockBoardLanding(fixture(()=>[{stage:'hold',y:2.5},{stage:'deck',y:5.5}]),source),null);
 assert.equal(dockBoardLanding({...fixture(plain),bridge:null},source),null);
});
test('explicit dry BOARD SHIP switches to deck only after revalidating owner berth and real landing',()=>{
 const js=readFileSync(new URL('../js/dock/index.js',import.meta.url),'utf8');
 assert.match(js,/if\(wet\)boardLocal\(true\);else boardFromDock\(s,b\)/);
 assert.match(js,/s\?\.mesh===dockBoard\.mesh&&dockBoardAllowed\(s,dockBoard\.berth\)/);
 assert.match(js,/dockBoard&&!landing\)return false/);
 assert.match(js,/goAboard: boardLocal/);
});
