import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
const T=await import('three');
const {createPlaza}=await import('../js/island/holidayPlaza.js');
const {newYearTarget}=await import('../js/holidayCalendar.js');
const {showSeconds}=await import('../js/island/holidayFireworks.js');
const target=new Date(2027,0,1).getTime();
const fromSeconds=t=>target+t*1000;

function makeClock(low){
  const words=[],original=globalThis.document;
  const context=new Proxy({
    fillText:s=>words.push(s),
    createRadialGradient:()=>({addColorStop(){}})
  },{get:(obj,k)=>obj[k]??(()=>{})});
  globalThis.document={createElement:()=>({getContext:()=>context})};
  try{
    const plaza=createPlaza('newyear',low),find=k=>plaza.group.getObjectByName('newyear_'+k);
    return {plaza,words,clock:find('clock'),ball:find('ball')};
  }finally{
    if(original===undefined)delete globalThis.document;
    else globalThis.document=original;
  }
}

for(const low of [true,false]){
  test('Four fixed readable outward planes and a single texture, low='+low,()=>{
    const {plaza,clock,ball,words}=makeClock(low);
    const {group}=plaza;
    group.position.set(-627.6,2.69,-84);group.rotation.y=-Math.PI/2;
    group.updateMatrixWorld(true);
    const before=clock.matrixWorld.clone(),geo=clock.geometry,map=clock.material.map;
    const positions=geo.attributes.position.array.slice();
    assert.equal(geo.index.count,24);assert.equal(geo.attributes.position.count,16);
    assert.equal(map.image.width,low?512:1024);
    assert.ok(clock.isMesh&&clock.material.depthTest&&clock.material.depthWrite&&!clock.material.transparent);
    let tris=0; group.traverse(o=>{if(o.isMesh){const g=o.geometry;tris+=(g.index?.count??g.attributes.position.count)/3;}});
    if(low)assert.ok(tris<=3200,'Low plaza must stay within original triangle budget: '+tris);
    for(let a=0;a<360;a++){
      const rad=a*Math.PI/180,p=group.localToWorld(new T.Vector3(Math.sin(rad)*10,2.48,Math.cos(rad)*10));
      const dir=group.localToWorld(new T.Vector3(0,2.48,0)).sub(p).normalize();
      const hits=new T.Raycaster(p,dir).intersectObject(group,true).filter(h=>!h.object.material.transparent);
      assert.ok(hits.length,'no fitted opaque body at '+a);
      // A ray may hit a real side post around a corner. Never see the inward back of a dial.
      for(const h of hits.filter(h=>h.object===clock)){
        const n=h.face.normal.clone().transformDirection(clock.matrixWorld);
        assert.ok(n.dot(dir)<0);
      }
    }
    let version;
    for(let j=0;j<72;j++){
      const rad=j*Math.PI/36,x=Math.sin(rad)*9,z=Math.cos(rad)*9;
      plaza.update(j,fromSeconds(-367497)+j,0,{x,z});
      group.updateMatrixWorld(true);
      assert.ok(before.equals(clock.matrixWorld));
      assert.deepEqual(geo.attributes.position.array,positions);
      version??=map.version;
      assert.equal(map.version,version);
      if(j%18===0){
        const p=group.localToWorld(new T.Vector3(x,2.48,z));
        const dir=group.localToWorld(new T.Vector3(0,2.48,0)).sub(p).normalize();
        const hit=new T.Raycaster(p,dir).intersectObject(group,true).find(h=>!h.object.material.transparent);
        assert.ok(hit?.object===clock);
        assert.ok(Math.abs(hit.uv.x-.5)<.001&&Math.abs(hit.uv.y-.5)<.001);
        const right=new T.Vector3().crossVectors(dir,new T.Vector3(0,1,0)).multiplyScalar(.5);
        const rh=new T.Raycaster(p.add(right),dir).intersectObject(clock)[0];
        assert.ok(rh.uv.x>.6);
      }
    }
    assert.equal(words.filter(w=>/^\d$/.test(w)).join(''),'1020457');
    assert.ok(words.includes('2027'));
    plaza.update(74,fromSeconds(-367496),0,{});
    assert.equal(map.version,version+1);
    const watched=[map,geo,clock.material];
    const counts=watched.map(()=>0);
    watched.forEach((o,k)=>o.addEventListener('dispose',()=>counts[k]++));
    plaza.dispose();
    assert.deepEqual(counts,counts.map(()=>1));
  });
  test('Local midnight, last ten, exact original ball timing and rehearsal, low='+low,()=>{
    const {plaza,ball,words}=makeClock(low);
    const tick=(dt,sim=false)=>{
      words.length=0;
      const time=fromSeconds(dt),ms=1e6;
      plaza.update(dt+120,sim?ms+dt*1000:time+4*3600000,sim?ms:0,{},sim?fromSeconds(-4e5):time);
      return ball.position.y;
    };
    assert.equal(newYearTarget(target-1),target);
    assert.equal(newYearTarget(target+1),target);
    assert.equal(tick(-64),16.46);
    let prev=Infinity;
    for(let k=-600;k<=0;k++){
      const next=tick(k/10);
      assert.ok(next<=prev&&next>=6.8599);
      if(k===-300)assert.ok(Math.abs(next-11.66)<1e-6);
      if(k===-100)assert.ok(words.includes('10')&&words.includes('SECONDS TO 2027'));
      if(k===-10)assert.ok(words.includes('1')&&words.includes('SECOND TO 2027'));
      if(k===0)assert.ok(words.includes('2027')&&words.includes('HAPPY NEW YEAR'));
      prev=next;
    }
    assert.equal(tick(2*86400),prev);
    assert.ok(Math.abs(tick(-30,true)-11.66)<1e-6);
    assert.equal(tick(0,true),prev);
    assert.equal(tick(-2,true)>prev,true);
    plaza.dispose();
  });

}
test('Local civil time is independent of the server sky and admin rehearsal',()=>{
  assert.equal(showSeconds('newyear',90010,.8,0,target-1),-1);
  assert.equal(showSeconds('newyear',1010,.5,0,target),0);
  assert.equal(showSeconds('newyear',1010,.5,0,target+24999),24.999);
  assert.equal(showSeconds('newyear',1010,.8,0,target+25000),-1);
  assert.equal(showSeconds('newyear',90010,.8,0,target-111000),.01);
  assert.equal(showSeconds('newyear',73000,.5,71000,target-111000),2);
  assert.equal(showSeconds('july',90010,.8,0,target-1),.01);
});
