import './helpers/threeRegister.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {ctfBases,ctfPrompt,ctfHudVisible} from '../js/dock/rookCTF.js';
const bases=ctfBases({footToHarbor:(x,z)=>[x,z]});
const colors=['red','blue','yellow'];
const p=(k,home=true)=>({...bases[k][home?'home':'entry'],ground:true,alive:true,air:false});
for(const a of colors)for(const b of colors.filter(c=>c>a))test(a+' vs '+b+' excludes third Rook',()=>{
 const spare=colors.find(c=>c!==a&&c!==b),counts={red:0,blue:0,yellow:0};counts[a]=counts[b]=1;
 const flags={[a]:{state:'home'},[b]:{state:'home'}};
 const state={phase:'live',counts,readyCounts:counts,flags,side:null};
 assert.ok(ctfPrompt(state,p(spare),bases,'new').disabled);
 assert.equal(ctfPrompt(state,p(a),bases,'new').team,a);
 assert.equal(ctfPrompt(state,p(b),bases,'new').team,b);
 for(const own of [a,b]){
  const enemy=own===a?b:a,s={...state,side:own,flags:{...flags}};
  assert.equal(ctfPrompt(s,p(spare),bases,'me'),null);
  assert.equal(ctfPrompt(s,p(enemy),bases,'me').team,enemy);
  assert.equal(ctfPrompt(s,p(own),bases,'me'),null);
  s.flags[enemy]={state:'held',holder:'me'};
  assert.equal(ctfPrompt(s,p(own),bases,'me').op,'capture');
 }
 counts[a]=counts[b]=4;
 assert.equal(ctfPrompt(state,p(a),bases,'new').label,'MATCH FULL');
 assert.ok(ctfPrompt(state,p(spare),bases,'new').disabled);
 assert.equal(ctfHudVisible(true,state,p(spare),bases),true);
});
test('any Rook can be first choice; second must choose a different color',()=>{
 for(const first of colors){
  const counts={red:0,blue:0,yellow:0};
  assert.equal(ctfPrompt({phase:'queue',counts},p(first),bases,'new').team,first);
  counts[first]=1;const s={phase:'queue',counts};
  assert.ok(ctfPrompt(s,p(first),bases,'new').disabled);
  for(const c of colors.filter(c=>c!==first))assert.equal(ctfPrompt(s,p(c),bases,'new').team,c);
 }
});
