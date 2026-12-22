import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {setTimeout as sleep} from 'node:timers/promises';
import {casinoFootInside,setCasinoFootProbe,lazyCasinoTables,ensureCasinoTables} from '../js/island/casinoLazy.js';
import {v7Dealers} from '../js/island/casino.js';
import {t2w} from '../js/island/coast.js';
import {CASINO_HALL as H,CASINO_Y as Y} from '../js/island/casinoData.js';
const inside=[...t2w(H.arch.lx+2,H.lz),Y], outside=[...t2w(H.arch.lx-40,H.lz),Y];
for(const low of [true,false])test('exterior casino render does not wake animated tables or dealers: '+(low?'Low':'High'),async t=>{
 let feet=null;setCasinoFootProbe(()=>feet);t.after(()=>setCasinoFootProbe(null));
 const hall=new T.Group(),state=lazyCasinoTables({low},hall),hook=hall.getObjectByName('casino_lazy_hook');
 const camera=new T.PerspectiveCamera();camera.position.set(inside[0],Y+2,inside[1]);camera.updateMatrixWorld();
 let made=0,shown=null,playing=false;
 const mods={W:{liveWheelJobs:()=>[()=>made++],liveTables:()=>playing?[{view:true}]:[],setLiveTablesVisible:v=>shown=v},T:{tables3dJobs:()=>[],tables3d:()=>[],setTables3dVisible(){}}};
 state.mods=mods;state.modsP=Promise.resolve(mods);
 const callbacks=[],prev=globalThis.requestAnimationFrame;globalThis.requestAnimationFrame=fn=>callbacks.push(fn);t.after(()=>globalThis.requestAnimationFrame=prev);
 const visit=async()=>{await sleep(265);hook.onBeforeRender(null,null,camera);await Promise.resolve()};
 v7Dealers(hall,[[0,0,0,0,0]],low);
 const dealers=hall.getObjectByName('casino_dealers_lod');
 // Camera is above the table, but there is no active player ashore.
 dealers.position.copy(camera.position);hall.updateMatrixWorld(true);dealers.update(camera);
 assert.equal(dealers.levels[0].object.visible,false);
 for(const f of [null,outside,[inside[0],inside[1],Y+H.ceil]]){feet=f;await visit();assert.equal(state.inside,false);assert.equal(made,0);assert.equal(callbacks.length,0);}
 feet=inside;await visit();assert.equal(state.inside,true);assert.equal(await ensureCasinoTables(),true);assert.equal(made,1);
 // Active table view must stay visible on camera/player transitions.
 playing=true;feet=outside;await visit();assert.equal(state.inside,true);assert.equal(state.paused,false);
 playing=false;await visit();assert.equal(state.inside,false);assert.equal(state.paused,true);assert.equal(shown,false);
 feet=inside;await visit();assert.equal(state.inside,true);assert.equal(state.paused,false);assert.equal(shown,true);assert.equal(made,1);
});

test('Doubloon furnishings remain cold until the visual approach and build incrementally', async t=>{
 const {buildDoubloon}=await import('../js/island/casinoArt.js');
 let nearPlayer=false;
 const root=buildDoubloon(true,()=>nearPlayer), gate=root.children.find(o=>o.isLOD);
 const near=gate.levels[0].object;
 const camera=new T.PerspectiveCamera();camera.position.set(0,2,0);camera.updateMatrixWorld();
 const queue=[], prev=globalThis.requestAnimationFrame;
 globalThis.requestAnimationFrame=fn=>queue.push(fn);
 t.after(()=>{globalThis.requestAnimationFrame=prev;});
 gate.update(camera);
 assert.equal(near.visible,false);assert.equal(queue.length,0);
 nearPlayer=true;gate.update(camera);gate.update(camera);
 assert.equal(near.visible,true);assert.equal(queue.length,1);assert.equal(near.children.length,0);
 queue.shift()();await sleep(20);
 assert.ok(near.getObjectByName('Doubloon furnishings'));assert.equal(queue.length,1);
 nearPlayer=false;gate.update(camera);
 const count=near.children.length; queue.shift()();await sleep(20);
 assert.equal(near.children.length,count);assert.equal(near.visible,false);assert.equal(queue.length,0);
});
