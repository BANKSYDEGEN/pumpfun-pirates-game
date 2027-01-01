// Separate server-owned captain preference; deliberately never a profile gear
// slot, collection catalog item, inventory writer, or legacy wire digit.
export const ACCESSORY_ROWS=Object.freeze([
 {id:'treasure_silver_ring',slot:'ring',label:'Silver ring',piece:4},
 {id:'treasure_gem_ring',slot:'ring',label:'Gem ring',piece:5},
 {id:'treasure_jewel_chain',slot:'necklace',label:'Jeweled necklace',piece:6},
 {id:'treasure_idol_pendant',slot:'necklace',label:'Golden Idol pendant',piece:7},
].map(Object.freeze));
const NONE=Object.freeze({ring:'none',necklace:'none'});
const ids=ACCESSORY_ROWS.map(r=>r.id);
export const accessoryChoice=(slot,id)=>id==='none'||ACCESSORY_ROWS.some(r=>r.slot===slot&&r.id===id);
export function parseAccessoryState(r){
 if(r?.ok!==true)return null;
 if(r.enabled===false)return {enabled:false,equipped:{...NONE},owned:[]};
 if(r.enabled!==true||r.protocol!=='treasure_accessories_v1'||typeof r.scope!=='string'||!/^(wallet:[1-9A-HJ-NP-Za-km-z]{32,44}|dev:[0-9a-f]{24})$/.test(r.scope)||!Array.isArray(r.owned)||r.owned.length>4||new Set(r.owned).size!==r.owned.length||!r.owned.every(x=>ids.includes(x)))return null;
 for(const slot of ['ring','necklace'])if(!accessoryChoice(slot,r.equipped?.[slot])||r.equipped[slot]!=='none'&&!r.owned.includes(r.equipped[slot]))return null;
 return {enabled:true,scope:r.scope,owned:r.owned.slice(),equipped:{ring:r.equipped.ring,necklace:r.equipped.necklace}};
}
export const accessoryWire=(g)=>['ring','necklace'].map(slot=>{const i=ACCESSORY_ROWS.filter(r=>r.slot===slot).findIndex(r=>r.id===g?.[slot]);return String(i+1);}).join('');
export function accessoriesFromWire(w){
 if(typeof w!=='string'||!/^[0-2]{2}$/.test(w))return {...NONE};
 return {ring:ACCESSORY_ROWS.filter(r=>r.slot==='ring')[+w[0]-1]?.id||'none',necklace:ACCESSORY_ROWS.filter(r=>r.slot==='necklace')[+w[1]-1]?.id||'none'};
}
export function createTreasureAccessoryStore({request,capture,onChange=()=>{}}){
 let state=null,guard=null,generation=0,busy=false;
 const current=()=>guard?.()===true?state:null;
 const clear=()=>{generation++;busy=false;state=null;guard=null;onChange();};
 async function read(){
  if(busy)return current();busy=true;const ticket=++generation,same=capture();
  try{
   const next=parseAccessoryState(await request({}));
   if(ticket!==generation||!same())return null;
   state=next;guard=same;onChange();return current();
  }catch{return null;}
  finally{if(ticket===generation)busy=false;}
 }
 async function select(slot,id){
  const before=current();if(busy||!before?.enabled||!accessoryChoice(slot,id)||id!=='none'&&!before.owned.includes(id))return false;
  busy=true;const ticket=++generation,same=capture();
  try{
   const next=parseAccessoryState(await request({slot,item:id,scope:before.scope}));
   if(ticket!==generation||!same())return false;
   if(!next?.enabled||next.scope!==before.scope||next.equipped[slot]!==id){return false;}
   state=next;guard=same;onChange();return true;
  }catch{return false;}
  finally{if(ticket===generation)busy=false;}
 }
 return {read,select,clear,current,get busy(){return busy;}};
}
let store=null;
export function setupTreasureAccessories(options){store?.clear();store=createTreasureAccessoryStore(options);return store;}
export const currentTreasureAccessories=()=>store?.current()||null;
export const readTreasureAccessories=()=>store?.read()||Promise.resolve(null);
export const selectTreasureAccessory=(slot,id)=>store?.select(slot,id)||Promise.resolve(false);
export const clearTreasureAccessories=()=>store?.clear();
