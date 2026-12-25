import test from 'node:test';
import assert from 'node:assert/strict';
import { createCombatFeedback, rifleFeedback, meleeFeedback, isConfirmedFeedback } from '../js/onfoot/combatFeedback.js';
test('local target, PvE, and host-AI outcomes can confirm; peer or protected ship contacts cannot', () => {
  const cases = [
    [{kind:'target',off:.1}, {}, 'bullseye', true],
    [{kind:'target',off:.4}, {}, 'target', true],
    [{kind:'pve'}, {}, 'hit', true],
    [{kind:'pirate'}, {}, 'contact', false],
    [{kind:'ship'}, {damage:12,localShip:false}, 'contact', false],
    [{kind:'captain'}, {damage:12,localShip:true}, 'captain', true],
    [{kind:'ship'}, {damage:0,localShip:true}, null, false],
    [{kind:'cover'}, {}, 'cover', false],
    [{kind:'cover',backstop:true}, {}, 'backstop', false],
    [null, {practiceOnly:true}, 'miss', false],
    [null, {}, null, false],
    [{kind:'future-network-state'}, {practiceOnly:true}, null, false],
  ];
  for(const [hit,opt,key,confirmed] of cases){
    assert.equal(rifleFeedback(hit,opt),key);
    assert.equal(isConfirmedFeedback(key),confirmed);
  }
  assert.equal(meleeFeedback({localHit:true,peerContact:true}),'hit');
  assert.equal(meleeFeedback({peerContact:true}),'contact');
  assert.equal(meleeFeedback({}),null);
});

test('one compact status node clears on unresolved feedback, expires and reuses its element', () => {
  const node = () => ({children:[],attrs:{},dataset:{},
    append(...nodes){this.children.push(...nodes)}, setAttribute(k,v){this.attrs[k]=v}});
  const body=node(), timers=new Map(); let id=0;
  const feedback=createCombatFeedback({createElement:node,body},{
    schedule:(fn,ms)=>{timers.set(++id,{fn,ms});return id},cancel:k=>timers.delete(k)});
  feedback.show(null);assert.equal(body.children.length,0);
  feedback.show('cover');assert.equal(body.children.length,0);assert.equal(timers.size,0);
  feedback.show('backstop');const [view]=body.children; const [icon,text]=view.children;
  assert.equal(icon.attrs['aria-hidden'],'true'); assert.equal(text.attrs.role,'status');
  assert.equal(text.textContent,'BACKSTOP'); assert.equal(view.dataset.cue,'cover');assert.equal(view.hidden,false);
  feedback.show('cover');assert.equal(view.hidden,true);assert.equal(text.textContent,'');assert.equal(timers.size,0);
  feedback.show('contact');assert.equal(body.children.length,1); assert.equal(timers.size,1);
  assert.equal(text.textContent,'LOCAL CONTACT');assert.equal(timers.get(id).ms,650);
  timers.get(id).fn();assert.equal(view.hidden,true);assert.equal(text.textContent,'');
  feedback.show('hit');feedback.show(null);assert.equal(timers.size,0);assert.equal(view.hidden,true);
});
