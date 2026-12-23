import './helpers/threeRegister.mjs';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
const T=await import('three');

const src=readFileSync(new URL('../js/pirateItems.js',import.meta.url),'utf8');
const topology=new Function(src.slice(src.indexOf('const hairTopology ='),src.indexOf('function braidKeep('))+
  'return {weldedBody,hairAdjAll}')();

function reference(P,I) {
  const ids=new Map(), rep=[], adj=Array.from({length:P.count},()=>new Set());
  for(let i=0;i<P.count;i++){
    const key=[P.getX(i),P.getY(i),P.getZ(i)].map(x=>Math.round(x*2e4)).join(',');
    if(!ids.has(key))ids.set(key,i);
    rep.push(ids.get(key));
  }
  function edge(a,b) {
    if(a===b)return;
    adj[a].add(b);adj[b].add(a);
  }
  for (let i=0;i<I.count;i+=3){
    const [a,b,c]=[0,1,2].map(j=>rep[I.getX(i+j)]);
    edge(a,b);edge(b,c);edge(c,a);
  }
  return {rep,adj};
}

test('bind-space graph keeps UV seams, signed ties, outliers, duplicate edges and original neighbor order',()=>{
  const P=new T.BufferAttribute(new Float64Array([
    0,0,0, -.000025,0,0, .000025,0,0, 1,0,-.5, 1,0,-.5,
    0,0,3.2768, 0,.00005,-3.2768, 0,-3.2768,0, -3.2768,0,0,
    3.27675,3.27675,3.27675, -3.2768,-3.2768,-3.2768,
  ]),3);
  const I=new T.Uint16BufferAttribute([0,2,3, 3,2,1, 0,4,3, 3,4,4, 4,2,0, 5,6,7, 7,8,9, 10,0,3],1);
  const g={userData:{baseIndex:I},index:null};
  const expected=reference(P,I);
  const graph=topology.weldedBody(g,P), adj=topology.hairAdjAll(g,P);
  assert.deepEqual([...graph.rep],expected.rep);
  expected.adj.forEach((row,i)=>assert.deepEqual([...adj.get(i)],[...row]));
  assert.equal(topology.hairAdjAll({userData:{},index:I},P),adj);
  g.index=I.clone();
  assert.equal(topology.hairAdjAll(g,P),adj); // per-outfit cut does not affect the body graph
  I.needsUpdate=true;
  assert.notEqual(topology.hairAdjAll(g,P),adj);
  const a=topology.weldedBody(g,P);
  P.setX(4,1.15);P.needsUpdate=true;
  assert.notEqual(topology.weldedBody(g,P),a);
  assert.equal(topology.weldedBody(g,P).rep[4],4);
});

test('a large body preserves neighbor IDs above 65535 and does not mix different index buffers',()=>{
  const P=new T.BufferAttribute(new Float32Array(65538*3),3);
  P.setX(65536,.1);P.setX(65537,.2);
  const g={userData:{},index:new T.Uint32BufferAttribute([0,65537,65536],1)};
  assert.deepEqual([...topology.hairAdjAll(g,P).get(0)],[65537,65536]);
  g.index=new T.Uint16BufferAttribute([0,0,0],1);
  assert.deepEqual([...topology.hairAdjAll(g,P).get(0)],[]);
});
