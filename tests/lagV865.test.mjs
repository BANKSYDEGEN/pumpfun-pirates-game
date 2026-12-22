import test from 'node:test';
import assert from 'node:assert/strict';
import { adaptiveDownThreshold,renderPixelRatio } from '../js/graphicsBudget.js';
import { readFileSync } from 'node:fs';
test('native resolution backs off for sustained sub-45 fps; compact phone behavior unchanged',()=>{
  assert.equal(adaptiveDownThreshold(1,50),45);
  assert.equal(adaptiveDownThreshold(1.25,50),50);
  assert.equal(adaptiveDownThreshold(.875,50),29);
  assert.equal(adaptiveDownThreshold(1,29,true),29);
  assert.equal(renderPixelRatio(3840,2160,.875,true),.875);
  assert.equal(3840*2160*(1-.875**2),1944000);
});
test('height reject is mathematically safe for all encodable cave weather values',()=>{
  const unpack=v=>v*128/65535-112;
  for(let n=0;n<65536;n+=17){
    const a=unpack(n),b=unpack(65535);
    for(const y of [-115,-112.0001,-112,-100,-16,-1,0,16,16.0001,100]){
      const was=b>a+.01&&y>=a&&y<=b;
      const now=y>=-112&&y<=16&&was;
      assert.equal(was,now);
    }
  }
  const source=readFileSync(new URL('../js/weatherRoofs.js',import.meta.url),'utf8');
  assert.ok(source.indexOf('if(y< -112.0||y>16.0)return false;')<source.indexOf('texture2D(uCaveMap,uv)'));
});
test('cave lamps reject only when old attenuation is exactly zero',()=>{
  for(const r of [3.56,4.1,5.4,8.5,19])for(let i=0;i<300;i++){
    const d2=i*i*.03+.0001, old=Math.max(0,1-d2/(r*r))**2;
    assert.equal(d2>=r*r?0:old,old);
  }
});
test('townhouse replay retains exact paint and topology while reducing terrain queries',async()=>{
  const T=await import('three');
  const {Kit,M}=await import('../js/island/kit.js');
  const src=new T.BoxGeometry(4,6,3);
  const c=new Float32Array(src.attributes.position.count*3);
  for(let i=0;i<c.length;i++)c[i]=.2+Math.sin(i)*.11;
  src.setAttribute('color',new T.BufferAttribute(c,3));
  const srcIndex=src.index.array;
  function build(fast){
    const k=new Kit();let calls=0;
    k.ao=(x,y,z)=>{calls++;return .75+.2*Math.sin(x+y+z);};
    const g=src.toNonIndexed(),paint=g.attributes.color,tint=new T.Color();
    k.at(M(12,3,-9,1.3),()=>{
      k.add(g,fast?0:(_,i)=>tint.fromBufferAttribute(paint,i),
        {mat:0,outline:false,...(fast?{keepPaint:true,sourceIndex:srcIndex}:{})});
    });
    return {calls,attributes:g.attributes};
  }
  const stock=build(false),fast=build(true);
  assert.equal(stock.calls,36);assert.equal(fast.calls,24);
  for(const key of Object.keys(stock.attributes))assert.deepEqual(fast.attributes[key].array,stock.attributes[key].array,key);
});
