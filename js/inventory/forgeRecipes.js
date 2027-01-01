import {TREASURE_EXACT_RECIPES} from './treasureExactRecipes.js';
import {TREASURE_FORGE_RECIPES,TREASURE_FORGE_INPUTS} from './treasureForgeRecipes.js';
// Completely in-game material exchange. No currency, wallet or ammunition
// meters. All actual recipes are revalidated against the server's fixed list.
const recipe=(id,input,cost,output,qty,label,detail,kind='stock')=>Object.freeze({id,input,cost,output,qty,label,detail,kind});
export const FORGE_RECIPES=Object.freeze([
 recipe('iron_plate','isl:iron_ore',1,'val:ship_ironplate',1,'Iron plates','Armor materials · own berth workshop'),
 recipe('iron_rivets','isl:iron_ore',1,'val:ship_rivets',6,'Rivets','Armor materials · own berth workshop'),
 recipe('iron_pins','isl:iron_ore',1,'val:ship_hingepin',6,'Hinge pins','Rudder materials · own berth workshop'),
 recipe('iron_mount','isl:iron_ore',1,'val:ship_cannonmount',1,'Cannon mounts','Ship upgrade stock · own berth workshop'),
 recipe('iron_mountpins','isl:iron_ore',1,'val:ship_mountpin',6,'Mount pins','Ship upgrade stock · own berth workshop'),
 recipe('iron_parts','isl:iron_ore',1,'val:musket_parts',1,'Musket Parts','Use existing Musket Shop upgrades'),
 recipe('powder_yard','isl:refined_saltpeter',1,'val:ship_tackle',1,'Training tackle','Powder house requisition · reload upgrade stock'),
 recipe('powder_parts','isl:refined_saltpeter',1,'val:musket_parts',1,'Musket Parts','Powder house requisition · upgrade stock, not ammunition'),
 recipe('gold_hoops','isl:cave_gold_nugget',1,'gear:ears:earring_hoop',1,'Gold hoops','Unlock · equip at Accessories Store','gear'),
 recipe('gold_double','isl:cave_gold_nugget',2,'gear:ears:earring_double',1,'Double gold earrings','Unlock · equip at Accessories Store','gear'),
 recipe('gold_hook','isl:cave_gold_nugget',9,'gear:hook:hook_gold',1,'Gold hook','Unlock · equip at Accessories Store','gear'),
 recipe('gold_flag','isl:cave_gold_nugget',25,'gear:flag:flag_gold',1,'Golden skull flag','Unlock · equip at your ship wardrobe','gear'),
 ...TREASURE_FORGE_RECIPES, ...TREASURE_EXACT_RECIPES
]);
export const FORGE_INPUTS=Object.freeze({
 'isl:iron_ore':'Iron Ore','isl:refined_saltpeter':'Refined Saltpeter','isl:cave_gold_nugget':'Cave Gold Nugget',...TREASURE_FORGE_INPUTS
});
export const FORGE_IDS=Object.freeze(FORGE_RECIPES.map(r=>r.id));
export function forgeRecipe(id){return FORGE_RECIPES.find(r=>r.id===id)||null;}
export function forgeBatch(r,n){return !!r&&Number.isInteger(n)&&n>=1&&n<=(r.kind==='gear'?1:99);}
export function readForgeState(s){
 const base=FORGE_RECIPES.length-TREASURE_EXACT_RECIPES.length;
 const advertised=s?.recipes?.length===base?FORGE_RECIPES.slice(0,base):FORGE_RECIPES;
 if(s?.ok!==true||!Array.isArray(s.recipes)||s.recipes.length!==advertised.length||!s.stock||!s.held||!s.gear||typeof s.owner!=='boolean')return null;
 for(const r of advertised){const v=s.recipes.find(x=>x.id===r.id);
  if(!v||v.input!==r.input||v.cost!==r.cost||v.output!==r.output||v.qty!==r.qty||v.kind!==r.kind)return null;
  if(r.kind==='gear'&&typeof s.gear[r.output]!=='boolean')return null;
 }
 for(const k of Object.keys(FORGE_INPUTS))if(!Number.isSafeInteger(s.stock[k])||s.stock[k]<0)return null;
 for(const r of advertised)if(r.kind==='stock'&&(!Number.isSafeInteger(s.held[r.output])||s.held[r.output]<0))return null;
 return {recipeIds:advertised.map(r=>r.id),stock:{...s.stock},held:{...s.held},gear:{...s.gear},owner:s.owner};
}
export function validForgeReceipt(r,p){
 const c=forgeRecipe(p?.recipe);
 return !!c&&r?.ok===true&&r.requestId===p.requestId&&r.recipe===p.recipe&&r.batches===p.batches&&r.input===c.input&&r.spent===p.batches*c.cost&&r.output===c.output&&r.qty===p.batches*c.qty&&r.kind===c.kind&&typeof r.retry==='boolean';
}
