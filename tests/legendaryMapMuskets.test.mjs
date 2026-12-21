// Node 22.18+ / 24+. Run with node --test tests/legendaryMapMuskets.test.mjs.
// Run the actual Edge roll in isolation. No database or player account needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, writeFileSync, mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const read = p => readFileSync(new URL('../'+p, import.meta.url), 'utf8');
const keys = ['navy','blunder','dragoon','bone'].map(b => 'wpn:musket:relic_'+b+':legendary');
const ordinary = ['wpn:musket:dragoon:common','wpn:musket:bone:common'];
const chest = read('supabase/functions/pvp/chest.ts');
const catalog = read('supabase/functions/pvp/invCatalog.ts');

async function fixtures(){
  const dir = mkdtempSync(join(tmpdir(), 'pfp-muskets-'));
  const load = (file, source) => {
    const dest = join(dir,file);
    writeFileSync(dest,source);
    return import(pathToFileURL(dest).href);
  };
  try {
    // No cosmetic pool is needed for inventory rolls.
    await load('lib.ts', 'export const SHOP_ITEMS = {}, GEAR_SLOTS = {};');
    const edge = await load('invCatalog.ts',catalog);
    const real = await load('chest.ts',chest);
    // Swap only the per-mille inputs, preserving tier selection, Wish,
    // holder behavior, slot choice, quantity, base selection and stacking.
    const controlled = chest.replace('export function chestRoll(seed: string): number {',
      `export const rolls = {};
       export function chestRoll(seed: string) { return rolls[seed.split(':')[0]] ?? 0; }
       function unusedRoll(seed: string): number {`);
    assert.notEqual(controlled, chest);
    return {edge,real,gate:await load('gates.ts',controlled)};
  } finally { rmSync(dir,{recursive:true,force:true}); }
}
const {edge,real,gate} = await fixtures();

test('Every map musket resolves to an existing sellable LV 16 key and can still level to 20', () => {
  assert.equal(catalog.slice(catalog.indexOf('\n')+1), read('js/inventory/catalog.js'));
  const sql=read('supabase/migrations/20261221102936_legendary_relic_musket_prices.sql');
  assert.match(sql,/select pvp_musk_key\(b, lv\), 'antiques', 5000/);
  assert.match(sql,/generate_series\(16,20\)/);
  assert.ok(edge.TRADEABLE_SOURCES.includes('chest'));
  for (const key of keys) {
    const {base,level,kind,slot,rarity,antiques} = edge.itemInfo(key);
    assert.deepEqual({level,kind,slot,rarity,antiques},{level:16,kind:'weapon',slot:'musket',rarity:'legendary',antiques:5000});
    assert.equal(key,edge.muskKeyAt(base,16));
    for(let lv=16;lv<=20;lv++){
      const next=edge.muskKeyAt(base,lv);
      assert.ok(edge.KEY_RE.test(next));
      assert.equal(edge.muskLevelOf(next),lv);
      assert.equal(edge.itemInfo(next).rarity,'legendary');
      assert.equal(!!edge.muskLevelCost(lv),lv<20);
    }
  }
});

test('Seeded synthetic maps yield all four models and at most one weapon. Legendary muskets replace standard musket finds', () => {
  for(const tier of ['common','rare','legendary']){
    const found = new Set();
    for(let i=0;i<10000;i++){
      const seed='musket-map-'+i;
      const on=real.chestItems(seed,tier,false,true,false,true);
      assert.deepEqual(on,real.chestItems(seed,tier,false,true,false,true));
      const off=real.chestItems(seed,tier,false,false);
      const weapons=on.filter(v=>v.item.startsWith('wpn:'));
      assert.ok(weapons.length<=1);
      const prev=off.find(v=>v.item.startsWith('wpn:'));
      assert.equal(prev?.item.split(':')[1],weapons[0]?.item.split(':')[1]);
      if(!prev?.item.startsWith('wpn:musket:'))continue;
      assert.equal(prev.item,ordinary[real.chestRoll('wpnb:'+seed)%2]);
      assert.equal(weapons[0].qty,1);
      const item=weapons[0].item;
      if(keys.includes(item)){
        found.add(item);
        assert.deepEqual(on.map(v=>v.item===item?prev:v),off);
      } else assert.deepEqual(on,off);
    }
    assert.deepEqual(found,new Set(tier==='legendary'?keys:[]));
  }
});

for(const [tier,wish,expected] of [
  ['common',false,[0,0,0]],['common',true,[0,0,0]],
  ['rare',false,[0,0,0]],['rare',true,[0,0,0]],
  ['legendary',false,[500,150,500]],['legendary',true,[540,166,500]],
]){
  test(tier+' map'+(wish?' with Wish':'')+' · '+expected.reduce((a,b)=>a*b,1)/1e7+'% nominal chance across the four muskets',()=>{
    const r=gate.rolls;
    Object.assign(r,{wpn:0,wpnt:999,wpns:500,wpnb:0});
    const weapon=(enabled=true,holder=false)=>gate.chestItems('test',tier,holder,enabled,wish,true).find(v=>v.item.startsWith('wpn:'));
    const counts=['wpn','wpnt','wpns'].map(label=>{
      const prev=r[label];
      let n=0;
      for(let i=0;i<1000;i++) {
        r[label]=i;
        const row=weapon();
        if(keys.includes(row?.item)) n++;
        else if(row?.item.startsWith('wpn:musket:')) assert.equal(row.item,ordinary[0]);
      }
      r[label]=prev;
      return n;
    });
    assert.deepEqual(counts,expected);
    for(let i=0;i<1000;i++){
      r.wpnb=i;
      const usual={item:ordinary[i%2],qty:1};
      const result=tier!=='legendary'?usual:{item:keys[i%4],qty:1};
      assert.deepEqual(weapon(),result);
      assert.deepEqual(weapon(true,true),result);
      assert.deepEqual(weapon(false),usual);
    }
  });
}

test('Older clients get ordinary musket finds with rare weapon flags still on',()=>{for(let i=0;i<3000;i++){const items=real.chestItems('legacy-'+i,'legendary',false,true,true);assert.ok(!items.some(x=>edge.isLegendaryMusketRelic(x.item)));}});
