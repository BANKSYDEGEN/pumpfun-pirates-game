import assert from 'node:assert/strict';
import test from 'node:test';

test('ship spyglass consumes pad inputs and waits for neutral after closing, like castle scope',async()=>{
  const el=()=>({classList:{add(){},remove(){},toggle(){},contains(){return false}},dataset:{},appendChild(){},addEventListener(){}});
  let inventory=0;
  globalThis.window={};globalThis.location={search:""};globalThis.document={documentElement:el(),head:el(),body:el(),createElement:el,querySelector(){return null},querySelectorAll(){return []},getElementById(id){return id==='tm-btn'?{click(){inventory++}}:null}};
  globalThis.addEventListener=()=>{};
  const gamepad={axes:[0,0,0,0],buttons:Array.from({length:18},()=>({pressed:false,value:0})),id:'Xbox pad',mapping:'standard',connected:true,index:0};
  Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[gamepad]});
  const {BTN,initGamepad,registerPadDock}=await import('../js/gamepad.js');
  let activeScope='deck';const motion=[],poseInputs=[],actions=[],look=[];
  function scopeInput(name,q){poseInputs.push({name,...q});if(q.leave)activeScope=null;}
  registerPadDock({on:()=>true,onFoot:()=>true,landScope:()=>activeScope==='land',deckScope:()=>activeScope==='deck',landScopeInput:q=>scopeInput('land',q),deckScopeInput:q=>scopeInput('deck',q),
  prompts:()=>activeScope?[true,true,true]:[false,false,false],press(i){actions.push(i);if(i===0)activeScope=null;},move:(x,y,on)=>motion.push({x,y,on}),look:(...v)=>look.push(v)});
  const controller=initGamepad({game:()=>({state:'playing'})});
  function frame({keys=[],lx=0,ly=0,rx=0,ry=0}={}){gamepad.axes=[lx,ly,rx,ry];gamepad.buttons.forEach((b,i)=>{b.pressed=keys.includes(i);b.value=+b.pressed});controller.tick();}
  frame({rx:.71,ly:-.8});
  assert(!motion.some(v=>v.on));assert.equal(look.length,0);assert(poseInputs.at(-1).x>0);
  frame({keys:[BTN.X],ly:-.8});assert.equal(poseInputs.at(-1).zoom,-1);
  frame({ly:-.8});frame({keys:[BTN.Y],ly:-.8});assert.equal(poseInputs.at(-1).zoom,1);
  frame({keys:[BTN.B],ly:-.8});assert.equal(inventory,0);assert.equal(activeScope,null);assert.equal(poseInputs.at(-1).leave,true);
  frame({ly:-.8});assert(!motion.some(v=>v.on));
  frame();frame({ly:-.8});assert(motion.at(-1).on);
  activeScope='land';frame();frame({rx:.75});assert.equal(poseInputs.at(-1).name,'land');frame({keys:[BTN.B],ly:-.8});assert.equal(activeScope,null);assert.equal(poseInputs.at(-1).leave,true);
  activeScope='deck'; frame(); frame({keys:[BTN.START]}); assert.equal(activeScope,null);
  activeScope='deck'; frame(); frame({keys:[BTN.A]}); assert.equal(activeScope,null);
});
