import * as T from 'three';
import { t2w, t2wYaw } from './coast.js';
import { TRADE_SITES, TRADE_Z } from './tradeConfig.js';
import { buildTradeHall, beginTradeHall, disposeTradeHall, tickTrade } from './tradeKit.js';
import { mountTradeFigures } from './tradeFigures.js';

// Rank by distance to the actual room, not the centre of its lot. A wide
// fish market no longer shows several entire neighbouring interiors from the
// docks. A camera at an open threshold always outranks any distant room.
function locate(h,cam){
  const x=cam.x-h.anchor.position.x,z=cam.z-h.anchor.position.z,y=cam.y-h.anchor.position.y;
  const lx=x*h.c-z*h.s,lz=x*h.s+z*h.c;
  const back=6-(h.site.depth||12),hw=h.site.w*.5;
  const dx=Math.max(0,Math.abs(lx)-hw),dz=Math.max(back-lz,lz-6,0);
  const dy=Math.max(-.5-y,y-7.5,0);
  const dist=Math.hypot(dx,dz,dy);
  // Slightly prefer the incumbent for equal scores at neighboring doors.
  // The actual interior/door apron wins regardless of hysteresis.
  const inside=Math.abs(lx)<hw+.35&&lz>back-.35&&lz<6.6&&y>=-.5&&y<=7.5;
  const score=dist+Math.hypot(lx,lz)*.025-(h.room?.visible ? .8 : 0)-(inside?100:0);
  return {h,dist,inside,score};
}

