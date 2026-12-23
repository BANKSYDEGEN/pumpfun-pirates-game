import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const src = readFileSync(new URL('../js/dock/index.js',import.meta.url),'utf8');
const code = src.slice(src.indexOf('const movementIds ='),src.indexOf('const press = (s) =>'));
const rect = (left,width) => ({left,right:left+width,width,height:50,top:265,bottom:315});
function bench({touch=true,resize=true}={}) {
  const frames=[], reads=[], controls={}, style={display:'flex'};
  const classes = new Set(['pfp-onfoot','pfp-ondeck']);
  const acts={style,getBoundingClientRect(){reads.push('row');return {width:98,height:44};}};
  const control=(id,left,width)=>controls[id]={id,getBoundingClientRect(){reads.push(id);return rect(left,width);}};
  control('dk-joy',10,100);
  const events={},observers={};
  class Observer {
    constructor(fn){this.targets=new Set();this.fn=fn;this.starts=0;}
    observe(el){this.targets.add(el);this.starts++;}
    unobserve(el){this.targets.delete(el);}
    disconnect(){this.targets.clear();}
  }
  const env={
    touch,acts,padActive:()=>false,innerWidth:667,innerHeight:375,
    getComputedStyle:()=>({getPropertyValue:()=>0}),
    ResizeObserver:resize?class extends Observer {constructor(fn){super(fn);observers.size=this;}}:undefined,
    MutationObserver:class extends Observer {constructor(fn){super(fn);observers.changes=this;}},
    document:{documentElement:{classList:{contains:k=>classes.has(k)}},body:{},
      getElementById:id=>controls[id],getElementsByClassName:()=>[]},
    addEventListener:(name,fn)=>{events[name]=fn;},requestAnimationFrame:fn=>frames.push(fn)
  };
  const refresh=runInNewContext(code+'\nrefreshActionLayout',env);
  return {refresh,style,reads,frames,control,events,observers,env};
}

test('touch deck actions read geometry only after layout, coalescing invalidations and remaining idle between changes',()=>{
  const {refresh,reads,style,events,observers:{size}}=bench();
  for(let i=0;i<30;i++)refresh();
  assert.deepEqual(reads,[]);
  assert.equal(size.targets.size,2); // action row + joystick
  size.fn();
  assert.deepEqual(reads,['row','dk-joy']);
  assert.equal(style.left,'120px');
  const before=size.starts;
  events.resize();events.resize();refresh();
  assert.equal(size.starts,before+1);
  assert.equal(reads.length,2);
  size.fn();
  assert.equal(reads.length,4);
});

test('chat can join late, move the action and leave again without reacting to unrelated HUD traffic',()=>{
  const {refresh,control,style,observers:{size,changes}}=bench();
  refresh();size.fn();
  const before=size.starts;
  const append=node=>changes.fn([{type:'childList',addedNodes:[node],removedNodes:[]}]);
  append({id:'weather-tip'});
  changes.fn([{type:'attributes',attributeName:'class',oldValue:'on',target:{getAttribute:()=> 'on'}}]);
  assert.equal(size.starts,before);
  const chat=control('btn-emote',135,60);
  append(chat);
  assert.ok(size.targets.has(chat));
  size.fn();
  assert.equal(style.left,'205px');
  const beforeMove=size.starts;
  changes.fn([{type:'attributes',attributeName:'class',oldValue:'off',target:{getAttribute:()=> 'on'}}]);
  assert.equal(size.starts,beforeMove+1);
  chat.getBoundingClientRect=()=>rect(0,0);
  size.fn();
  assert.equal(style.left,'120px');
});

test('returning to the helm or using the pad detaches controls and prevents a queued resize from restoring offsets',()=>{
  const {refresh,style,env,events,reads,observers:{size,changes}}=bench();
  refresh();size.fn();events.resize();
  style.display='none';refresh();size.fn();
  assert.equal(size.targets.size+changes.targets.size,0);
  env.padActive=()=>true;
  style.display='flex';refresh();events.resize();size.fn();
  assert.equal(style.left,'');
  assert.equal(reads.length,2);
});

test('older browsers queue one frame, ignore hidden prompts and retain live resize handling',()=>{
  const {refresh,style,reads,frames,events}=bench({resize:false});
  refresh();refresh();events.resize();
  assert.equal(frames.length,1);
  style.display='none';refresh();frames.shift()();
  assert.equal(reads.length,0);
  style.display='flex';refresh();events.resize();
  assert.equal(frames.length,1);
  frames.shift()();
  assert.equal(style.left,'120px');
});

test('desktop allocates neither observers nor callbacks',()=>{
  const {refresh,events,observers}=bench({touch:false});
  assert.equal(refresh,null);
  assert.deepEqual(events,{});
  assert.deepEqual(observers,{});
});
