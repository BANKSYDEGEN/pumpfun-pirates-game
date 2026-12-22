import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {cleanWire, gearToWire, gearFromWire}=await import('../js/pirateGear.js');
const original=w=>gearToWire(gearFromWire(w));
test('repeated peer outfits normalize exactly like independent decode+encode, across old formats and bursts',()=>{
 let state=1;
 const random=()=>((state=Math.imul(state,1664525)+1013904223)>>>0);
 const wires=[undefined,null,0,{},[],new String('23122'),'','000','2312210365','2A','2.99','z'.repeat(90),'🐦','0123456789abcdefghijklmnopqrstuvwxyz'.slice(0,23)];
 for(let i=0;i<900;i++)wires.push(Array.from({length:random()%28},()=>((random()>>>8)%36).toString(36)).join(''));
 for(const raw of wires)assert.equal(cleanWire(raw),original(raw));
 for(const raw of wires.reverse())assert.equal(cleanWire(raw),original(raw));
 for(const peers of [1,8,14]) for(let tick=0;tick<60;tick++)for(let i=0;i<peers;i++){
   const raw=wires[(i+Math.floor(tick/17))%wires.length];
   assert.equal(cleanWire(raw),original(raw));
 }
});
test('cache retains at most 64 validated short strings; invalid input stays default',()=>{
 const source=readFileSync(new URL('../js/pirateGear.js',import.meta.url),'utf8');
 const code=source.slice(source.indexOf('const CLEAN_WIRE_MAX'),source.indexOf('// ---------- local save'));
 let calls=0;
 const run=new Function('gearToWire','gearFromWire','WIRE_LEN',code.replace('export function','function')+'\nreturn {cleanWire,cleanWires};');
 const {cleanWire,cleanWires}=run(x=>{calls++;return x;},x=>x,23);
 for(let i=0;i<14;i++){ const w=(100+i).toString(36);cleanWire(w); }
 for(let round=0;round<30;round++)for(let i=0;i<14;i++)cleanWire((100+i).toString(36));
 assert.equal(calls,14);
 for(let i=0;i<190;i++)cleanWire((1000+i).toString(36));
 assert.equal(cleanWires.size,64);
 for(const bad of ['!!!','ß','x'.repeat(400),0,null,undefined,{}])assert.equal(cleanWire(bad),'');
 assert.equal(cleanWires.size,64);
 assert.ok([...cleanWires.keys()].every(x=>typeof x==='string'&&x.length<=23&&/^[0-9a-z]*$/.test(x)));
});
