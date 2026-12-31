import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const src = readFileSync(new URL('../js/dock/index.js', import.meta.url), 'utf8');
const place = src.slice(src.indexOf('const movementIds ='), src.indexOf('const refreshActionLayout ='));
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
      getElementsByClassName:()=>[]
    }
  };
  return {env,controls,classes,trace,style,run:runInNewContext(place+'\nplaceActs',env)};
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

test('all actionable portrait interactions prefer the higher centered band; dedicated controls retain their prior placement',()=>{
  const {run,env,style,controls}=hud(140,50);
  env.innerWidth=390;env.innerHeight=844;
  controls['dk-joy']=rect(18,697,128,128);
  controls['dk-crouch']=rect(30,622,64,50);
  controls['dk-jump']=rect(296,746,74,74);
  controls['bt-stance']=rect(249,679,52,52);
  controls['btn-emote']=rect(322,679,48,48);
  env.acts.dataset={centerContext:'1'};
  run();
  assert.equal(style.left,'125px');
  assert.ok(Math.abs((844-parseFloat(style.bottom)-25)/844-.68)<1e-9);
  // A live HUD or control in the target region gets first priority.
  controls['btn-emote']=rect(125,540,140,60);
  run();
  assert.equal(style.left,'125px');
  assert.ok((844-parseFloat(style.bottom)-25)/844<.62);
  delete env.acts.dataset.centerContext;
  run();assert.notEqual(style.left,'125px','ordinary prompts retain their original thumb placement');
  const code=src.slice(src.indexOf('const centerContext='),src.indexOf('const sig = JSON.stringify([language()'));
  const fn=(a,b=null,mooredPair=false)=>runInNewContext(code+'\ncenterContext',{visible:[!!a,!!b],actions:[a,b],mooredPair});
  for(const label of ['WORK ON SHIP','TAKE HELM','BUY SKINS','TRADE','SELL TREASURE','LIVE ROULETTE','PIRATE BLACKJACK','DEAD MAN’S DICE','FITTINGS · BUY SUPPLIES','OPEN STORAGE','DIG']){
    assert.equal(fn({label,fn(){}}),true,label);
  }
  assert.equal(fn({label:'SET SAIL',fn(){}},{label:'EXIT HELM',fn(){}},true),false);
  assert.equal(fn({label:'EXIT HELM',fn(){}}),false);
  for(const tag of ['dockFish','portableFish','sharkPunch'])assert.equal(fn({tag,fn(){}}),false);
  assert.equal(fn({label:'NO ITEMS',disabled:true,fn(){}}),false);
  assert.equal(fn({label:'WAITING'}),false);

  assert.match(src,/q.kind==='shop'&&q.vendor==='shipwright'&&q.id==='shop_upgrades'\?'BUY SKINS'/,'Otto prompt only; identity and shop title unchanged');
});
