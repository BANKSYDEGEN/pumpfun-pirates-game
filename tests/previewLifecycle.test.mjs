import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { BAKED_SKINS } from '../assets/ships/thumbs/manifest.js';
import { paintColors, PAINT, PAINT_THEMES } from '../js/shipPaint.js';

const path = name => new URL('../js/' + name, import.meta.url);
const file = name => readFileSync(path(name), 'utf8');
const preview = file('skinPreview.js');
const paint = file('shipPaintDialog.js');

// Run the real catalog queue against deterministic browser visibility,
// image completion and idle events. No network, clock or GL driver needed.
function picker({phone = true, observe = true, ua = '', touch = 0} = {}) {
  const pending = [], images = [], draws = [], idle = new Map(), live = [];
  let observer, canvases = 0, serial = 0;
  class Image {
    constructor() { this.width = this.naturalWidth = 540; this.height = this.naturalHeight = 300; }
    set src(url) { this.url = url; images.push(url); pending.push(this); }
  }
  class IntersectionObserver {
    constructor(cb) { this.cb = cb; this.items = new Set(); observer = this; }
    observe(card) { this.items.add(card); }
    unobserve(card) { this.items.delete(card); }
    disconnect() { this.items.clear(); }
    scroll(ids) { this.cb([...this.items].map(target => ({target, isIntersecting:ids.includes(target.id)}))); }
  }
  const cards = BAKED_SKINS.pvp.map(id => ({id, querySelector:q=>q === 'canvas.sk-real' ? cards.find(c=>c.id===id).art : null,
    prepend(el) { this.art=el; draws.push(id); }}));
  const grid={contains:card=>cards.includes(card),querySelector:s=>cards.find(c=>s==='[data-skin="'+c.id+'"]')};
  const requestIdleCallback=cb=>{idle.set(++serial,cb);return serial;};
  const ctx={BAKED_SKINS, URL, Image, console, setTimeout, clearTimeout, location:{search:''},
    navigator:{userAgent:ua,maxTouchPoints:touch},matchMedia:()=>({matches:phone}),
    requestIdleCallback,window:{requestIdleCallback,cancelIdleCallback:id=>idle.delete(id)},
    document:{createElement(tag){assert.equal(tag,'canvas');canvases++;return {getContext:()=>({drawImage(){}})};}},
    devHook(){}, live};
  if(observe)ctx.IntersectionObserver=IntersectionObserver;
  const src=preview.slice(preview.indexOf('const W =')).replaceAll('export ','')
    .replaceAll('import.meta.url',JSON.stringify(path('skinPreview.js').href));
  const api=vm.runInNewContext(src+`
    if(!BAKED_ONLY)renderPreview=(s)=>{live.push(s.id);return {width:360,height:200};};
    ({previewCards,pausePreviews,BAKED_ONLY,requestPreviews})
  `,ctx);
  const skins=cards.map(({id})=>({id,skin:{id}}));
  return {...api,draws,images,pending,live,skins,ids:cards.map(c=>c.id),
    open:()=>api.previewCards(grid,skins,{}, {pvp:true}),
    scroll:ids=>observer.scroll(ids), watch:()=>observer.items.size, canvases:()=>canvases,
    async finish(fail=false){const im=pending.shift();assert.ok(im);fail?im.onerror():im.onload();await new Promise(cb=>setImmediate(cb));},
    flush(){while(idle.size){const [id,cb]=idle.entries().next().value;idle.delete(id);cb();}}};
}

test('phone grid loads visible ships only, limits concurrent image loads, and avoids duplicate bitmap canvases',async()=>{
  const p=picker();p.open();
  assert.equal(p.images.length,0);
  const visible=p.ids.slice(0,4);
  p.scroll(visible);
  assert.equal(p.pending.length,2);
  while(p.pending.length){await p.finish();assert.ok(p.pending.length<=2);}
  assert.deepEqual(p.draws,visible);
  assert.equal(p.canvases(),4);
  assert.equal(p.images.length,4);
  let hits=0;
  p.requestPreviews(p.skins.slice(0,4).map(s=>s.skin),{hull:3},()=>hits++,{pvp:true});
  assert.equal(hits,4);
  assert.equal(p.images.length,4);
  assert.equal(p.watch(),0);
  p.pausePreviews();
});

test('scroll and close drop unseen jobs, including late phone callbacks',async()=>{
  const p=picker();p.open();p.scroll(p.ids.slice(0,6));p.scroll([p.ids[8]]);
  while(p.pending.length)await p.finish();
  assert.equal(p.images.length,3);
  assert.deepEqual(p.draws,[p.ids[8]]);
  p.scroll(p.ids.slice(10));p.pausePreviews();
  while(p.pending.length)await p.finish();
  assert.equal(p.images.length,5);
  assert.equal(p.watch(),0);
  assert.deepEqual(p.draws,[p.ids[8]]);
});

test('tablet with an external pointer stays baked. Failed cards keep their swatches without blocking other cards',async()=>{
  const p=picker({phone:false,ua:'Macintosh',touch:5,observe:false});
  assert.equal(p.BAKED_ONLY,true);
  p.open();await p.finish(true);
  while(p.pending.length)await p.finish();
  assert.deepEqual(p.draws,p.ids.slice(1));
  assert.equal(p.live.length,0);
});

test('desktop builds only intersecting previews and drops pending work when the grid closes',()=>{
  const p=picker({phone:false});p.open();p.flush();
  assert.equal(p.live.length,0);
  p.scroll(p.ids.slice(0,6));p.scroll(p.ids.slice(3,5));p.flush();
  assert.deepEqual(p.live,p.ids.slice(3,5));
  p.scroll(p.ids.slice(10));p.pausePreviews();p.flush();
  assert.deepEqual(p.draws,p.ids.slice(3,5));
  assert.equal(p.watch(),0);
});

test('reusing a berth paint buffer changes only newly selected regions and preserves transparent pixels',()=>{
  const recolor=vm.runInNewContext(paint.slice(paint.indexOf('export function recolor'),paint.indexOf('export const shipPaintOpen')).replace('export ','')+'\nrecolor',{keys:Object.keys(PAINT)});
  const data=new Uint8ClampedArray([154,72,35,255,44,173,62,230,42,63,172,144,167,44,87,255,70,20,10,0,255,255,255,255]);
  const dst={data:new Uint8ClampedArray(data.length)};
  let prior;
  for(const theme of Object.values(PAINT_THEMES)){
    const all=paintColors(theme);
    const colors=prior?{...prior}:{...all};
    for(const key of Object.keys(all)){
      colors[key]=all[key];
      recolor({data},dst,colors,prior);
      const fresh={data:new Uint8ClampedArray(data.length)};
      recolor({data},fresh,colors);
      assert.deepEqual(dst.data,fresh.data);
      assert.deepEqual(dst.data.slice(16),data.slice(16));
      prior={...colors};
      assert.equal(recolor({data},dst,colors,prior),false);
    }
  }
});
