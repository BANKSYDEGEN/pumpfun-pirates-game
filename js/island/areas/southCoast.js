// Coastal Circuit stations. Navigation and hits exist before visible art streams.
import * as T from 'three';
import {buildGuildHall,beginGuildHall,tickGuild,disposeGuildHall} from '../guildFinish.js';
import {THORN,EMBER,WATCH,BELL,STATIONS,SOUTH_LIST,southLight} from './southSites.js';
import {thornwatch,thornBoxes,thornDecks} from './thornwatch.js';
import {capeEmber,capeBoxes,capeLamps,smithAt,forgeFire} from './capeEmber.js';
import {salvageQuay,salvageBoxes} from './salvageQuay.js';
import {hitBox} from './roostSite.js';
import {createKeeper} from './mossbeard.js';
import {voyage,seals} from './coastTrials.js';
import {openCoastPanel,closeCoastPanel} from './coastPanel.js';

const kit={
 [THORN.id]:[thornwatch,thornBoxes],
 [EMBER.id]:[capeEmber,capeBoxes],
 [BELL.id]:[salvageQuay,salvageBoxes]
};
const slats=Array.from({length:32},(_,i)=>[5.4,(i+.5)*10/32,3.5,10/32,0,-.14,6.4-i*.2]);
const covers=STATIONS.map(s=>[s,[...kit[s.id][1],...(s===THORN?slats:[])].map(([a,b,w,d,r,l,h])=>[a,b,w/2,d/2,Math.cos(r),Math.sin(r),l,h])]);
export function southHit(o,d,min,max){
 let result=null;
 for(const [site,boxes] of covers){
  const x=o[0]-site.x,y=o[1]-site.y,z=o[2]-site.z;
  if(hitBox(x,y,z,...d,12,12,-2,16,min,max)===null)continue;
  for(const [a,b,w,f,c,s,lo,hi] of boxes){
   const i=x-a,j=z-b;
   const hit=hitBox(i*c-j*s,y,i*s+j*c,d[0]*c-d[2]*s,d[1],d[0]*s+d[2]*c,w,f,lo,hi,min,max);
   if(hit!==null)result=max=hit;
  }
 }
 return result;
}
export const keeperStyle={id:'silas_wick',name:'Silas Wick',role:'Signal keeper',yaw:Math.PI/2,coat:0x932c20,hair:0x683417,shadow:0x422315,
 gear:{body:0,skinColor:3,eyeColor:1,hairColor:2,hat:'tricorn',beard:'beard_forked',outfit:'coat',pants:'classic_pants',boots:'boots_classic'},
 colors:{cloth:'#96291f',trim:'#ffcb68'}};
const smithStyle={id:'harbor_smith',smith:true,name:'Blacksmith',role:'Smith',yaw:0,coat:0x653d27,hair:0x44231c,shadow:0x281816,
 gear:{body:0,skinColor:4,eyeColor:2,hairColor:2,hat:'none',beard:'beard_forked',outfit:'tank',pants:'classic_pants',boots:'boots_classic'},
 colors:{cloth:'#72442c',trim:'#835229'}};
