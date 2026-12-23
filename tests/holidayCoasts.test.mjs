import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
globalThis.location={hostname:'localhost',search:'?coast=1',href:'http://localhost/?coast=1'};
const T=await import('three');
const FM=await import('../js/island/foot.js'), CO=await import('../js/island/coast.js');
const {winterMaterials}=await import('../js/island/winterCraft.js');
const {coastalSites,moreLaunchSites,NORTH,PILLY,islandLights}=await import('../js/island/holidayCoasts.js');
const {createWinterWonderland}=await import('../js/island/winterWonderland.js');
const {createHolidayDisplay}=await import('../js/island/holidayDisplay.js');
const {createFireworkShow}=await import('../js/island/holidayFireworks.js');
const {createSleigh,createSantaFlight,sleighPosition,LAP_MS}=await import('../js/island/holidaySanta.js');
const {createMist}=await import('../js/island/holidayMist.js');
const {makeRoofSelection,nearbyRoofs}=await import('../js/weatherRoofs.js');
const {DIG_SPOTS}=await import('../js/island/digSpots.js');
const {TOWERS}=await import('../js/island/areas/roostSite.js');
const options=(low,theme)=>({parent:new T.Group(),CO,FM,ground:FM.H,theme,low,now:()=>0,
  foot:{H:FM.H,lighthouses:[]},layout:{harborToFoot:(x,z)=>[x,z],footToHarbor:(x,z)=>[x,z],decks:[]},
  plaza:{x:-628,z:-84,yaw:0,groundY:()=>3}});
