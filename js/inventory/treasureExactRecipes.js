// Activate only together with the exact server and client craft-only collection
// contract. Existing alternative jewelry recipes remain optional.
const gear=(id,input,output,label,detail)=>Object.freeze({id,input,cost:1,output,qty:1,label,detail,kind:'gear'});
export const TREASURE_EXACT_RECIPES=Object.freeze([
 gear('silver_ring_wear','val:silver_ring','gear:trim:treasure_silver_ring','Silver Ring','Unlock original finger jewelry · equip in Accessories'),
 gear('gem_ring_wear','val:gem_ring','gear:trim:treasure_gem_ring','Gold Gem Ring','Unlock original gemstone finger ring · equip in Accessories'),
 gear('jewel_necklace_wear','val:jewel_necklace','gear:trim:treasure_jewel_chain','Jewelled Necklace','Unlock original wearable gem necklace'),
 gear('idol_pendant','val:golden_idol','gear:trim:treasure_idol_pendant','Golden Idol Pendant','Legendary · exclusive forge-only cosmetic')
]);