export function stationArt(s){
 return {id:s.id,portal:s===EMBER?{dx:0,d:11.66,door:4.28}:undefined,
  dress(P,_,options){kit[s.id][0](P,options);}};
}
export function lamps(parent){
 const mesh=new T.Mesh(new T.SphereGeometry(.193,12,8),new T.MeshBasicMaterial({color:0xffffff,toneMapped:false}));
 mesh.visible=false;mesh.userData.noMerge=mesh.userData.noFreeze=true;parent.add(mesh);
 return {flash(i){
  const l=capeLamps[i];mesh.visible=!!l;
  if(l){mesh.position.set(l[0],l[1],l[2]);mesh.material.color.setHex(l[3]).multiplyScalar(2.8);}
 },dispose(){mesh.removeFromParent();mesh.material.dispose();mesh.geometry.dispose();}};
}
function position(g,s){g.position.set(s.x,s.y,s.z);return g;}
function register(s,h){
 if(s.light)return; // The actual lighthouse is registered with its siblings.
 h.poi(s.id,s.name,s.x,s.z,{clear:s.clear,coast:true});
 for(const [x,z,w,d,r,lo,hi,walkTop] of kit[s.id][1])h.addBox(s.x+x,s.z+z,w,d,r,{y0:s.y+lo,y1:s.y+hi,walkTop});
 if(s===THORN){
  thornDecks.forEach((d,i)=>h.addDeck({...d,x:d.x+s.x,z:d.z+s.z,id:s.id+'_'+i,y:d.y+s.y,
    ...(d.y1!=null?{y1:d.y1+s.y,contactTreads:d.contactTreads.map(y=>y+s.y)}:{})}));
  return;
 }
 if(s===EMBER){
   h.addCirc(s.x+WATCH.x,s.z+WATCH.z,.43);
   h.addCirc(s.x+smithAt[0],s.z+smithAt[1],.385);
   h.addDeck({id:'signal_landing',x:s.x+WATCH.x+.36,z:s.z+WATCH.z,hw:1.881,hl:1.848,yaw:0,y:s.y+.064});
   h.addDeck({id:'ember_floor',x:s.x,z:s.z+.54,hw:6.55,hl:5.39,yaw:0,y:s.y+.062});
   h.addDeck({id:'ember_sill',x:s.x,z:s.z+6.176,hw:2.595,hl:.25,yaw:0,y:s.y+.0385});
 }
 h.INTERACT.push({id:s.id,area:s.id,x:s.x+s.entry[0],y:s.y,z:s.z+s.entry[1],r:s===EMBER?1.82:2.25,
  label:s===EMBER?'E · TALK TO SILAS WICK · SIGNAL DRILL':'E · PILLY ISLAND · SALVAGE WINCH'});
}
// Automatic stamps use the actual grounded height and annulus. Walking beneath
// the tower or approaching by sea never signs the lightkeeper's book.
export function reachesWatch(s,p,me,base){
 if(!me?.grounded||me.fishAllowed===false||!Number.isFinite(me.y))return false;
 const dx=p[0]-s.x,dz=p[1]-s.z;
 if(s===THORN)return Math.abs(me.y-s.y-6.4)<.25&&Math.abs(dx)<8.35&&dz<-.8&&dz>-9.25;
 if(s.light)return Math.abs(me.y-base-17.06)<.19&&Math.hypot(dx,dz)>1.5&&Math.hypot(dx,dz)<2.5;
 return false;
}
function instantiated(s,ctx,near,far){
 const keeper=s===EMBER?createKeeper(ctx,{...s,x:s.x+WATCH.x,z:s.z+WATCH.z},keeperStyle):null;
 const lamp=keeper?lamps(near):null;
 const fire=keeper?forgeFire(T,near,ctx.low):null;
 const smith=keeper?createKeeper(ctx,{...s,x:s.x+smithAt[0],z:s.z+smithAt[1]},smithStyle):null;
 if(keeper){
  smith.near.position.set(smithAt[0],.062,smithAt[1]);near.add(smith.near);
  keeper.near.position.set(WATCH.x,.064,WATCH.z);near.add(keeper.near);
 }
 let live=false,logged=false,scope=null,closed=false,greeted=false;
 const base=s.light?southLight(ctx.H,s).y:s.y;
 return {near,far,keeper,lamp,smith,
  tick(t,cam){tickGuild(t);fire?.(t);keeper?.tick(t,cam);smith?.tick(t,cam);},
  player(p,t,api){
   if(keeper){
    // Neither turn towards nor hail somebody behind the shop wall.
    const hidden=p[0]<s.x+WATCH.x-.47;
    if(hidden)keeper.face(s.x+WATCH.x,s.z+WATCH.z);
    else keeper.face(...p);
    const dist=hidden?Infinity:Math.hypot(p[0]-s.x-WATCH.x,p[1]-s.z-WATCH.z);
    if(dist>9)greeted=false;
    if(!greeted&&!live&&dist<5&&api.me?.()?.grounded){
     greeted=true;keeper.talk(t);
    }
   }
   if(s===EMBER||s===BELL){
    if(live&&(Math.hypot(p[0]-s.x-s.entry[0],p[1]-s.z-s.entry[1])>2.65||api.me?.()?.fishAllowed===false)){
     closeCoastPanel(s.id);live=false;
    }
    return;
   }
   if(!reachesWatch(s,p,api.me?.(),base))return;
   const who=api.findReceiptIdentity?.()||'guest';
   if(logged&&scope===who)return;
   scope=who;logged=true;
   const log=voyage(who);
   if(log.stamp(s.id))api.toast?.(s.name.toUpperCase()+' · '+log.size+'/'+seals.length+'<br><small>'+(log.size===seals.length?'COASTAL CIRCUIT COMPLETE':'WATCH STAMP EARNED')+'</small>',3200);
  },
  play(t,api){
   const me=api?.me?.();
   if(closed||!me?.grounded||me.fishAllowed===false||Math.abs(me.y-s.y)>.65)return 'Step onto the landing first.';
   if(keeper)greeted=true;
   live=true;
   openCoastPanel(s.id,voyage(api.findReceiptIdentity?.()),{
    speak:()=>keeper?.talk(),flash:i=>lamp?.flash(i),finish:()=>{live=false;}
   });
  },
  onDispose(){
   closed=true;if(live)closeCoastPanel(s.id);
   keeper?.near.removeFromParent();keeper?.onDispose();lamp?.dispose();
   smith?.near.removeFromParent();smith?.onDispose();
   for(const g of [near,far])if(g)disposeGuildHall(g);
  }};
}
export const coastAreas=SOUTH_LIST.map(s=>{
 const make=(low,far)=>s.light?new T.Group():position(buildGuildHall(stationArt(s),low,far),s);
 return {
  // Start on the south bend of Doubloon Trail. The terrain pass grades,
  // paves and clears this branch along with the rest of the path network.
  terrain:s===EMBER?{paths:[{id:'ember_smithy',pave:true,hw:4.4,
    pts:[[43.89,537.37],[56,547],[73,554],[91,556],[107,549],[119,537],
      [122,531],[126,528],[130.4,526.7],[132,524.7],[132,522],[132,519]]}]}:undefined,
  id:s.id,rect:[s.x-10,s.x+(s===EMBER?WATCH.x+2.3:10),s.z-10,s.z+10],nearRadius:[63,108],loadRadius:[100,156],
  register:h=>register(s,h),
  buildFar(){return make(true,true);},
  build(ctx){return instantiated(s,ctx,make(ctx.low,false),ctx.farPreview||make(true,true));},
  *buildSteps(ctx){
   if(s.light)return this.build(ctx);
   const job=beginGuildHall(stationArt(s),ctx.low);let g;
   do{yield;g=job.step(ctx.low?2.4:3.8);}while(!g);
   return instantiated(s,ctx,position(g,s),ctx.farPreview||make(true,true));
  },
  activate(q,t,api,b){return b?b.play(t,api):'Station opening…';},
  onPlayer(p,t,api,b){b.player(p,t,api);}
 };
});
