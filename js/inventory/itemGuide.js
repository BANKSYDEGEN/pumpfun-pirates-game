// Plain text for the inspector and search. Never quote a player name, listing
// or unknown key here. A guide describes a use, not permission to perform it.
import { FISH, FISH_CM, IDOL_SHARDS, VALUABLES, MUSKET_FIND_MODELS, MUSKET_SHOP_MODELS } from './catalog.js';
import { relicForKey } from '../legendary/collection.js';
import { musketForKey } from '../legendary/firearms.js';
import { PARROT_UNLOCKS } from './parrotUpgrade.js';
import { FORGE_RECIPES } from './forgeRecipes.js';
import { foodHp, rumArmor, ARMOR_MAX } from './foodUse.js';
import { SHIP_SUPPLY_ITEMS, pairs, names } from '../shipSupplyItems.js';
import { UPGRADES } from '../upgrades.js';

const guide = (effect, tip, ...tags) => ({ effect, tip, tags });
function catalogId(table, item, info) {
  const id = typeof item.key === 'string' ? item.key.split(':')[1] : null;
  return id && Object.hasOwn(table, id) ? id : Object.keys(table).find(k => table[k].name === info.name);
}
const trader = 'Treasure Trader';
const market = 'Fish Market';
const works = 'Gallows Rum Works';
const smithy = 'Blacksmith';
const forgeRows = key => FORGE_RECIPES.filter(r => r.input === key);
function forgeHint(key) {
  const rows=forgeRows(key);
  if(!rows.length)return '';
  // One description from the same immutable recipe catalog the forge uses.
  // A quantity is a cost per recipe, not a promise of ownership or a grant.
  return 'At the Blacksmith: '+rows.map(r=>r.cost+' for '+(r.kind==='stock'&&r.qty>1?r.qty+' × ':'')+r.label).join('; ')+'.';
}
function supplyGuide(item,info){
  const key=typeof item?.key==='string'&&Object.hasOwn(SHIP_SUPPLY_ITEMS,item.key)?item.key:Object.keys(SHIP_SUPPLY_ITEMS).find(k=>SHIP_SUPPLY_ITEMS[k].sku===info.sku);
  const row=SHIP_SUPPLY_ITEMS[key];if(!row)return null;
  const track=UPGRADES.find(x=>x.id===row.track);
  const other=pairs[row.track]?.find(sku=>sku!==row.sku);
  const crafted=FORGE_RECIPES.some(r=>r.kind==='stock'&&r.output===key);
  return guide('Ship upgrade supply: '+(track?.name||row.track)+'. Install at your own berth in Work on Ship → Supplies.',
    'Pair with '+names[other]+'. Buy at the Ship Shop rack or find in treasure chests'+(crafted?'; this material can also be crafted at the Blacksmith.':'.'),
    'Ship Shop','berth','supplies','upgrade',row.track,...(crafted?[smithy,'forge']:[]));
}

const fishTips = {
  minnow: 'Wait for the float to dip at Grandpa Gill’s dock before you hook it.',
  perch: 'Ask Grandpa Gill about your biggest catch in the lagoon journal.',
  snapper: 'Reel when the marker crosses the green band.',
  eel: 'The Fish Market pays the same for every spotted eel, whatever its length.',
  pike: 'Watch the moving marker. Three missed pulls can snap your line.',
  carp: 'Check your catch card for a new length record at Gill’s dock.',
  koi: 'The green band drifts during the fight. Follow it between pulls.',
  leviathan: 'Time six pulls inside the moving green band to land another.'
};

