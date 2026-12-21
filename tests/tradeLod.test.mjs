import './helpers/threeRegister.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {TRADE_SITES} from '../js/island/tradeConfig.js';
import {buildTradeHall,beginTradeHall,disposeTradeHall} from '../js/island/tradeKit.js';
import {createTradeRow} from '../js/island/tradeRow.js';
import {t2w} from '../js/island/coast.js';
import {STREET_Y} from '../js/island/plazaTown.js';
const pos=(lx,lz,y=2)=>{const [x,z]=t2w(lx,lz);return new T.Vector3(x,STREET_Y+y,z);};
const entries=[
  [0,-49],[0,-39],[1,19.5],[1,26],[1,32.5],[3,47],[2,73.2]
];
for(const low of [true,false]){
 test('staged builder is byte-exact to authored room on '+(low?'Low':'High'),()=>{
   for(const site of TRADE_SITES){
     const immediate=buildTradeHall(site,low), task=beginTradeHall(site,low);
     // A tiny budget must yield at least once; finishing still uses the
     // same typed buffers (position, index, surface projection and lamp data).
     let room=task.step(.001);
     assert.equal(room,null);
     do {room=task.step(3.5);} while(!room);
     const a=immediate.children[0].geometry,b=room.children[0].geometry;
     assert.deepEqual(b.index.array,a.index.array);
     for(const [key,v] of Object.entries(a.attributes)){
       assert.deepEqual(b.attributes[key].array,v.array,key);
     }
     assert.deepEqual(room.userData.signs,immediate.userData.signs);
     disposeTradeHall(immediate);disposeTradeHall(room);
   }
 });
 test('all seven entrance approaches and repeated revisits preserve rooms with bounded cache, '+(low?'Low':'High'),()=>{
   const root=new T.Group(),row=createTradeRow(root,low,STREET_Y);
   let t=0, maxRoom=0,maxVisible=0,maxCrew=0;
   const retired=[];
   const update=(p)=>{row.update(p,t);t+=.075;
     const resident=row.halls.filter(h=>h.room||h.build).length;
     const visible=row.halls.filter(h=>h.room?.visible).length;
     const crew=row.halls.filter(h=>h.crew).length;
     maxRoom=Math.max(resident,maxRoom);maxVisible=Math.max(maxVisible,visible);maxCrew=Math.max(maxCrew,crew);
     assert.ok(resident<=(low?2:3), 'resident cap');assert.ok(visible<=(low?1:2), 'visible cap');assert.ok(crew<=(low?1:2), 'staff cap');
     for(const h of row.halls)assert.equal(h.shell.visible,!h.room?.visible,'shell remains until room visible');
   };
   for(const [index,lx] of [...entries,...entries.slice().reverse()]){
     const h=row.halls[index];
     // Approach at walking speed from 22m ahead of doorway to the counter.
     for(let z=-8;z>=-34;z-=.34)update(pos(lx,z));
     assert.ok(h.room?.visible,'outfit/ship/market door admits detail '+index);
     // Inside and around the counter stays full detail.
     update(pos(lx,-37));assert.ok(h.room?.visible);
     const g=h.room.children[0].geometry;
     if(!retired.some(x=>x.geometry===g)){const e={geometry:g,disposed:false};g.addEventListener('dispose',()=>e.disposed=true);retired.push(e);}
     for(let z=-37;z<=-8;z+=.34)update(pos(lx,z));
     // Revisit quickly before the grace expires: no rebuild if still warm.
     update(pos(lx,-34));assert.ok(h.room?.visible);
     assert.equal(h.room.children[0].geometry,g);
     // Sail away from row. Hidden rooms and gear/mixers must be released
     // even if the user never revisits a previous landmark.
     const far=pos(500,300);
     update(far);t+=11;update(far);
     assert.equal(row.halls.filter(h=>h.room||h.build||h.crew).length,0);
     assert.ok(row.halls.every(h=>h.shell.visible));
     assert.ok(retired.every(x=>x.disposed));
   }
   // A rare cold teleport directly into the shop completes synchronously
   // instead of presenting an empty shop shell.
   update(pos(-49,-42));assert.ok(row.halls[0].room?.visible);
   root.dispatchEvent({type:'removed'});
   assert.ok(row.halls.every(h=>!h.room&&!h.build&&!h.crew&&h.shell.visible));
   console.log({low,maxRoom,maxVisible,maxCrew,retired:retired.length});
 });
 test('distant facades retain the same surface and lighting with compact geometry '+(low?'Low':'High'),()=>{
   for(const site of TRADE_SITES){
     const far=buildTradeHall(site,low,true);
     assert.ok(far.userData.signs.length>=1,site.id);
     const near=buildTradeHall(site,low,false), f=far.children[0], n=near.children[0];
     assert.equal(f.material,n.material,'identical PBR textures/lighting');
     assert.ok(f.receiveShadow);
     assert.ok(f.geometry.attributes.aLamp.array.some(a=>a>0));
     assert.equal(f.geometry.attributes.aCourt.itemSize,3);
     assert.ok(far.userData.signs.every(sign=>near.userData.signs.includes(sign)),site.id);
     assert.ok(f.geometry.index.count/3<=(low?6200:12300));
     assert.ok(f.geometry.index.count<n.geometry.index.count*.65);
     // Far shell includes window glazing and wood, plaster and lamp material
     // categories, rather than the previous plain silhouette.
     for(const k of [4,8,11,15])assert.ok(f.geometry.attributes.lhKind.array.includes(k),site.id+' missing '+k);
     disposeTradeHall(near);disposeTradeHall(far);
   }
 });
}
