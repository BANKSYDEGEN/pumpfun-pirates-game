import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
import { binds, setBind, resetBinds } from '../js/keybinds.js';
import { createCrouchInput } from '../js/onfoot/crouchInput.js';
import { El } from './helpers/fakeDom.mjs';

const THREE = await import('three');
const { createWalker } = await import('../js/onfoot/walker.js');

function setup() {
  const button = new El('button');
  const old = globalThis.addEventListener;
  let walker;
  try {
    globalThis.addEventListener = () => {};
    walker = createWalker({
      pirate: {object: new THREE.Group(), update() {}}, camera: new THREE.PerspectiveCamera(),
      world: {ground: () => 0, water: () => null, blocked: () => false}, canvas: new El('canvas'),
    });
  } finally {
    if (old) globalThis.addEventListener = old;
    else delete globalThis.addEventListener;
  }
  walker.enter(0,0,0);
  const ctx = {active: true, modal: false};
  const input = createCrouchInput({walker, button, available: () => ctx.active, blocked: () => ctx.modal});
  return { walker, w: walker.w, button, input, ctx };
}

test('Ctrl toggles only on the first press and respects live input remapping', () => {
  const { w, input } = setup();
  const key = { code: 'ControlLeft' };
  assert.equal(binds('crouch')[0], key.code);
  assert.ok(input.keyDown(key));
  input.keyDown({...key, repeat:true});
  assert.equal(w.crouch, true);
  try {
    assert.ok(setBind('crouch', 0, 'KeyJ'));
    assert.equal(input.keyDown(key), false);
    assert.ok(input.keyDown({code:'KeyJ'}));
    assert.equal(w.crouch, false);
  } finally { resetBinds(); }
});

test('second thumb can slide while the stick is held, with one toggle per tap', () => {
  const { w, button, walker, input } = setup();
  input.refresh();
  assert.equal(button.textContent, 'CROUCH');
  Object.assign(w.joy, {x:0, y:-1, on:true});
  for(let i=0;i<30;++i) walker.update(1/60);
  input.refresh();
  assert.equal(button.textContent, 'SLIDE');
  button.dispatch('pointerdown', {button:0, isPrimary:false, pointerType:'touch'});
  button.dispatch('click', {detail:1, pointerType:'touch'});
  input.refresh();
  assert.equal(w.slide, true);
  assert.equal(button.textContent, 'STAND');
  button.dispatch('click', {detail:0});
  assert.equal(w.slide, false);
  assert.equal(w.crouch, false);
});

test('typing, menus, inactive controls, KO, water and special moves block the action', () => {
  const { w, input, ctx, button } = setup();
  for(const target of [{tagName:'TEXTAREA'},{tagName:'INPUT'},{tagName:'SELECT'},{isContentEditable:true}])
    assert.equal(input.keyDown({code:'ControlLeft',target}), false);
  ctx.modal = true;
  assert.equal(input.press(), false);
  button.dispatch('pointerdown', {button:0});
  assert.equal(w.crouch, false);
  ctx.modal = false;
  ctx.active = false;
  assert.equal(input.press(), false);
  ctx.active = true;
  for(const [o,k] of [[w,'down'],[w,'ride'],[w,'rest'],[w,'freeSwimming'],[w.body,'air'],[w.body,'swim'],[w.body,'wade'],[w.body,'climb']]){
    o[k] = true;
    input.refresh();
    assert.ok(button.hidden);
    assert.equal(input.press(), false);
    o[k] = false;
  }
  input.refresh();
  assert.equal(button.hidden, false);
  assert.equal(w.crouch, false);
});

test('new shore context hides ordinary airborne crouch; no unverified ROLL prompt or action',()=>{
  const {w,walker,button,input}=setup();
  walker.world.shoreMotionAllowed=()=>true;
  input.refresh();assert.equal(button.textContent,'CROUCH');
  walker.jump();for(let i=0;i<29;i++){walker.update(1/60);input.refresh();assert.notEqual(button.textContent,'ROLL');}
  assert.equal(w.body.air,true);assert.equal(button.hidden,true);assert.equal(input.press(),false);
  for(let i=0;i<50;i++){walker.update(1/60);input.refresh();assert.notEqual(button.textContent,'ROLL');}
  assert.equal(w.body.air,false);assert.equal(button.hidden,false);assert.equal(button.textContent,'CROUCH');assert.ok(!w.roll);
  let pressed=0;w.ride={grip:()=>pressed++};input.refresh();assert.equal(button.textContent,'HANG');assert.equal(input.press(),true);assert.equal(pressed,1);
  w.hanging=true;input.refresh();assert.equal(button.textContent,'DROP');
});
