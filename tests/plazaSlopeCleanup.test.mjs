import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
globalThis.location={search:'?coast=1'};
const F=await import('../js/island/foot.js'), T=await import('three');
const {default:hill,RB_LAYOUT}=await import('../js/island/areas/hillRound.js');

const atlas = new Proxy({}, {get:()=>[0,0,1,1]});
F.buildStreet(atlas,true,[]);
F.buildInland(atlas,true,[]);
F.buildCoast(atlas,true,[],false);
const material=new T.MeshBasicMaterial({vertexColors:true});
const MATS=new Proxy({}, {get:()=>material});
const OUT={plain:material,sway:material};
for(const low of [true,false]) test(`plaza retaining slope dressing retired without shifting structural editor IDs (${low?'Low':'High'})`,()=>{
  const {near}=hill.build({H:F.H,MATS,OUT,low});
  const items=near.children[10].userData.kitItems;
  const removed=low?[[129,186],[385,393]]:[[242,347],[811,828]];
  for(const [a,b] of removed) {
    for(let i=a;i<=b;i++) assert.ok(!items.has('p'+i), 'retired piece '+i);
  }
  // Two later high-bridge details have independent keys. Require them
  // explicitly and still verify every original structural ID byte for byte.
  const original=new Set(items.keys());
  for(const key of ['hb_east_terrace_bed','hb_east_ramp_foundation']) assert.ok(original.delete(key),key);
  assert.equal(original.size,low?381:447);
  // The surviving identifier set matches the original build minus only the retired pieces.
  assert.equal(createHash('sha256').update([...original].sort().join('\n')).digest('hex'),low?'096b9ae7d6988c04397a1d3e7a8e14c9bbb81f301d127fed0d235548d91b02c8':'cf76c0558dce96b2e4f61e315214abee66fcfc7294058c45e16350458429a859');
  assert.equal(RB_LAYOUT.length,271);
  assert.equal(near.children[9].userData.kitItems.size,271);
  near.traverse(o=>{if(o.isMesh)o.geometry.dispose()});
});
