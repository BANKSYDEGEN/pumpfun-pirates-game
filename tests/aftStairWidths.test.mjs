import './helpers/threeRegister.mjs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from 'three';
import {captainRoute} from '../js/captainRoute.js';
import {buildCaptainDeck} from '../js/captainDeck.js';

const ctx=new Proxy({},{get:()=>()=>ctx});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
for(const [beam,lite] of [[5.2,false],[9.4,false],[5.2,true],[9.4,true]]) {
  test(`both aft flights fill the hull: beam ${beam}, low ${lite}`,()=>{
    const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,`${a} != ${b}`);
    const r=captainRoute({zAt:t=>22*(t-.5),tAt:z=>z/22+.5,deckAt:()=>1.2,beam,roomTop:4.15,upperRise:1.1});
    const body=new T.Group(), K={deck:{},cabin:{},mast:{},gold:{},window:{}};
    const wallAt=z=>beam*.5+.09*z;
    const passed=[];
    buildCaptainDeck({add:(m,g,p)=>{if(m===K.deck&&!p&&g.attributes.position.count===24)passed.push(g);}},K,r,{body,shadows:false,lite,art:true,wallAt,deckY:()=>1.2});
    const f=r.lower, inner=f.x-f.width*.5;
    assert.equal(passed.length,r.lower.count*2);
    for(let i=0;i<f.count;i++)for(const s of [-1,1]){
      const geo=passed[i+(s>0?f.count:0)],p=geo.attributes.position;
      for(const z of [f.fromZ-i*f.tread+.003,f.fromZ-(i+1)*f.tread-.003]){
        const v=Array.from({length:p.count},(_,k)=>k).filter(k=>Math.abs(p.getZ(k)-z)<1e-5);
        const ext=v.map(k=>s*p.getX(k)), heights=v.map(k=>p.getY(k));
        near(Math.min(...ext),inner); near(Math.max(...ext),f.stairBounds(z)[1]);
        near(f.stairBounds(z)[1],wallAt(Math.max(f.toZ,Math.min(f.fromZ,z)))-.055);
        near(Math.max(...heights),f.y+f.riser*(i+1));
      }
    }
    assert.ok(inner>r.door.width*.5);
    assert.equal(r.upper.stairBounds,undefined,'separate raised helm flight preserved');
  });
}