// Sources are possible finds, not claims about how this particular copy arrived.
const finds = {
  silver_ring: ['A silver band hidden in common chests.', 'Search the jungle ruins for a fresh chance each day.', 'jewelry'],
  river_pearl: ['A pearl from Gill’s Lagoon.', 'Try your luck fishing at Gill’s dock.', 'fishing'],
  gold_bar: ['A solid ingot from a common or rare chest.', 'Trade the bar to turn it into spendable Booty.', 'bullion'],
  pearl_necklace: ['A strand of pearls from a common or rare chest.', 'Jungle ruin chests can hold one too.', 'jewelry'],
  ruby: ['A red gem that can turn up in any tier of treasure chest.', 'Check the jungle ruin chests again tomorrow.', 'gem'],
  gem_ring: ['A gold band set with a precious stone.', 'Look for one in rare and legendary chests.', 'jewelry'],
  diamond: ['A gem from rare and legendary chests.', 'Stash it in your cottage before risking a fight.', 'gem'],
  jewel_necklace: ['A jewelled chain from rare and legendary chests.', 'Visit the Treasure Trader before your next battle.', 'jewelry'],
  crown_jewel: ['A royal gem hidden in legendary chests.', 'Take it straight to the Treasure Trader or stash it before a fight.', 'gem'],
  golden_idol: [`Forged from ${IDOL_SHARDS} shards at the Skull Cave altar.`, 'The finished idol stays with you if you fall in battle.', 'relic', 'shards']
};

const attachment = {
  stock: ['Softens recoil and tightens shot spread.', 'Fit the stock to keep your sights steadier between shots.'],
  scope: ['Magnifies your view while aiming and tightens shot spread.', 'Use the scope to line up distant targets.'],
  bayonet: ['Adds damage to point-blank shots against pirates.', 'Close the gap before you fire. The bonus applies within 2.2 m.'],
  horn: ['Shortens the time between musket shots.', 'Fit the horn before entering a prolonged firefight.']
};

function islandGuide(info) {
  switch (info.src) {
    case 'plot':
      return guide('Two cane and one spice make two bottles of Reserve rum.',
        info.id === 'island_cane' ? 'Bring your cottage harvest to Gallows Rum Works.' : 'Save the extra spice from each cottage harvest for your next batch.',
        works, 'garden', 'ingredient', 'cottage', 'brew', trader);
    case 'still':
      return guide(info.id === 'reserve_spiced_rum' ? 'Brewed from homegrown cane and spices at Gallows Rum Works.' : 'Brewed from ready-made mash at Gallows Rum Works.',
        'Drink one on land for '+rumArmor('isl:'+info.id)+' captain armor (cap '+ARMOR_MAX+'), or sell at Harbor Rum Imports or Gilded Kraken.',
        works, 'bottle', 'Harbor Rum Imports', 'Hill Street', trader);
    case 'crab':
      return guide('A catch from the pots south of Cannon Headland.',
        'Eat from your backpack to restore up to '+foodHp('isl:'+info.id)+' HP, or sell at the Fish Market. Set up to three pots at once.',
        market, 'crab pot', 'shore', 'shellfish');
    case 'mine':
      return guide(info.id === 'refined_saltpeter' ? 'Look for pale saltpeter veins in Dead Man’s Cave.' :
        info.id === 'iron_ore' ? 'Look for rust-colored iron veins in Dead Man’s Cave.' : 'Look for golden veins in Dead Man’s Cave.',
        forgeHint('isl:'+info.id)+' Empty veins replenish over time.',
        trader, smithy, 'forge', 'mining', 'ore', 'cave');
    case 'dive':
      return info.id === 'barnacled_doubloons'
        ? guide('Salvaged coins from submerged chests. Sell or use as forge material.', forgeHint('isl:'+info.id), trader, smithy, 'forge', 'diving', 'shipwreck', 'salvage')
        : guide('A diving find from a clam bed or sunken chest. Sell or use as forge material.',
          forgeHint('isl:'+info.id),
          trader, smithy, 'forge', 'diving', 'clam', 'shipwreck', 'salvage');
    default: return guide('', '');
  }
}

function weaponGuide(info) {
  if (info.slot === 'sword') {
    return guide('A close-range blade that strikes in an arc.',
      info.rarity === 'common' ? 'Face your target as the blade lands.' : 'Rare and legendary treasure chests can hold higher-tier blades.',
      'sword', 'blade', 'melee', 'combat');
  }
  if (info.slot === 'musket') {
    const found = MUSKET_FIND_MODELS.includes(info.base);
    const source = found ? 'Find this musket at level 1 in buried treasure.' :
      MUSKET_SHOP_MODELS.includes(info.base) ? 'Available at level 1 from the Musket Shop.' : 'A firearm for ranged combat.';
    return guide(source, 'Each musket keeps its own level. Check its fittings before giving it away.',
      'musket', 'ranged', 'gun', 'combat', found ? 'chest' : 'firearm');
  }
  return guide('', '');
}

