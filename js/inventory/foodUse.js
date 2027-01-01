// Fixed, ordinary gameplay item uses. Food never awards currency.
export const FOOD_HP=Object.freeze({
 'fish:minnow':15,'fish:perch':20,'fish:snapper':25,'fish:eel':30,
 'fish:pike':35,'fish:carp':40,'fish:koi':45,'fish:leviathan':50,
 'isl:shore_crab':20,'isl:blue_claw_crab':30,'isl:spiny_king_crab':40,'isl:golden_emperor_crab':50
});
export const foodHp=key=>Object.hasOwn(FOOD_HP,key)?FOOD_HP[key]:0;
export function healFood(st,maxHp,amount){
 if(!Number.isFinite(maxHp)||!Number.isFinite(st.hp)||st.down>0||st.hp<=0||st.hp>=maxHp||!Number.isInteger(amount)||amount<1||amount>50)return 0;
 const healed=Math.min(amount,maxHp-st.hp);
 st.hp+=healed;st.repT=0;st.repairing=false;return healed;
}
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
  if(p&&!p.life.canEat())return {ok:false,error:'return to land to recover meal'};
  if(!p){
   if(!foodHp(key))return {ok:false,error:'not food'};
   const life=capture();if(!life?.canEat())return {ok:false,error:'need injured captain on land'};
   p=pending={key,life,requestId:uuid()};
  }
  busy=true;
  try{
   const r=await call({item:p.key,requestId:p.requestId});
   if(!p.life.same()){pending=null;return {ok:false,error:'life changed'};}
   if(r?.terminal===true&&r.ok!==true&&r.requestId===p.requestId){pending=null;return r;}
   if(r?.ok!==true||r.item!==p.key||r.requestId!==p.requestId||r.hp!==foodHp(p.key))return {ok:false,error:'meal unconfirmed'};
   pending=null;
   return {ok:true,healed:p.life.apply(r.hp)};
  }catch{return {ok:false,error:'meal unconfirmed'};}
  finally{busy=false;}
 }
 return {use,pending:()=>current()?.key||null,canEat:()=>!!capture()?.canEat()};
}
