import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const s=readFileSync(new URL('../js/shipPaint.js',import.meta.url),'utf8');
const mod=await import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'));
const { PAINT, PAINT_THEMES, freshPaint, normalizePaint, paintColors, loadPaint, savePaint, loadAppliedPaint, writeAppliedPaint, appliedKey }=mod;
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
const A='A'.repeat(32), B='B'.repeat(32);
test('only four allowlisted IDs; no raw colors, URLs, or extras',()=>{
 assert.deepEqual(normalizePaint({hull:'navy',trim:'#fff',sails:42,flag:'https://bad.invalid',extra:'ignored'}),{...freshPaint(),hull:'navy'});
 for(const p of Object.values(PAINT_THEMES)){assert.deepEqual(normalizePaint(p),p);for(const c of Object.values(paintColors(p)))assert.match(c,/^#[a-f0-9]{6}$/i);}
 for(const a of Object.values(PAINT))assert.equal(new Set(a.map(x=>x.id)).size,10);
});
test('draft and apply stay local and isolated to verified-wallet namespace or guest',()=>{
 const d=storage(), theme=PAINT_THEMES['Harbor Guard'];
 assert.equal(loadAppliedPaint(A,d),null);
 assert.equal(savePaint(d,theme,A),true);
 assert.deepEqual(loadPaint(d,A),theme);
 assert.deepEqual(loadPaint(d,B),freshPaint());
 assert.equal(loadAppliedPaint(A,d),null);
 assert.equal(writeAppliedPaint(A,theme,d),true);
 assert.deepEqual(loadAppliedPaint(A,d),theme);
 assert.equal(loadAppliedPaint(B,d),null);
 assert.equal(loadAppliedPaint(undefined,d),null);
 assert.notEqual(appliedKey(A),appliedKey(B));
 assert.equal(appliedKey('junk'),'pfp_ship_standard_paint_v1:guest');
 assert.equal(writeAppliedPaint(A,null,d),true);
 assert.equal(loadAppliedPaint(A,d),null);
});
test('malformed stored data and inaccessible storage degrade to original ship',()=>{
 const d=storage();d.setItem(appliedKey(A),'{bad');
 assert.equal(loadAppliedPaint(A,d),null);
 d.setItem(appliedKey(A),'["navy"]');
 assert.equal(loadAppliedPaint(A,d),null);
 assert.equal(writeAppliedPaint(A,freshPaint(),{setItem(){throw Error()}}),false);
 assert.equal(savePaint(null,freshPaint(),A),false);
});
