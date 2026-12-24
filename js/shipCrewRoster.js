// Cosmetic substitutions on the captain's own ship; no member counts or gameplay stats change.
export const REPLACEMENTS = Object.freeze([
  Object.freeze({id:'mara', label:'Mara Flint', seed:34}),
  Object.freeze({id:'rowan',label:'Rowan Pike', seed:38}),
  Object.freeze({id:'inez',label:'Inez Vale',seed:43}),
  Object.freeze({id:'silas',label:'Silas Reed',seed:49})
]);
const byId = new Map(REPLACEMENTS.map(o=>[o.id,o]));
const keyOK = /^(?:port|starboard|deck|lookout):[1-9][0-9]?$/;
export function cleanRoster(input) {
  return Object.fromEntries(Object.entries(input ?? {}).filter(([k,v])=>keyOK.test(k)&&byId.has(v)));
}
export function rosterSeats(seats=[]) {
  const counts = {};
  return seats.flatMap(seat=>{
    if(seat.cap)return [];
    const role=seat.scope?'lookout':seat.info[0]===0?(seat.info[1]>0?'port':'starboard'):'deck';
    const n=counts[role]=(counts[role]||0)+1;
    const label=role==='deck'?'Deckhand':role==='lookout'?'Lookout':role==='port'?'Port gunner':'Starboard gunner';
    return [{key:role+':'+n,label:label+' '+n,seat}];
  });
}
export function changeRoster(input,key,id) {
  const r=cleanRoster(input);
  if(!keyOK.test(key))return r;
  if(id===''||id==null)delete r[key];
  else if(byId.has(id))r[key]=id;
  return r;
}
export function rosterLookChanges(seats, roster) {
  return rosterSeats(seats).flatMap(({key,seat})=>{
    const seed=byId.get(roster[key])?.seed;
    return seed===seat.lookV?[]:[{seat,seed}];
  });
}

// These three deckhands retain the same appearance seeds regardless of gun
// count, hull refit, quality or whether their captain is ashore.
export const DECKHAND_SEEDS=Object.freeze([18,19,20]);
export function deckhandSeed(slot,roster={}){
  return byId.get(roster['deck:'+(slot+1)])?.seed??DECKHAND_SEEDS[slot];
}