const islands=[NORTH,PILLY,...islandLights({CO}),{x:304,z:68,id:'thornwatch'}];
function check(group){
  let count=0;
  group.traverse(o=>{
    if(!o.geometry)return;
    const g=o.geometry;
    for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite),o.name);
    if(g.index)assert.ok(g.index.array.every(i=>i<g.attributes.position.count));
    count+=(g.index?.count||g.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);
  });
  return count;
}
test('golden route clears terrain, reaches the six islands and loops smoothly',()=>{
  let min=Infinity;
  const places=[...islands,{x:-628,z:-84},...TOWERS].map(t=>({...t,d:Infinity}));
  for(let ms=0;ms<LAP_MS;ms+=50){
    const {x,y,z}=sleighPosition(ms);
    min=Math.min(min,y-FM.H(x,z));
    for(const p of places)p.d=Math.min(p.d,Math.hypot(x-p.x,z-p.z));
  }
  assert.ok(min>40,'minimum ground clearance '+min);
  for(const p of places)assert.ok(p.d<115,p.id+' distance '+p.d);
  assert.ok(sleighPosition(-1).distanceTo(sleighPosition(LAP_MS-1))<1e-7);
  assert.ok(sleighPosition(-1).distanceTo(sleighPosition(1))<.1);
});
for(const low of [true,false]){
  for(const theme of ['christmas','newyear','valentine','easter','july','halloween']){
    test(theme+' coast batches, six islands, dig and gate clearance, low='+low,()=>{
      const opt=options(low,theme),sites=coastalSites(opt,theme),mat=winterMaterials({value:0},low);
      assert.equal(new Set(sites.map(s=>s.id)).size,13);
      for(const p of islands)assert.ok(sites.some(s=>Math.hypot(s.x-p.x,s.z-p.z)<1),p.id);
      let total=0;
      for(const s of sites){
        const b=s.makeBatch(low);s.build(b);
        const g=b.finish(s.id,mat);
        assert.equal(g.children.length,2);assert.ok(g.userData.bulbs>=4);
        const n=check(g);
        total+=n;assert.ok(n<18000,s.id+' '+n);
        const a=g.children[0].geometry.attributes.position;
        for(let k=0;k<a.count;k++){
          const x=a.getX(k),y=a.getY(k),z=a.getZ(k);
          if(s.id.startsWith('pilly-gate')&&Math.abs(x-PILLY.x)<5)
            assert.ok(y>PILLY.y+7.2);
          if(s.id===NORTH.id||s.id.startsWith('shore-')){
            if(y<6)assert.ok(!DIG_SPOTS.some(p=>Math.hypot(p.x-x,p.z-z)<3));
          }
        }
        g.children.forEach(m=>m.geometry.dispose());
      }
      mat.trim.dispose();mat.glass.dispose();
      assert.ok(total<(low?80000:110000),'coast triangles '+total);
      const display=theme==='christmas'?createWinterWonderland(opt):createHolidayDisplay(opt);
      for(const p of islands){
        for(let j=0;j<24;j++)display.update({...p,y:FM.H(p.x,p.z)+2},j,4520,1000);
        const site=sites.find(s=>Math.hypot(s.x-p.x,s.z-p.z)<1);
        assert.ok(opt.parent.getObjectByName(theme+'_'+site.id)?.visible,site.id);
      }
      if(theme==='christmas'){
        for(let j=0;j<120&&!opt.parent.getObjectByName('winter_santa_express');j++)display.update({x:-628,y:4,z:-84},0);
        assert.ok(opt.parent.getObjectByName('winter_santa_express')?.visible);
      }
      if(theme==='halloween'){
        assert.equal(display.haze,true);display.setBlocked(true);assert.equal(display.haze,false);
      }
      display.dispose();assert.equal(opt.parent.children.length,0);
    });
  }
  test('synchronized five-deer team, waving, culling and cleanup, low='+low,()=>{
    const p=new T.Group(),s=createSantaFlight(p,low),other=new T.Group(),f=createSantaFlight(other,low);
    const c={x:-628,y:7,z:-84};s.update(c,0);f.update(c,LAP_MS);
    assert.equal(p.children.length,0,'no synchronous first-frame build');
    for(let j=0;j<120&&(!p.children.length||!other.children.length);j++){s.update(c,0);f.update(c,LAP_MS);}
    const g=p.children[0],legs=g.getObjectByName('winter_gallop'),wave=g.getObjectByName('winter_santa_wave');
    assert.equal(legs.count,20);assert.equal(g.position.x,other.children[0].position.x);
    const n=check(g);assert.ok(n<(low?12500:22000),'sleigh triangles '+n);
    const exact=createSleigh(low); assert.equal(check(exact.group),n);
    const arrays=o=>{let a=[];o.traverse(m=>{if(m.geometry)a.push([m.geometry.attributes.position.array,m.geometry.attributes.color.array,m.geometry.index.array]);});return a;};
    assert.deepEqual(arrays(g),arrays(exact.group),'staged model unchanged');exact.dispose();
    const a=wave.rotation.z,b=legs.instanceMatrix.array.slice();
    s.update(c,311);f.update(c,311);
    assert.ok(other.children[0].position.equals(g.position));assert.ok(other.children[0].quaternion.equals(g.quaternion));
    assert.notEqual(wave.rotation.z,a);assert.notDeepEqual(legs.instanceMatrix.array,b);
    let disposed=0,total=0;
    g.traverse(o=>{if(o.geometry){total++;o.geometry.addEventListener('dispose',()=>disposed++);}});
    s.update(NORTH,0);assert.equal(p.children.length,0);assert.equal(disposed,total);
    s.dispose();f.dispose();assert.equal(other.children.length,0);
  });
  test('July and New Year coastal launches stay local to every island, low='+low,()=>{
    for(const theme of ['july','newyear']){
      const o=options(low,theme),sites=moreLaunchSites(o);
      const show=createFireworkShow(o.parent,theme,low,sites);
      for(const place of islands){
        show.update(5200,.8,1000,place);
        assert.ok(o.parent.children[0]?.geometry.drawRange.count>0,place.id);
      }
      show.update(5200,.8,1000,{x:9000,z:9000});
      assert.equal(o.parent.children.length,0);show.dispose();
    }
  });
  test('mist stays outside shelter, caves and seawater, streams in one batch, low='+low,()=>{
    const o=options(low,'halloween'),sel=makeRoofSelection();
    const room={x:110,z:7,hw:4,hd:4,ux:1,uz:0,y0:0,ceil:5};
    const mist=createMist({...o,ground:x=>x<0?18:0,layout:{footToHarbor:(x,z)=>[x+100,z+7]},
      shelter:cam=>nearbyRoofs(cam,[room],sel)});
    const tick=(x,y=2,t=1)=>mist.update({x,y,z:0},t);
    tick(0);const bank=o.parent.children[0],u=bank.material.uniforms;
    assert.ok(bank.renderOrder>2.01,'mist must follow existing projected wake');
    assert.equal(u.uRoofCount.value,1);assert.ok(bank.material.fragmentShader.includes('underRoof(vWorld)'));
    assert.equal(o.parent.children.length,1);assert.equal(check(bank),low?98:162);
    const p=bank.geometry.attributes.position,v=p.version;
    tick(.5,2,7);assert.equal(p.version,v);assert.equal(u.uClock.value,7);
    for(const [x,y] of [[10,2],[-10,2],[3,-.7]]){tick(x,y);assert.equal(mist.visible,false);}
    tick(40);assert.ok(p.version>v);assert.equal(mist.visible,true);
    mist.setBlocked(true);assert.equal(mist.visible,false);
    mist.setBlocked(false);assert.equal(mist.visible,true);
    tick(3000);assert.equal(o.parent.children.length,0);
    tick(0);mist.dispose();mist.dispose();tick(0);assert.equal(o.parent.children.length,0);
  });
}
