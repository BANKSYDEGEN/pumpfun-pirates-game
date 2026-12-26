import './helpers/threeRegister.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {shipwrightHall,SHIPWRIGHT_SERVICE,shipwrightProps} from '../js/island/shipwrightHall.js';
import {buildTradeHall,beginTradeHall,disposeTradeHall} from '../js/island/tradeKit.js';
import {TRADE_SITES} from '../js/island/tradeConfig.js';
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const record=(o)=>{
  const calls=[],p={};
  for(const k of ['box','rod','quad','tri','cyl','sign','lamp'])p[k]=(...a)=>calls.push([k,...a]);
  shipwrightHall(p,o);
  return calls;
};
const geometryHash=g=>{
  const h=createHash('sha256');
  for(const [n,a] of Object.entries(g.attributes)){
    h.update(n).update(Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength));
  }
  h.update('index').update(Buffer.from(g.index.array.buffer,g.index.array.byteOffset,g.index.array.byteLength));
  return h.digest('hex');
};
test('shipwright desk preserves every Low and facade command, geometry, and service blocker',()=>{
  for(const [o,h] of [
    [{low:true,far:false},'7898057c014ab881dc8292b2ade984d5184f7d75f68158b3f1b332ea93d57fe9'],
    [{low:false,far:true},'92a7904b8556e1112eb3f37e386a949814197276e49544351e4258ab83719dbe'],
    [{low:true,far:true},'92a7904b8556e1112eb3f37e386a949814197276e49544351e4258ab83719dbe'],
    [{low:false,far:false,facade:true},'e016b7f09a49601f57d86b28b81809fb9a33758d8a04daf1ad1ea1807dffded2'],
    [{low:true,far:false,facade:true},'3905097af97de6afe66f3b93e289a84e73d29e488bde57ddb0cc21ceee052b63']
  ])assert.equal(sha(record(o)),h);
  assert.equal(sha([SHIPWRIGHT_SERVICE,shipwrightProps]),'b85b0dd89f9f3ed5f42865bfbb44427bde36db19061b102d921d88bb95982a79');
  for(const [low,far,h] of [
    [true,false,'b60b3c9781e7f503772d1923a2e3697d6d3de55737fdddcc6509dcbb9ec65fe7'],
    [false,true,'f8080428ddd5e6096a6ccb00a978e9c63521455368410eca38433b5ad7db7f4d'],
    [true,true,'3974ec17d61ae87e0582ef602b35f76b7377cc8dec24055adfdea8bbda2387ef']
  ]){
    const room=buildTradeHall(TRADE_SITES[1],low,far);
    assert.equal(geometryHash(room.children[0].geometry),h);
    disposeTradeHall(room);
  }
});
test('High additions stay on existing mat and use bounded single-batch geometry',()=>{
  const c=record({low:false,far:false});
  const start=c.findIndex(x=>x[0]==='quad'&&x[1]==='velvet');
  const end=c.findIndex((x,i)=>i>start&&x[0]==='sign'&&x[1]==='OTTO · SHIPWRIGHT')-2;
  assert.equal(sha(c.slice(0,start+1)),'93c919c2de2deaa801b25b5f0db13a7f819be6898497d46f39eb5526415c3e9e');
  assert.equal(sha(c.slice(end)),'f30b8fb1581846fbfa4a7e03002ef159c314d185cb995fa99ca16bebe58775e6');
  for(const b of c.slice(start+1,end)){
    if(b[0]==='box'){
      assert.ok(Math.abs(b[3])<1 && b[4]>1.13 && b[4]<1.25);
    }else{
      assert.ok(['rod','quad','tri'].includes(b[0]));
      for(const p of b.filter(Array.isArray)){
        assert.ok(p[0]>=-1.155&&p[0]<=1.155,p.join(','));
        assert.ok(p[1]>=1.13&&p[1]<1.7,p.join(','));
        assert.ok(p[2]>=-3.9&&p[2]<=-3.079,p.join(','));
      }
    }
  }
  const room=buildTradeHall(TRADE_SITES[1],false,false);
  const g=room.children[0].geometry;
  const delta=g.index.count/3-26584;
  assert.ok(delta>0&&delta<=300,delta);
  assert.equal(room.children.length,2);
  const task=beginTradeHall(TRADE_SITES[1],false);
  let staged;do{staged=task.step(10);}while(!staged);
  assert.equal(geometryHash(staged.children[0].geometry),geometryHash(g));
  assert.deepEqual(room.userData.signs,staged.userData.signs);
  console.log({triangles:g.index.count/3,delta});
  disposeTradeHall(staged);disposeTradeHall(room);
});
