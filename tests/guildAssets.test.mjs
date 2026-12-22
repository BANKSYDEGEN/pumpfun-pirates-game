import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
import {readFile} from 'node:fs/promises';
// Keep Squad Hall active here to test R0 alongside the guilds.
// harborArtEntry covers the default Golden Doubloon expansion.
globalThis.location=new URL('http://localhost/?guilds=1&club=0');
const T=await import('three');
const {loadHill}=await import('../js/island/hillStreet.js');
const {GUILD_SITES, guildLot}=await import('../js/island/guildSites.js');
const {createGuildRow}=await import('../js/island/guildRow.js');
globalThis.ProgressEvent??=class extends Event{constructor(t,o={}){super(t);Object.assign(this,o);}};
T.DefaultLoadingManager.setURLModifier(u=>/^assets\//.test(u)?'http://local.test/'+u:u);
let requests=[];
globalThis.fetch=async r=>{
 const u=typeof r==='string'?r:r.url;
 assert.match(u,/^http:\/\/local\.test\/assets\/island\/hill_/);
 requests.push(u);
 return new Response(await readFile(new URL('../'+u.slice(18),import.meta.url)));
};
for(const low of [true,false])test('Active Guild row omits redundant legacy armory downloads and owns door markers (Low='+low+')',async()=>{
 requests=[];
 const kit=await loadHill(low);
 assert.ok(kit);
 assert.ok(kit.lots.R0&&kit.lots.L6,'ordinary city assets retained');
 assert.ok(!requests.some(u=>/hill_(musket|sword)_shop/.test(u)));
 assert.deepEqual(requests,['http://local.test/assets/island/hill_big_shop'+(low?'_low':'')+'.glb']);
 assert.ok(!kit.lots.R2&&!kit.lots.R3);
 const root=new T.Group();const row=createGuildRow(root,low);
 for(const s of GUILD_SITES){
  if(s.empty)assert.ok(root.getObjectByName(s.empty),'new door '+s.empty);
  if(s.lot){
   const boxes=[],rects=[];
   assert.ok(guildLot(s.lot,[],(...args)=>boxes.push(args),rects),s.id);
   assert.ok(rects.length===1);
   if(s.id!=='pet')assert.ok(boxes.length>0);
  }
 }
});
