import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const src = readFileSync(new URL('../js/dock/index.js', import.meta.url), 'utf8');
const place = src.slice(src.indexOf('function placeActs()'), src.indexOf("if (touch) { addEventListener('resize', () => requestAnimationFrame(placeActs))"));
const rect = (left, top, width, height) => ({left, top, width, height, right:left+width, bottom:top+height});

function hud(width=96, height=44) {
  const trace = [], classes = new Set(['pfp-onfoot']);
  const style = new Proxy({display:'flex'}, {set(s,k,v){trace.push('write');s[k]=v;return true;}});
  const controls = {'dk-joy':rect(10,212,125,125), 'dk-jump':rect(146,260,60,60)};
  const env = {
    innerWidth:667, innerHeight:375, touch:true, padActive:()=>false,
    acts:{style, getBoundingClientRect(){trace.push('row');return {width, height};}},
    getComputedStyle(){trace.push('style');return {getPropertyValue:k=>k==='--safe-b'?'8px':'12px'};},
    document:{
      documentElement:{classList:{contains:c=>classes.has(c)}},
      getElementById:id=>controls[id]&&{getBoundingClientRect(){trace.push(id);return controls[id];}},
      querySelectorAll:()=>[]
    }
  };
  return {env,controls,classes,trace,style,run:runInNewContext('('+place+')',env)};
}

test('Take Helm touch row measures once before any writes and never rewrites identical offsets',()=>{
  const {run,trace,style,controls}=hud();
  controls['bt-stance']=rect(222,269,42,42);
  run();
  assert.equal(style.left,'274px');
  assert.equal(style.bottom,'32px');
  assert.equal(trace.filter(v=>v==='row').length,1);
  assert.equal(trace.filter(v=>v==='bt-stance').length,1);
  assert.ok(trace.slice(trace.indexOf('write')).every(v=>v==='write'));
  trace.length=0;
  run();
  assert.ok(!trace.includes('write'));
});

test('wrapped prompt clears the stick and moves above lower controls in a single measurement',()=>{
  const {controls,trace,style,run}=hud(400,94);
  controls['bt-atk']=rect(575,241,65,112);
  run();
  assert.equal(style.right,'34px');
  assert.equal(style.bottom,'173px');
  assert.equal(trace.filter(v=>v==='row').length,1);
  assert.ok(trace.slice(trace.indexOf('write')).every(v=>v==='write'));
  delete controls['bt-atk'];
  run();
  assert.equal(style.right,'34px');
  assert.equal(style.bottom,'22px');
});

test('helm and controller positions revert to CSS without measuring or disturbing desktop placement',()=>{
  const {run,env,classes,trace,style}=hud();
  run();
  classes.clear();
  trace.length=0;
  run();
  assert.ok(trace.every(v=>v==='write'));
  for (const k of ['left','right','bottom','transform']) assert.equal(style[k],'');
  trace.length=0;
  run();
  classes.add('pfp-canoe');
  env.padActive=()=>true;
  run();
  env.padActive=()=>false;
  env.touch=false;
  run();
  assert.equal(trace.length,0);
});
