// Node 22.18+ or 24+. Run with node --test tests/legendaryMapSwords.test.mjs.
// Quantify the configured odds by exercising every per-mille roll of each
// selection gate. No Supabase credentials or live player data are used.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const source = read('supabase/functions/pvp/chest.ts');
const catalog = read('supabase/functions/pvp/invCatalog.ts');
const names = ['rusty', 'cutlass', 'rapier', 'bone'];
const keys = names.map(b => 'wpn:sword:' + b + ':legendary');

async function fixtures() {
  const dir = mkdtempSync(join(tmpdir(), 'pfp-blades-'));
  try {
    const load = (name, code) => {
      const path = join(dir, name);
      writeFileSync(path, code);
      return import(pathToFileURL(path).href);
    };
    await load('lib.ts', 'export const SHOP_ITEMS = {}, GEAR_SLOTS = {}, OWNER_MAIN = "dev:owner"; export const sellItem=()=>{};');
    const edge = await load('invCatalog.ts', catalog);
    const real = await load('chest.ts', source);
    // Preserve chestItems, pickW, luckyTable and all catalog data. Only swap
    // the random input for controlled samples. The independent cosmetics use
    // lib.ts, whose unrelated shop exports are stubbed above.
    const mock = source.replace('export function chestRoll(seed: string): number {',
      `export const rolls = {wpnt:999};
       export function chestRoll(seed: string) { return rolls[seed.split(':')[0]] ?? 0; }
       function unusedRoll(seed: string): number {`);
    assert.notEqual(mock, source);
    const gate = await load('gates.ts', mock);
    // Inventory action under isolated mocked auth/data; no credential handling.
    await load('accounts.ts','export const acctBump=()=>{};');
    await load('online.ts','export const onlineAction=()=>{};');
    await load('squad.ts','export const squadAction=()=>{}, SQUAD_ACTIONS=[];');
    await load('fishing.ts',read('supabase/functions/pvp/fishing.ts'));
    const inv=await load('inventory.ts',read('supabase/functions/pvp/inventory.ts'));
    return { real, edge, gate, inv };
  } finally {
    rmSync(dir, {recursive:true, force:true});
  }
}
const {real, edge, gate, inv} = await fixtures();

test('Map drops and the existing inventory and Antiques rows agree', () => {
  const sql = read('supabase/migrations/036_inventory.sql');
  assert.equal(catalog.slice(catalog.indexOf('\n') + 1), read('js/inventory/catalog.js'));
  for (const key of keys) {
    const item = edge.itemInfo(key);
    assert.equal(item?.kind, 'weapon');
    assert.equal(item.slot, 'sword');
    assert.equal(item.rarity, 'legendary');
    assert.equal(item.antiques, 5000);
    assert.ok(sql.includes("('" + key + "','antiques',5000)"), key);
  }
  assert.match(read('supabase/migrations/038_weapon_flags.sql'), /on_\s*=\s*true[^;]*'rare_weapon_drops'/i);
});

test('The same map, tier and state produce the same actual server roll', () => {
  for (const tier of ['common','rare','legendary']) {
    const found = new Set();
    for (let i=0; i<5000; ++i) {
      const id = 'synthetic-map-' + i;
      const items = real.chestItems(id, tier, false, true, false);
      assert.deepEqual(real.chestItems(id, tier, false, true, false), items);
      for (const row of items) if (keys.includes(row.item)) {
        assert.equal(row.qty, 1);
        found.add(row.item);
      }
    }
    if(tier==='legendary') assert.deepEqual(found, new Set(keys));
    if(tier!=='legendary') assert.equal(found.size, 0);
  }
});

