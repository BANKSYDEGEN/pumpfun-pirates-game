import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.location=new URL('http://localhost/?coast=1');
const {H,TERRAIN:T,roadMask}=await import('../js/island/foot.js');
const index=(x,z)=>T.IDX(...T.cell(x,z));

test('saved grading reaches both bridges, the coastal saddle and the cave paths without rewriting edits',()=>{
  // Sample old brush offsets in cm and the resulting road levels in metres.
  const points=[
    [88,496,-3000,10.53],[92,492,-3000,10.94],[96,488,-3000,10.70],
    [120,144,-1465,80.85],[104,148,-1812,90.61],[104,172,641,104.60],
    [128,200,647,107.64],[136,216,43,112.17],[132,224,20,113.98],
    [-272,-212,-1040,50.50],[-268,-212,-1069,52],[-264,-212,-1151,53.65],
    [-260,-212,-1198,55.70],[-196,-216,14,68.29],[-304,-116,203,24.41],
    [-284,-72,35,26.29],[-280,-72,145,26.42],[-276,-72,191,26.91],
  ];
  const before=points.map(([x,z])=>H(x,z));
  const saved=Object.fromEntries(points.map(([x,z,cm])=>[index(x,z),cm]));
  T.replace(saved);
  assert.deepEqual(T.dump(),saved);
  for(const [x,z,,level] of points)assert.ok(Math.abs(H(x,z)-level)<.035,`grade at ${x},${z}`);
  const q=index(-268,-212),y=T.brushHeight(q);
  T.set([[q,T.brushDelta(q,y+.01)]]);
  assert.ok(Math.abs(H(-268,-212)-y-.01)<.0001);
  T.replace(saved);
  assert.equal(T.brushHeight(q),y);
  T.replace({});
  assert.deepEqual(points.map(([x,z])=>H(x,z)),before);
});

test('legacy stone outside the rerouted lanes stays off both road masks, including a late repaint',()=>{
  const old=[[-264,-80],[-272,-64],[-264,-208],[-300,-176],[-360,-152]];
  const saved=Object.fromEntries(old.map(([x,z])=>[index(x,z),6100]));
  const high=roadMask(false);
  T.replacePaint(saved);
  const low=roadMask(true);
  function stone(mask,x,z){
    const {tex,uv}=mask,{data,width,height}=tex.image;
    const i=Math.floor((x-uv.x)*uv.z*width),j=Math.floor((z-uv.y)*uv.w*height);
    return data[2*(j*width+i)];
  }
  for(const mask of [low,high]){
    for(const [x,z] of old)assert.ok(stone(mask,x,z)<128,`extra paving at ${x},${z}`);
    assert.ok(stone(mask,-268,-72)>180);
  }
  assert.deepEqual(T.dumpPaint(),saved);
  T.paint([[index(-300,-176),[6,.94]]]);
  for(const mask of [low,high])assert.ok(stone(mask,-300,-176)>180);
  T.replacePaint({});
  for(const mask of [low,high])assert.equal(stone(mask,-300,-176),0);
});
