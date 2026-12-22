import './helpers/threeRegister.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.location = new URL('https://test.invalid/');
const T = await import('three');
const {loadHill,buildHill,HILL_PLACES} = await import('../js/island/hillStreet.js');
const {hillDoorProfile} = await import('../js/island/hillDoorDress.js');
const {isHillHouse,hillHouse} = await import('../js/island/townHouses.js');
const {guildLot} = await import('../js/island/guildSites.js');
const {TRADE_ROW_ON} = await import('../js/island/tradeConfig.js');
const {STOREFRONTS,HOUSES} = await import('../js/island/plazaTown.js');
const {OUTFIT_STORE} = await import('../js/island/outfitStore.js');
const plaza = await import('../js/island/plazaShops.js');
const casino = await import('../js/island/casino.js');
const requests = [];
globalThis.ProgressEvent ??= class extends Event { constructor(t,init){super(t);Object.assign(this,init);} };
T.DefaultLoadingManager.setURLModifier(u => new URL(u,location).href);
globalThis.fetch = async r => {
  const u = new URL(typeof r==='string' ? r : r.url);
  assert.equal(u.origin,location.origin);
  requests.push(u.pathname);
  return new Response(readFileSync(new URL('..'+u.pathname,import.meta.url)));
};
function survey(name,low) {
  const bytes = readFileSync(new URL('../assets/island/'+name+(low?'_low':'')+'.glb',import.meta.url));
  const data = JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
  return {nodes:data.nodes,roots:data.scenes[data.scene].nodes.map(id=>data.nodes[id])};
}

for (const low of [true,false]) test('Guild homes keep all surveyed doors, colliders, LODs and editor origins without old art, low='+low, async () => {
  const start = requests.length;
  const kit = await loadHill(low);
  assert.equal(requests.length,start);
  assert.ok(!kit.lots.R0, "the expanded Golden Doubloon occupies R0");
  const {nodes,roots} = survey('hill_street',low);
  HILL_PLACES.length = 0;
  for (const lot of roots) {
    const key = lot.name.slice(5);
    if (!isHillHouse(key)) {
      assert.ok(guildLot(key,[],()=>{},[]),key+' needs legacy shop');
      continue;
    }
    const marker = lot.children.map(id=>nodes[id]).find(n=>n.name===lot.extras.empty);
    assert.ok(!lot.translation && !lot.rotation && !lot.scale && !marker.rotation && !marker.scale);
    const {empty,colliders,lods,profile,home} = kit.lots[key];
    assert.equal(empty.name,marker.name);
    assert.deepEqual(empty.position.toArray(),marker.translation);
    const expected = hillDoorProfile(key,empty.position,JSON.parse(lot.extras.colliders));
    assert.deepEqual(profile,expected);
    assert.deepEqual(home,hillHouse(key,empty.position,expected.boxCenter));
    assert.deepEqual(colliders,[['b',home.offset,0,home.w+.6,home.d+.6]]);
    assert.deepEqual(lods.map(g=>g.name), (low?[1]:[0,1]).map(i=>lot.name+'_LOD'+i));
    for(const g of lods) assert.deepEqual(g.children[0].position.toArray(),[home.offset,empty.position.y-home.du*home.slope,0]);
    HILL_PLACES.push({key,m:new T.Matrix4().makeTranslation(12*HILL_PLACES.length,2,0)});
  }
  assert.equal(HILL_PLACES.length,16);
  const group = buildHill();
  for (const {key} of HILL_PLACES) {
    assert.ok(group.getObjectByName('hill_'+key).getObjectByName(kit.lots[key].empty.name));
    if (low) assert.ok(group.userData.editRanges['hill_'+key]?.length);
  }
  HILL_PLACES.length = 0;
});

test('default promenade loads active dock, battery and casino art once, without the retired shop pack',async()=>{
  assert.equal(TRADE_ROW_ON,true);
  for(const low of [true,false]) {
    const ids = survey('plaza_shops',low).roots.map(n=>n.name).sort();
    assert.deepEqual(ids,['house_e','ship_store','shop_clothes','shop_pets']);
    assert.ok(!HOUSES.some(h=>ids.includes(h.glb)));
    assert.ok(!STOREFRONTS.some(s=>ids.includes(s.id) && s.part!==OUTFIT_STORE.id));
  }
  const start = requests.length, pending = plaza.plazaShopsReady(true);
  assert.equal(plaza.plazaShopsReady(true),pending);
  await pending;
  assert.deepEqual(requests.slice(start).sort(),['battery','casino_hall','docks'].map(n=>'/assets/island/'+n+'_low.glb'));
  assert.ok(plaza.DOCKS_KIT.chunks.length && plaza.BATTERY_KIT.lods.length);
  assert.ok(casino.CASINO_KIT.lods.length && casino.clubPlaced());
});
