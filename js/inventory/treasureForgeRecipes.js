// Fixed normal-game recipes. These are trades for actual, existing gear
// entitlements, not currency payouts. Reforging treasure is optional;
// original NPC sales and existing shard -> idol ritual remain untouched.
const gear=(id,input,cost,output,label,detail)=>Object.freeze({id,input,cost,output,qty:1,label,detail,kind:'gear'});
export const TREASURE_FORGE_RECIPES=Object.freeze([
  gear('sea_pearl_chain','isl:sea_pearl',9,'gear:trim:privateer_chain','Pearl Chain','Pearl necklace · equip at Accessories'),
  gear('sea_pearl_mermaid','isl:sea_pearl',38,'gear:figure:fig_mermaid','Mermaid Figurehead','Ship decoration · equip at your ship wardrobe'),
  gear('river_pearl_head','val:river_pearl',5,'gear:hat:privateer_headdress','Pearl Headdress','Pearl headwear · equip at Accessories'),
  gear('river_pearl_mermaid','val:river_pearl',9,'gear:figure:fig_mermaid','Mermaid Figurehead','Ship decoration · equip at your ship wardrobe'),
  gear('black_pearl_chain','isl:black_pearl',3,'gear:trim:privateer_chain','Pearl Chain','Pearl necklace · equip at Accessories'),
  gear('black_pearl_kraken','isl:black_pearl',18,'gear:figure:fig_kraken','Kraken Figurehead','Ship decoration · equip at your ship wardrobe'),
  gear('ruby_crown','val:ruby',7,'gear:hat:crown','Pirate King Crown','Re-set rubies · equip at Accessories'),
  gear('diamond_grill','val:diamond',2,'gear:teeth:grill_diamond','Diamond Grill','Diamond jewelry · equip at Accessories'),
  gear('crown_jewel_imperial','val:crown_jewel',5,'gear:hat:crown_imperial','Imperial Crown','Royal jewelry · equip at Accessories'),
  gear('bar_golden_flag','val:gold_bar',7,'gear:flag:flag_gold','Golden Skull Flag','Ship decoration · equip at your ship wardrobe'),
  gear('bar_golden_lion','val:gold_bar',14,'gear:figure:fig_lion','Golden Lion Figurehead','Ship decoration · equip at your ship wardrobe'),
  gear('bar_gold_hook','val:gold_bar',2,'gear:hook:hook_gold','Gold Hook','Gold fitting · equip at Accessories'),
  gear('bar_gold_grill','val:gold_bar',1,'gear:teeth:grill_gold','Gold Grill','Gold jewelry · equip at Accessories'),
  gear('silver_ring_hoops','val:silver_ring',1,'gear:ears:earring_double','Double Hoops','Recast ring into earrings · equip at Accessories'),
  gear('gem_ring_headdress','val:gem_ring',1,'gear:hat:privateer_headdress','Pearl Headdress','Re-set gemstone · equip at Accessories'),
  gear('pearl_necklace_chain','val:pearl_necklace',1,'gear:trim:privateer_chain','Pearl Chain','Turn found necklace into wearable jewelry'),
  gear('jewel_necklace_chain','val:jewel_necklace',1,'gear:trim:privateer_chain','Pearl Chain','Refashion found necklace into wearable jewelry'),
  gear('jewel_necklace_crown','val:jewel_necklace',4,'gear:hat:crown','Pirate King Crown','Re-set necklace jewels · equip at Accessories'),
  gear('doubloons_flag','isl:barnacled_doubloons',32,'gear:flag:flag_gold','Golden Skull Flag','Recast salvage coins · equip at your ship wardrobe'),
  gear('idol_imperial','val:golden_idol',1,'gear:hat:crown_imperial','Imperial Crown','Hand over the finished idol for royal jewelry')
]);
export const TREASURE_FORGE_INPUTS=Object.freeze({
 'isl:sea_pearl':'Sea Pearl','val:river_pearl':'River Pearl','isl:black_pearl':'Black Pearl',
 'val:ruby':'Ruby','val:diamond':'Diamond','val:crown_jewel':'Royal Crown Jewel',
 'val:gold_bar':'Gold Bar','val:silver_ring':'Silver Ring','val:gem_ring':'Gold Ring w/ Gem',
 'val:pearl_necklace':'Pearl Necklace','val:jewel_necklace':'Jewelled Necklace',
 'isl:barnacled_doubloons':'Barnacled Doubloons','val:golden_idol':'Golden Idol'
});
