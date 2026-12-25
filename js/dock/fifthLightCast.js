import {createKeeper} from '../island/areas/mossbeard.js'
// One near-field mission character at a time, sharing Silas Wick's rig loader and fallback.
const styles={
 tess:['tess','Tess','Watch courier',0x34816a,'bandana',null,2],
 kit:['kit','Kit','Pilot’s son',0xb2692a,'bandana',null,4],
 foreman:['foreman','Dock foreman','Cargo watch',0x4e6540,'bandana','beard_forked',4],
 seal:['boone','Boone','Berth master',0x702436,'tricorn','beard_forked',3],
 echo:['tallow','Tallow','Cave runner',0x1d5e5a,'bandana','beard_forked',5],
 lookout:['pip','Pip','Red Rook lookout',0x204071,'bicorne',null,2],
 iona:['iona','Captain Iona','Castle watch',0x614066,'bicorne',null,3],
 pip:['pip','Pip','Blue Rook lookout',0x204071,'bicorne',null,2],
 rue:['rue','Rue','Red Rook lookout',0x953d2a,'bandana','beard_forked',5],
 sable:['sable','Sable','Yellow Rook lookout',0xb98831,'tricorn',null,4],
 vale:['vale','Warden Vale','Thornwatch',0x33503a,'bicorne','beard_forked',1]
}
export function watchCast({scene,low},getGround){
 let actor=null,key='',failed='',lastTime=0
 function clear(){
  if(actor){actor.near.removeFromParent();actor.onDispose()}
  actor=null;key=''
 }
 function tick(id,point,w){
  const kind=id==='cave'?'echo':id==='hunt'?'lookout':id
  if(!styles[kind]||!point||Math.hypot(w.x-point.x,w.z-point.z)>54||failed===kind){if(actor)clear();return}
  if(key!==kind)clear()
  try{
   if(!actor){
    const [tag,name,role,coat,hat,beard,hairColor]=styles[kind]
    const spec={id:'fv_'+tag,name,role,coat,yaw:0,hair:0x69391e,shadow:0x342018,
     gear:{body:0,skinColor:hairColor+1,eyeColor:1,hairColor,hat,beard,outfit:'coat',pants:'classic_pants',boots:'boots_classic'},
     colors:{cloth:'#'+coat.toString(16).padStart(6,'0'),trim:'#ffce79'}}
    actor=createKeeper({low,H:()=>point.y??getGround(point.x,point.z)},point,spec)
    scene.add(actor.near);key=kind
   }
   lastTime=performance.now()*.001;actor.face(w.x,w.z);actor.tick(lastTime,w)
  }catch(error){failed=kind;clear();console.warn('First Voyage character unavailable',error)}
 }
 return {tick,clear,speak:()=>actor?.talk(lastTime)}
}