// Physics is registered by plazaTown independently of renderer quality or
// asset readiness. The distant shell never vanishes before its replacement
// is actually built, and near rooms keep exactly the authored geometry.
// Extend room visibility within the existing strict room/staff caps.
export const TRADE_DETAIL_RANGE=Object.freeze({low:Object.freeze({near:22,warm:36}),high:Object.freeze({near:36,warm:56})});
export const TRADE_STAFF_RANGE=Object.freeze({low:18,high:29});
export function createTradeRow(root,low,streetY){
  const maxVisible=low?1:2,maxRooms=low?2:3,maxCrew=low?1:2;
  const {near:nearDistance,warm:warmDistance}=TRADE_DETAIL_RANGE[low?'low':'high'];
  const roomGrace=low?5:9,crewGrace=low?2.5:5,staffDistance=TRADE_STAFF_RANGE[low?'low':'high'];
  const halls=TRADE_SITES.map(site=>{
    const anchor=new T.Group(),[x,z]=t2w(site.lx,TRADE_Z),yaw=t2wYaw(0);
    anchor.position.set(x,streetY,z);anchor.rotation.y=yaw;
    anchor.name='trade_'+site.id;anchor.userData.noMerge=true;
    const shell=buildTradeHall(site,low,true);anchor.add(shell);root.add(anchor);
    return {site,anchor,shell,room:null,crew:null,build:null,lastRoom:-Infinity,lastCrew:-Infinity,c:Math.cos(yaw),s:Math.sin(yaw)};
  });
  function unstaff(h){h.crew?.();h.crew=null;}
  function unload(h){
    h.build?.dispose();h.build=null;
    unstaff(h);
    if(h.room){disposeTradeHall(h.room);h.room=null;}
    h.shell.visible=true;
  }
  // A removed parent does not dispatch removed to descendants. Cancel
  // staged builds, release all mixers and owned buffers on island teardown;
  // the four lightweight shells remain for reuse if reattached.
  root.addEventListener('removed',()=>{for(const h of halls)unload(h);});
  function reveal(h,now){
    h.lastRoom=now;
    if(h.room)h.room.visible=true;
    h.shell.visible=!h.room;
  }
  function mount(h,now,immediate){
    if(h.room)return;
    const before=performance.now();
    h.build??=beginTradeHall(h.site,low);
    const remaining=3.5-(performance.now()-before);
    if(!immediate&&remaining<=0)return;
    const room=h.build.step(immediate?Infinity:remaining);
    if(!room)return;
    h.build=null;h.room=room;h.lastRoom=now;
    room.visible=false;h.anchor.add(room);
  }
  function update(cam,time,all=false){
    const now=Number.isFinite(time)?time:0;
    tickTrade(now);
    if(all){
      for(const h of halls){
        mount(h,now,true);reveal(h,now);
        if(!h.crew)h.crew=mountTradeFigures(h.room,h.site.id,low);
        h.lastCrew=now;
      }
      return;
    }
    const ranked=halls.map(h=>locate(h,cam)).sort((a,b)=>a.score-b.score);
    const close=ranked.filter(a=>a.inside||a.dist<=nearDistance+(a.h.room?.visible?4:0)).slice(0,maxVisible);
    const visible=new Set(close.map(a=>a.h));
    // Drop old room buffers before admitting a new one. Keep at most one
    // warm standby behind the actual visible set so doorway revisits do
    // not repeatedly allocate canvases and GPU geometry.
    const keep=new Set(ranked.filter(a=>visible.has(a.h)||a.dist<=warmDistance+(a.h.room?6:0))
      .slice(0,maxRooms).map(a=>a.h));
    for(const {h,dist} of ranked){
      if(!visible.has(h)){
        if(h.room)h.room.visible=false;
        h.shell.visible=true;
      } else {
        reveal(h,now);
        // More distant fine interiors should not consume the shadow pass.
        if(h.room?.children[0])h.room.children[0].castShadow=!low&&dist<=25;
      }
      if(!keep.has(h)&&h.build){h.build.dispose();h.build=null;}
      if(!keep.has(h)&&h.room&&now-h.lastRoom>=roomGrace)unload(h);
    }

    // Build only one room per update, in small slices while approaching.
    // The threshold must already have a room; a spawn/teleport straight
    // inside may bypass warm-up and is completed immediately rather than
    // showing an empty shell to the arriving player.
    const readyStaff=close.some(a=>a.dist<=staffDistance&&a.h.room&&!a.h.crew);
    const target=readyStaff?null:(ranked.find(a=>a.inside&&!a.h.room)||ranked.find(a=>keep.has(a.h)&&!a.h.room));
    let didBuild=false;
    if(target){
      // Evict a hidden old room before a new allocation, even during the
      // grace window. Never evict the active room at a shop entrance.
      const resident=()=>halls.filter(h=>h.room||h.build).length;
      while(!target.h.build&&resident()>=maxRooms){
        const old=[...ranked].reverse().find(a=>a.h!==target.h&&!visible.has(a.h)&&(a.h.room||a.h.build));
        if(!old)break;
        unload(old.h);
      }
      if(target.h.build||resident()<maxRooms){
        mount(target.h,now,target.inside);didBuild=true;
        if(visible.has(target.h)){
          reveal(target.h,now);
          if(target.h.room?.children[0])target.h.room.children[0].castShadow=!low&&target.dist<=25;
        }
      }
    }
    // Editor/full preview can have mounted everything; return to gameplay
    // caps immediately upon the next normal camera update.
    const warmRooms=ranked.filter(a=>a.h.room||a.h.build);
    for(const {h} of warmRooms.slice(maxRooms))if(!visible.has(h))unload(h);

    // One/two merchant sets are retained, independently of near geometry.
    // Their nested figure LOD and the room visibility stop animations and
    // draws outside the selected storefronts.
    const staff=close.filter(a=>a.h.room&&a.dist<=staffDistance+(a.h.crew?2:0)).slice(0,maxCrew);
    const active=new Set(staff.map(a=>a.h));
    const residentCrew=ranked.filter(a=>a.h.crew);
    for(const {h} of residentCrew){
      if(active.has(h)){h.lastCrew=now;h.crew.setVisible?.(true);}
      else {
        h.crew.setVisible?.(false);
        if(now-h.lastCrew>=crewGrace)unstaff(h);
      }
    }
    let extra=halls.filter(h=>h.crew).length-maxCrew;
    for(const {h} of [...ranked].reverse())if(extra>0&&h.crew&&!active.has(h)){unstaff(h);extra--;}
    // On a cold frame build geometry or staff, never both. Prefer the
    // actual open shop over its neighbors' prefetch when its room is ready.
    const next=staff.find(a=>!a.h.crew);
    if(next&&!didBuild){
      while(halls.filter(h=>h.crew).length>=maxCrew){
        const old=[...ranked].reverse().find(a=>a.h.crew&&!active.has(a.h));
        if(!old)break;
        unstaff(old.h);
      }
      if(halls.filter(h=>h.crew).length<maxCrew){
        const h=next.h;h.crew=mountTradeFigures(h.room,h.site.id,low);h.lastCrew=now;
      }
    }
  }
  return {update,halls};
}
