// Read-only draft contract. Server is the only source of inventory and prices at transaction time.
import {pvpTierCost,pvpBootyUpgradeCost} from './config.js';
import {UPGRADES} from './upgrades.js';
export const PART_STANDS=Object.freeze([
 {category:'timber',label:'HULL TIMBER',x:-7.43,z:-3.18},
 {category:'canvas',label:'CANVAS & RIGGING',x:7.43,z:-3.18},
 {category:'fittings',label:'FITTINGS',x:-8.20,z:-1.06},
 {category:'yard',label:'YARD SUPPLIES',x:8.20,z:-1.06}
].map(Object.freeze));
const pairs=Object.freeze({
 hull:['timber:oak','timber:pegs'],armor:['fittings:ironplate','fittings:rivets'],
 sails:['canvas:cloth','canvas:thread'],rudder:['timber:rudderstock','fittings:hingepin'],
 cannons:['fittings:cannonmount','fittings:mountpin'],reload:['yard:tackle','yard:cord'],
 range:['yard:glass','yard:brassring']
});
const names=Object.freeze({
 'timber:oak':'Oak timber','timber:pegs':'Wooden pegs',
 'fittings:ironplate':'Iron plates','fittings:rivets':'Rivets',
 'canvas:cloth':'Sail canvas','canvas:thread':'Sail thread',
 'timber:rudderstock':'Rudder stock','fittings:hingepin':'Hinge pins',
 'fittings:cannonmount':'Cannon mounts','fittings:mountpin':'Mount pins',
 'yard:tackle':'Training tackle','yard:cord':'Training cord','yard:glass':'Optical glass','yard:brassring':'Brass rings'
});
export const PARTS=Object.freeze(Object.entries(pairs).flatMap(([track,skus])=>
 skus.map((sku,i)=>Object.freeze({track,sku,label:names[sku],category:sku.split(':')[0],price:i===0?50:5}))));
const validTier=(track,tier)=>UPGRADES.some(u=>u.id===track&&Number.isInteger(tier)&&tier>=1&&tier<=u.tiers.length);
function linesForCost(track,cost){
 return [{sku:pairs[track][0],qty:Math.floor(cost/50),price:50},{sku:pairs[track][1],qty:(cost%50)/5,price:5}].filter(r=>r.qty>0).map(r=>({...r,label:names[r.sku],category:r.sku.split(':')[0]}));
}
export function recipe(track,tier){
 // Historical material recipe and save valuation are intentionally unchanged.
 return validTier(track,tier)?linesForCost(track,pvpTierCost(tier-1)):[];
}
// Interim direct-Booty quote, not the future persistent-stock recipe.
// Decompose only the actual current Workshop price at the existing catalog
// unit values. The guard still rejects mismatched prices rather than hiding
// a difference by changing the live economy or the historical recipe.
export function supplyBundle(track,tier,cost){
 if(!validTier(track,tier)||cost!==pvpBootyUpgradeCost(tier-1))return null;
 const rows=linesForCost(track,cost);
 if(!Number.isSafeInteger(cost)||cost<=0||!rows.length||
    rows.some(r=>!Number.isSafeInteger(r.qty)||r.qty<=0)||
    rows.reduce((n,r)=>n+r.qty*r.price,0)!==cost)return null;
 return rows;
}
export function partsState(s){
 if(s?.ok!==true||typeof s.enabled!=='boolean')return null;
 if(s.enabled===false)return {enabled:false};
 if(s.enrolled!==true||!s.stock||typeof s.stock!=='object'||Array.isArray(s.stock))return null;
 const stock=Object.create(null);
 for(const p of PARTS){
  const qty=s.stock[p.sku]??0;
  if(!Number.isSafeInteger(qty)||qty<0||qty>10000)return null;
  stock[p.sku]=qty;
 }
 return {enabled:true,enrolled:true,stock};
}
export function partsOwned(s,sku){return s?.enabled===true&&s.enrolled===true?s.stock[sku]??0:null;}
