// Fixed, ordinary gameplay item uses. Food and rum never award currency.
export const FOOD_HP=Object.freeze({
 'fish:minnow':15,'fish:perch':20,'fish:snapper':25,'fish:eel':30,
 'fish:pike':35,'fish:carp':40,'fish:koi':45,'fish:leviathan':50,
 'isl:shore_crab':20,'isl:blue_claw_crab':30,'isl:spiny_king_crab':40,'isl:golden_emperor_crab':50
});
export const RUM_ARMOR=Object.freeze({'isl:cottage_spiced_rum':25,'isl:reserve_spiced_rum':40});
export const ARMOR_MAX=50;
export const foodHp=key=>Object.hasOwn(FOOD_HP,key)?FOOD_HP[key]:0;
export const rumArmor=key=>Object.hasOwn(RUM_ARMOR,key)?RUM_ARMOR[key]:0;
export const armorOf=st=>Number.isFinite(st.armor)?Math.min(ARMOR_MAX,Math.max(0,st.armor)):0;
export function healFood(st,maxHp,amount){
 if(!Number.isFinite(maxHp)||!Number.isFinite(st.hp)||st.down>0||st.hp<=0||st.hp>=maxHp||!Number.isInteger(amount)||amount<1||amount>50)return 0;
 const healed=Math.min(amount,maxHp-st.hp);
 st.hp+=healed;st.repT=0;st.repairing=false;return healed;
}
export function drinkRum(st,amount){
 if(!Number.isFinite(st.hp)||st.down>0||st.hp<=0||!Object.values(RUM_ARMOR).includes(amount))return 0;
 const before=armorOf(st), gained=Math.min(amount,ARMOR_MAX-before);
 st.armor=before+gained;return gained;
}
// Armor is ablative, not hull repair or health. Drowning and competitive modes
// bypass it, and any death forfeits it. Nonfatal restricted hits leave it intact.
export function damageCaptain(st,amount,{shield=true}={}){
 if(!Number.isFinite(amount)||amount<=0||!Number.isFinite(st.hp)||st.hp<=0)return {hpLost:0,armorSpent:0};
 const armor=armorOf(st),spent=shield?Math.min(armor,amount):0;
 const lost=Math.min(st.hp,amount-spent);
 st.hp-=lost;st.armor=st.hp>0?armor-spent:0;
 return {hpLost:lost,armorSpent:spent};
}
// Read-only backpack presentation. The receipt-backed use path still calls
// canEat at the point of consumption and validates the original receipt.
export function consumableStatus(key,{same=false,ordinary=false,grounded=false,rumAllowed=false,hp=0,maxHp=100,armor=0}={}){
 const rum=rumArmor(key),amount=rum||foodHp(key),unit=rum?'armor':'HP';
 if(!amount)return {ready:false,amount:0,unit,reason:'Not a consumable.'};
 if(!same)return {ready:false,amount,unit,reason:'Available to a living captain in Harbor.'};
 if(!ordinary)return {ready:false,amount,unit,reason:'Unavailable during events or restricted modes.'};
 if(!grounded)return {ready:false,amount,unit,reason:'Step onto land before using this item.'};
 if(rum&&!rumAllowed)return {ready:false,amount,unit,reason:'Armor is inactive in this area.'};
 const missing=rum?ARMOR_MAX-armorOf({armor}):maxHp-hp;
 if(!Number.isFinite(missing)||missing<=0)return {ready:false,amount,unit,reason:rum?'Armor is already full.':'Health is already full.'};
 return {ready:true,amount,unit,gain:Math.min(amount,missing),reason:''};
}
export const displayGain=n=>Number.isFinite(n)?String(Math.round(n*10)/10):'0';
// One pending request per living captain. A timeout retries the same id,
// never consumes a second item. Lost life or identity cannot receive healing.
export function createFoodUse({capture,call,uuid=()=>crypto.randomUUID()}){
 let pending=null,busy=false;
 function current(){
  if(pending&&!pending.life.same())pending=null;
  return pending;
 }
 async function use(key){
  if(busy)return {ok:false,error:'busy'};
  let p=current();
  if(p&&key&&p.key!==key)return {ok:false,error:'recover meal first'};
  if(p&&!p.life.canEat(p.key))return {ok:false,error:'return to land to recover meal'};
  if(!p){
   if(!foodHp(key)&&!rumArmor(key))return {ok:false,error:'not food'};
   const life=capture();if(!life?.canEat(key))return {ok:false,error:'captain cannot consume this item here'};
   p=pending={key,life,requestId:uuid()};
  }
  busy=true;
  try{
   const r=await call({item:p.key,requestId:p.requestId});
   if(!p.life.same()){pending=null;return {ok:false,error:'life changed'};}
   if(r?.terminal===true&&r.ok!==true&&r.requestId===p.requestId){pending=null;return r;}
   if(r?.ok!==true||r.item!==p.key||r.requestId!==p.requestId)return {ok:false,error:'meal unconfirmed'};
   const rum=rumArmor(p.key);
   if(rum?(r.effect!=='armor'||r.armor!==rum):(r.effect!==undefined&&r.effect!=='hp'||r.hp!==foodHp(p.key)))return {ok:false,error:'meal unconfirmed'};
   pending=null;
   return rum?{ok:true,armored:p.life.apply(r.armor,p.key)}:{ok:true,healed:p.life.apply(r.hp,p.key)};
  }catch{return {ok:false,error:'meal unconfirmed'};}
  finally{busy=false;}
 }
 return {use,pending:()=>current()?.key||null,canEat:key=>!!capture()?.canEat(key),preview:key=>{const life=capture();return life?.preview?.(key)||null}};
}