// Prefer the full slot so a split stack still reports total shard progress.
// Catalog-only callers lack the key on fish and valuables, so resolve by name.
export function itemGuide(item) {
  const info = item?.info ?? item;
  switch (info?.kind) {
    case 'fish': {
      const id = catalogId(FISH, item, info), range = FISH_CM[id];
      return guide(range ? `Species length ranges from ${range[0]} to ${range[1]} cm. Eat to restore up to ${foodHp('fish:'+id)} HP or sell at the Fish Market.` : 'Eat to heal or sell at the Fish Market.',
        fishTips[id] || 'Cast from Grandpa Gill’s dock.', market, 'fishing', 'lagoon', 'journal');
    }
    case 'valuable': {
      const id = catalogId(VALUABLES, item, info);
      if (id === 'idol_shard') {
        const have = Number.isSafeInteger(item.qty) && item.qty > 0 ? item.qty : 0;
        const left = IDOL_SHARDS - have;
        const tip = left <= 0 ? 'You have enough for a Golden Idol.' : have
          ? `Collect ${left} more. Five shards appear in new spots daily.` : 'Find five around the island each day or earn them on quests.';
        return guide(`Bring ${IDOL_SHARDS} shards to the Skull Cave altar to forge a Golden Idol.`, tip, trader, 'quest', 'forge', 'altar');
      }
      const known=finds[id], key='val:'+id, recipes=forgeHint(key);
      if(known&&recipes)return guide(known[0]+' Sell or use as forge material.',recipes,...known.slice(2),trader,smithy,'forge','treasure');
      return guide(...(known || ['A valuable for the Treasure Trader.', '']), trader, 'treasure');
    }
    case 'island': return islandGuide(info);
    case 'weapon': {
      const piece=relicForKey(item.key)||musketForKey(item.key);
      return piece?guide(piece.tale,'Dig at the X on a legendary chart for a chance to find this relic.',
        'relic',info.slot==='musket'?'legendary musket':'legendary sword','map',info.slot==='musket'?'gun':'blade',piece.type,piece.metal,piece.gem,info.base):weaponGuide(info);
    }
    case 'part':
      return supplyGuide(item,info)||guide('Spend parts to raise a musket to a new rarity.',
        'Earn parts from eligible Pilly patrols, naval sinks, Horde and Storm Hunt runs, deep wrecks, story missions, daily contracts, fishing, buried treasure and salvaging spare muskets.',
        'musket', 'upgrade', 'salvage', 'pilly', 'ship', 'wreck', 'mission', 'fishing', 'contract', 'horde', 'storm hunt', 'treasure');
    case 'gunacc':
      return guide(...(Object.hasOwn(attachment, info.acc) ? attachment[info.acc] : ['A fitting for your musket.', '']),
        'attachment', 'musket', 'Musket Shop');
    case 'map':
      return guide(item.map?.spot === 'cave' ? 'The X leads to Skull Cave beneath Skull Peak.' : 'The stamped X marks the exact dig site.',
        'Turn on the chart compass, then follow the bearing on foot to dig.', 'treasure', 'map', 'chart', 'compass', 'dig');
    case 'parrot': {
      const next = PARROT_UNLOCKS.find(([lv]) => lv > (info.lv ?? 0));
      return guide(next ? `Unlock ${next[1].toLowerCase()} plumage at level ${next[0]}.` : 'All plumage colors unlocked.',
        'Name your bird and change its color at the cage inside your ship.', 'pet', 'bird', 'companion', 'treat', 'cage');
    }
    case 'dup':
      return guide('A spare copy of gear you already own.',
        'Selling the spare leaves your original unlocked.', 'cosmetic', 'duplicate', 'wardrobe', trader);
    default: return guide('', '');
  }
}
