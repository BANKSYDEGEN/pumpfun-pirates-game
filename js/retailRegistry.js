// One reusable registry for physical retail. Existing gear, skin and weapon
// catalog IDs/prices are retained; stackable materials use the ordinary bag.
import {PARTS,PART_STANDS} from './shipPartsCatalog.js';
import {SKIN_ITEMS,GEAR_ITEMS,CREW_ITEMS,WEAPON_ITEMS,VENDORS,gearKey} from './shopCatalog.js';
export const supplyItemKey=sku=>'val:ship_'+sku.split(':')[1];
const entries=[
 ...SKIN_ITEMS.map(it=>({id:'skin:'+it.id,kind:'skin',key:it.id,label:it.name,price:it.price,stack:false})),
 ...[...GEAR_ITEMS,...CREW_ITEMS,...WEAPON_ITEMS].map(it=>({id:'gear:'+gearKey(it),kind:'gear',key:gearKey(it),label:it.label,price:it.price,slot:it.slot,stack:false,preview:it.soon===true||it.findOnly===true})),
 ...PARTS.map(it=>({id:supplyItemKey(it.sku),kind:'inventory',key:it.sku,label:it.label,price:it.price,track:it.track,stack:true,category:it.category}))
];
export const RETAIL_ITEMS=Object.freeze(Object.fromEntries(entries.map(it=>[it.id,Object.freeze(it)])));
const legacy=Object.entries(VENDORS).map(([id,shop])=>{
 const slots=new Set([...shop.slots,...(shop.shoeSlots||[])]);
 const items=Object.values(RETAIL_ITEMS).filter(it=>it.kind==='skin'?shop.tabs.includes('skins'):it.kind==='gear'&&slots.has(it.slot)).map(it=>it.id);
 return {id,label:shop.name,location:{kind:'existing_vendor',vendor:id},items,mode:shop.tabs.every(t=>t==='wardrobe')?'wardrobe':'retail'};
});
const racks=PART_STANDS.map(s=>({id:'ship_parts_'+s.category,label:s.label,location:{kind:'relative',building:'ship_store',x:s.x,z:s.z,r:.85,yReach:.65},items:PARTS.filter(p=>p.category===s.category).map(p=>supplyItemKey(p.sku)),mode:'retail'}));
export const RETAIL_SHOPS=Object.freeze(Object.fromEntries([...legacy,...racks].map(s=>[s.id,Object.freeze({...s,location:Object.freeze(s.location),items:Object.freeze(s.items)})])));
export function shopStock(id){const shop=RETAIL_SHOPS[id];return shop?shop.items.map(key=>RETAIL_ITEMS[key]):[];}
export function retailQuote(shop,id,qty,price){
 const s=RETAIL_SHOPS[shop],it=RETAIL_ITEMS[id];
 if(s?.mode!=='retail'||!s.items.includes(id)||!it||it.preview||!Number.isSafeInteger(qty)||qty<1||qty>(it.stack?9999:1)||!Number.isSafeInteger(price)||price!==it.price||price<0)return null;
 return {shop,id,qty,unitPrice:price,total:qty*price,item:it};
}
// All initial shops use the same checkout entry. Their existing authorized
// adapters remain server-controlled. No local gold or inventory mutation.
export async function retailCheckout({shop,id,qty=1,price,confirm=false,dynamicRow=null},routes){
 if(confirm!==true)return {ok:false,error:'confirmation_required'};
 let quote=retailQuote(shop,id,qty,price);
 // Server-delivered collection items are not in the static catalog. The
 // calling shop must supply its current displayed row; the existing gear
 // provider then rechecks the authoritative collection price and ownership.
 if(!quote&&dynamicRow?.it?.collection===true&&dynamicRow.kind==='gear'&&id==='gear:'+dynamicRow.key&&qty===1&&dynamicRow.it.price===price&&Number.isSafeInteger(price)&&price>=0&&RETAIL_SHOPS[shop]?.mode==='retail')
  quote={shop,id,qty,unitPrice:price,total:price,item:{kind:'gear',key:dynamicRow.key}};
 if(!quote)return {ok:false,error:'not_for_sale'};
 const route=routes[quote.item.kind];if(typeof route!=='function')return {ok:false,error:'checkout_unavailable'};
 return route(quote);
}
export function physicalRetailCounters({building,origin,toHarbor,floorY}){
 return Object.values(RETAIL_SHOPS).filter(s=>s.location.kind==='relative'&&s.location.building===building).map(s=>{
  const l=s.location,[x,z]=toHarbor(origin.x+l.x,origin.z+l.z);
  return {id:s.id,kind:'retail',shop:s.id,x,z,r:l.r,label:s.label+' · BUY SUPPLIES',scopeFloor:floorY,yReach:l.yReach,mapHidden:true};
 });
}
