import assert from 'node:assert/strict'
import test from 'node:test'
import {filmText,sceneFor,makeHarborFilms} from '../js/dock/harborFilms.js'
import {cuts} from '../js/dock/voyageCuts.js'

test('cut selection follows accepted transitions, never an arrival or unrelated reward',()=>{
 const a={at:0,acceptedAt:-1,shirtPickedUp:false}, accepted={...a,acceptedAt:0}
 assert.equal(sceneFor(a,accepted,'shirt','accept'),null)
 const given={...accepted,shirtPickedUp:true}
 assert.equal(sceneFor(accepted,given,'shirt','claim-starter'),'shirtB')
 assert.equal(sceneFor(given,{...given,at:1},'shirt','return-shift'),null)
 const run={at:6,acceptedAt:-1}
 assert.equal(sceneFor(run,run,'run','arrive'),null)
 assert.equal(sceneFor(run,{...run,acceptedAt:6},'run','accept'),'runA')
 assert.equal(sceneFor({...run,acceptedAt:6},{...run,at:7},'run','haul'),null)
 assert.equal(sceneFor({at:8,acceptedAt:8},{at:9},'gun','target'),null)
 assert.equal(sceneFor({at:1,acceptedAt:-1},{at:2},'wages','sale'),null)
 assert.ok(Object.keys(filmText).every(x=>cuts[x]))
 assert.ok(['shirtA','bladeB','gunB','shipA'].every(x=>!filmText[x]))
});

function platform(){
 const events=new Map(),items=[],timer=new Map()
 let i=0,time=0,ready=true,requests=0,reset=0
 function el(tag){
  const e={tag,style:{},children:[],attrs:{},append(...x){this.children.push(...x)},setAttribute(k,v){this.attrs[k]=v},getAttribute(k){return this[k]??this.attrs[k]??null},removeAttribute(k){delete this[k];delete this.attrs[k]},focus(){},remove(){},addEventListener(k,f){events.set(k,f)},removeEventListener(){},pause(){this.paused=true},load(){if(this.src)requests++},play(){this.paused=false;this.onplaying?.();return Promise.resolve()},duration:52,readyState:0,currentTime:0}
  items.push(e);return e
 }
 const doc={hidden:false,createElement:el,body:el('body'),addEventListener:(k,f)=>events.set(k,f),removeEventListener(){}}
 const ls=new Map([['p.films.v1',JSON.stringify({queue:['bossB'],seen:['bossB']})]]);
 const win={sessionStorage:{getItem:k=>ls.get(k),removeItem:k=>ls.delete(k)},localStorage:{getItem:k=>ls.get(k),setItem:(k,v)=>ls.set(k,v)},
  addEventListener:(k,f)=>events.set(k,f),removeEventListener(){},navigator:{},setTimeout:f=>(timer.set(++i,f),i),clearTimeout:n=>timer.delete(n),
  requestAnimationFrame:()=>++i,cancelAnimationFrame(){}}
 const messages=[],f=makeHarborFilms({ready:()=>ready,reset:()=>reset++,position:()=>({x:0,y:1,z:1}),notify:m=>messages.push(m),now:()=>time,doc,win})
 const stage=items.find(e=>e.tag==='div'),v=items.find(e=>e.tag==='video')
 return {f,stage,v,ls,messages,events,setReady:r=>ready=r,requests:()=>requests,resets:()=>reset,
  expire:()=>{const jobs=[...timer.values()];jobs.forEach(f=>f())}}
}
test('arrival/storage makes no media request; newest contextual review expires on mission change',()=>{
 const h=platform();h.f.account('p');h.f.tick(0)
 assert.equal(h.ls.has('p.films.v1'),false);assert.equal(h.requests(),0)
 h.f.offer('wagesB',2);h.f.tick(2);assert.equal(h.requests(),0)
 h.f.offer('brewB',3);assert.equal(h.f.title,'A seal in red wax')
 h.f.tick(4);assert.equal(h.f.pending,null);assert.ok(!h.f.watch());assert.equal(h.requests(),0)
});
test('safe explicit play seeks its range; error, timeout, combat and skip release the media and input',()=>{
 const h=platform();h.f.account('p');h.setReady(false)
 h.f.offer('runA',6,{immediate:true});assert.equal(h.requests(),0)
 h.f.tick(6);h.setReady(true);h.f.tick(6);assert.equal(h.requests(),0,'returning to safety never autoplays')
 assert.ok(h.f.watch());assert.equal(h.requests(),1);assert.equal(h.stage.hidden,true,'does not block gameplay during loading')
 h.v.readyState=2;h.v.onloadedmetadata();assert.ok(h.v.currentTime>9.9);assert.equal(h.stage.hidden,false)
 h.setReady(false);assert.equal(h.f.guard(),false);assert.equal(h.stage.hidden,true);assert.equal(h.v.src,undefined);assert.ok(h.resets()>=2)
 h.setReady(true);h.f.offer('huntA',9);h.f.watch();h.v.onerror();assert.match(h.messages.at(-1),/Scene unavailable/);assert.equal(h.stage.hidden,true);assert.equal(h.v.src,undefined)
 h.f.watch();h.expire();assert.equal(h.v.src,undefined);assert.equal(h.stage.hidden,true)
 h.f.watch();h.v.onloadedmetadata();assert.equal(h.stage.hidden,false)
 h.events.get('keydown')({code:'Escape',stopImmediatePropagation(){},preventDefault(){}});assert.equal(h.stage.hidden,true);assert.equal(h.f.pending,null)
});
