import './helpers/threeRegister.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
globalThis.location=new URL('http://localhost/?coast=1');
const {GUILD_SITES,activeGuild}=await import('../js/island/guildSites.js');
const {buildGuildHall,beginGuildFacade,beginGuildInterior,disposeGuildHall,tickGuild}=await import('../js/island/guildFinish.js');
const lights=g=>g.children.find(o=>o.name==='oil_lamps');
const signature=o=>Object.fromEntries(Object.entries(o?.geometry?.attributes||{}).map(([k,a])=>[k,[...a.array]]));
test('actual compact guild frontages retain exact lamp anchors and compact program; refined halos apply only to near High',()=>{
 for(const site of GUILD_SITES.filter(activeGuild).filter(s=>s.id!=='range')){
  const l=beginGuildFacade(site,true).step(Infinity),h=beginGuildFacade(site,false).step(Infinity);
  try{
   for(const k of ['frontage','display']){
    const a=lights(l[k]),b=lights(h[k]);assert.equal(!!a,!!b,site.id+k);
    if(!a)continue;
    assert.deepEqual(signature(a),signature(b),site.id+k);
    assert.match(a.material.vertexShader,/normalize\(p.xyz\)\*\.23/);
    assert.match(a.material.fragmentShader,/\.38\*exp\(-5\.\*d\)\+\.39\*exp\(-34\.\*d\)/);
    assert.match(b.material.vertexShader,/smoothstep\(51\.,104\.,depth\)/);
    assert.match(b.material.vertexShader,/power\*740\.\/max\(1\.,depth\),2\.,125\./);
    assert.match(b.material.fragmentShader,/\.265\*exp\(-5\.8\*d\)/);
    for(const m of [a.material,b.material]){assert.ok(m.transparent);assert.equal(m.depthWrite,false);assert.ok(m.depthTest);}
    tickGuild(12.3);assert.equal(a.material.uniforms.clock.value,12.3);assert.equal(b.material.uniforms.clock,a.material.uniforms.clock);
   }
  }finally{for(const p of [l,h])for(const g of Object.values(p))disposeGuildHall(g);}
 }
});
test('detailed and distant actual guild hall layers retain their lamp ownership and active shaders',()=>{
 let n=0;
 for(const site of GUILD_SITES.filter(activeGuild)){
  const hi=buildGuildHall(site,false),far=buildGuildHall(site,false,true);
  const near=site.id==='range'?null:beginGuildInterior(site,false).step(Infinity);
  try{
   for(const [g,compact]of [[hi,false],[far,true],[near,false]]){if(!g)continue;const o=lights(g);if(!o)continue;n++;assert.equal(o.material.fragmentShader.includes('varying float oil'),!compact);assert.ok(o.geometry.attributes.position.count>0);}
  }finally{for(const g of [hi,far,near])if(g)disposeGuildHall(g);}
 }
 assert.ok(n>=9);
});