for (const [tier, wish, expected, chances] of [
  ['common',false,0,null], ['common',true,0,null],
  ['rare',false,0,null], ['rare',true,0,null],
  ['legendary',false,37500,[500,150,500]], ['legendary',true,44820,[540,166,500]],
]) {
  test(tier + ' map' + (wish ? ' with Wish' : '') + ' · ' + expected / 10000 + '% nominal chance of any named blade', () => {
    const collect = (holder=false, enabled=true) => gate.chestItems('test', tier, holder, enabled, wish).filter(x => keys.includes(x.item));
    const counts = ['wpn','wpnt','wpns'].map(label => {
      const prev = gate.rolls[label];
      let total = 0;
      for (let i=0; i<1000; ++i) {
        gate.rolls[label] = i;
        total += collect().length;
      }
      gate.rolls[label] = prev;
      return total;
    });
    assert.deepEqual(counts, chances || [0,0,0]);
    // All three gates use independent roll labels on a 0..999 scale.
    assert.equal(counts.reduce((a,b) => a*b, 1) / 1000, expected);
    const awards = new Map(keys.map(k => [k,0]));
    for (let i=0; i<1000; ++i) {
      gate.rolls.wpnb = i;
      assert.deepEqual(collect(false,false), []);
      const rows = collect();
      assert.deepEqual(collect(true),rows); // Holder bonus applies only to valuables.
      assert.equal(rows.length, expected === 0 ? 0 : 1);
      for (const row of rows) {
        assert.equal(row.qty,1);
        awards.set(row.item, awards.get(row.item)+1);
      }
    }
    for (const n of awards.values()) assert.equal(n, expected === 0 ? 0 : 250);
  });
}


test('Former rare-map relic result becomes epic, with the same base and quantity', () => {
  gate.rolls.wpn=0; gate.rolls.wpnt=999; gate.rolls.wpns=0;
  for(let i=0;i<4;i++){
    gate.rolls.wpnb=i;
    const rare=gate.chestItems('sample','rare',false,true,false).filter(x=>x.item.startsWith('wpn:'));
    assert.deepEqual(rare,[{item:`wpn:sword:${names[i]}:epic`,qty:1}]);
  }
});
test('No owner kit grants named relics and the authoritative RPC locks the map before credit', () => {
  assert.match(read('supabase/functions/pvp/inventory.ts'), /WEAPON_TIERS\.filter\(t => !\(s === "sword" && t === "legendary"\)\)/);
  const sql = read('supabase/migrations/20261130201500_owner_rights.sql');
  const dig=sql.slice(sql.indexOf('FUNCTION public.pvp_map_dig_inv'),sql.indexOf('FUNCTION public.pvp_inv_owner_kit'));
  assert.match(dig,/select \* into m from pvp_maps where id = p_map for update;/);
  assert.match(dig,/m.player_id <> pid/);
  assert.match(dig,/m.dug_at is not null/);
  assert.match(dig,/m.spot <> p_spot/);
  assert.ok(dig.indexOf('update pvp_maps set dug_at')<dig.indexOf('perform pvp_inv_add'));
  assert.match(read('supabase/functions/pvp/index.ts'),/chestItems\(id, mr.tier, holder, !!rf\?\.on_, await wishLucky\(who.pid\), b.relicMuskets === true\)/);
});

test('All existing relic copies still equip normally, but unowned relics cannot be equipped through owner bypass', async()=>{
  assert.ok(inv.ownerKitItems().every(k=>!edge.isMapExclusiveRelic(k)));
  const all=keys.concat(edge.LEGENDARY_MUSKET_BASES.flatMap(b=>[16,17,18,19,20].map(lv=>edge.muskKeyAt(b,lv))));
  for(const item of all){
    assert.equal(edge.isMapExclusiveRelic(item),true);
    for(const owner of [false,true]) for(const owned of [false,true]){
      const writes=[];
      const data={from(table){if(table==='pvp_inv')return {select:()=>({eq:()=>({eq:()=>({limit:async()=>({data:owned?[{qty:1}]:[]})})})})};
       if(table==='pvp_inv_equip') return {upsert:async(row)=>{writes.push(row);return {error:null}}};throw new Error(table)}};
      const c={db:data,whoAmI:async()=>({pid:'dev:test',raw:'dev:test',wallet:null,owner}),json:(status,body)=>new Response(JSON.stringify(body),{status})};
      const response=await inv.inventoryAction(c,'inv_equip',{item});
      assert.equal(response.status,owned?200:409);
      assert.equal(writes.length,owned?1:0);
    }
  }
});
