// Repair progress belongs to one voyage. The public navigation lights stay operational.
export const beacons=[
 {id:'lighthouse',key:'causeway',title:'Causeway',side:'West mole',mark:'I',bearing:'West'},
 {id:'sandbar_lh',key:'sandbar',title:'Sandbar',side:'Northwest islet',mark:'II',bearing:'North'},
 {id:'crimson_lh',key:'crimson',title:'Crimson Light',side:'Northeast coast',mark:'III',bearing:'East'},
 {id:'southstar_lh',key:'southstar',title:'Southstar',side:'Southeast point',mark:'IV',bearing:'South'}
]
export const compass=['North','East','South','West']
export const lampKit=()=>({work:[0,0,0,0],lens:[0,3,3,1]})
export function checkKit(input){
 const k=lampKit()
 for(let i=0;i<4;i++)for(const field of ['work','lens']){
 const v=input?.[field]?.[i]
 if(Number.isInteger(v)&&v>=0&&v<=3)k[field][i]=v
 }
 return k
}
export function lampCount(k){return k.work.filter(x=>x===3).length}
export function bulbs(k){return k.work.filter(x=>x<2).length}
export function instructions(k,i){
 return ['Remove the fouled bulb from the test socket.','Seat a spare in the empty socket.',
 'Set the test mirror to '+beacons[i].bearing+'. Facing '+compass[k.lens[i]]+'.','Signal received.'][k.work[i]]
}
export function lampActions(k,i){
 return [[['out','Remove old bulb']],[['in','Fit new bulb']],[['left','Turn left'],['right','Turn right'],['test','Test light']],[]][k.work[i]]
}
export function serviceLamp(k,i,action){
 if(!Number.isInteger(i)||!beacons[i]||!lampActions(k,i).some(x=>x[0]===action))return k
 const next=checkKit(k)
 if(action==='left'||action==='right')next.lens[i]=(next.lens[i]+(action==='right'?1:3))%4
 else if(action==='test'&&compass[next.lens[i]]!==beacons[i].bearing)return k
 else next.work[i]++
 return next
}
