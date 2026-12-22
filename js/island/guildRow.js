import * as T from 'three';
import { t2w, t2wYaw } from './coast.js';
import { GUILD_SITES,activeGuild } from './guildSites.js';
import { buildGuildHall,tickGuild,disposeGuildHall,beginGuildHall,beginGuildFacade,beginGuildInterior } from './guildFinish.js';
import { guildFixtures } from './guildEvents.js';
import { mountGuildFigures, hasGuildStaff } from './guildFigures.js';

export const GUILD_STAFF_RANGE=Object.freeze({low:26,high:36});

// Keep the textured public frontage while streaming only the nearest detailed
// room(s). A camera inside a room takes priority over all neighboring halls.
export function createGuildRow(root,low){
  const halls=GUILD_SITES.filter(activeGuild).map(site=>{
    const anchor=new T.Group(),[x,z]=t2w(site.lx,site.lz);
    anchor.position.set(x,site.y,z);anchor.rotation.y=t2wYaw(site.yaw);
    anchor.name='guild_'+site.id;anchor.userData.noMerge=true;
    if(site.empty){
      const door=new T.Object3D();door.name=site.empty;
      door.position.set(site.dx,site.dx*site.grade+.025,site.d*.5);anchor.add(door);
    }
    const shell=buildGuildHall(site,low,true);anchor.add(shell);root.add(anchor);
    return {site,anchor,shell,frontage:null,display:null,lastFront:-Infinity,room:null,crew:null,sync:null,last:-Infinity,lastCrew:-Infinity};
  });
  const limit=low?1:2, capacity=low?2:3;
  const crewLimit=low?1:2,staffRange=GUILD_STAFF_RANGE[low?'low':'high'];
  let pending=null,frontPending=null;
  function drop(h){
    h.sync=null;
    if(h.room)disposeGuildHall(h.room);
    h.room=null;
    if(h.display)h.display.visible=!!h.frontage?.visible;
    h.shell.visible=!h.frontage?.visible;
  }
  function dropFront(h){
    if(h.frontage)disposeGuildHall(h.frontage);
    if(h.display)disposeGuildHall(h.display);
    h.frontage=h.display=null;h.frontSync=null;
  }
  root.addEventListener('removed',()=>{pending=null;frontPending?.builder.cancel();frontPending=null;halls.forEach(h=>{h.crew?.();h.crew=null;drop(h);dropFront(h);});});
  function mountFront(h,parts){
    h.frontage=parts.frontage;h.display=parts.display;
    h.anchor.add(h.frontage,h.display);
    // Wanted notices are one atlas; keep live contract faces visible even when
    // the clerk's full room is not the selected streamed interior.
    if(h.site.id==='rent_2')h.frontSync=guildFixtures(h.display,h.site,true);
  }
  function showLayers(h,near,room){
    room=!!h.room&&room;
    if(h.room)h.room.visible=room;
    if(h.frontage)h.frontage.visible=near||room;
    if(h.display)h.display.visible=near&&!room;
    h.shell.visible=!(h.frontage?.visible||h.room?.visible);
  }
  function mount(h,time,crew=false,built=null){
    if(!h.room){
      h.room=built||(h.site.id==='range'?buildGuildHall(h.site,low):beginGuildInterior(h.site,low).step(Infinity));h.anchor.add(h.room);
      h.sync=guildFixtures(h.room,h.site,low);
    }
    if(crew&&!h.crew)h.crew=mountGuildFigures(h.anchor,h.site,low);
    h.sync?.(time);
  }
  function update(cam,time=0,all=false){
    tickGuild(time);
    const scored=halls.map(h=>{
      const dx=cam.x-h.anchor.position.x,dz=cam.z-h.anchor.position.z,y=h.anchor.rotation.y;
      const x=dx*Math.cos(y)-dz*Math.sin(y),z=dx*Math.sin(y)+dz*Math.cos(y);
      const a=Math.max(0,Math.abs(x)-h.site.w/2),b=Math.max(0,Math.abs(z)-h.site.d/2);
      return {h,d:Math.hypot(a,b),inside:a===0&&b===0};
    }).sort((a,b)=>a.d-b.d);
    const visible=scored.filter(q=>all||q.d<(low?12:21)+(q.h.room?.visible?4:0)).slice(0,all?halls.length:limit);
    const show=new Set(visible.map(q=>q.h));
    const staff=scored.filter(({h,d,inside})=>hasGuildStaff(h.site)&&(all||inside||d<staffRange+(h.crew?2:0))).slice(0,all?halls.length:crewLimit);
    const crew=new Set(staff.map(({h})=>h));
    const warm=scored.filter(q=>all||q.d<(low?24:35)).slice(0,all?halls.length:capacity);
    const keep=new Set(warm.map(q=>q.h));
    // Uncapped visible facades are deliberately independent of the room cap.
    // Warm them well before the player reaches the shop-lined street.
    const frontRadius=low?25:34,frontWarm=low?39:50;
    const frontSet=new Set(scored.filter(q=>q.h.site.id!=='range'&&(all||q.d<frontRadius+(q.h.frontage?.visible?5:0))).map(q=>q.h));
    const frontKeep=scored.filter(q=>q.h.site.id!=='range'&&(all||q.d<frontWarm));
    const frontWarmSet=new Set(frontKeep.map(q=>q.h));
    for(const h of halls){
      if(show.has(h))h.last=time;
      if(frontWarmSet.has(h))h.lastFront=time;
      if(crew.has(h))h.lastCrew=time;
      if(h.crew){
        h.crew.setVisible?.(crew.has(h));
        if(!crew.has(h)&&time-h.lastCrew>(low?2:4)){h.crew();h.crew=null;}
      }
      if(h.room&&!keep.has(h)&&time-h.last>(low?4:8))drop(h);
      if(h.frontage&&!frontWarmSet.has(h)&&time-h.lastFront>(low?5:8))dropFront(h);
      showLayers(h,frontSet.has(h),show.has(h));
      if(h.room?.visible)h.sync?.(time);
      if(h.display?.visible)h.frontSync?.(time);
    }
    if(all){pending=null;frontPending?.builder.cancel();frontPending=null;
      for(const {h} of visible){
        if(h.site.id!=='range'&&!h.frontage)mountFront(h,beginGuildFacade(h.site,low).step(Infinity));
        mount(h,time,true);showLayers(h,true,true);
      }
      return;
    }
    // Staff are attached to the permanent building frame, not the expensive
    // streamed room, so the open frontage can already show a staffed counter.
    const staffTarget=staff.find(({h,d})=>(h.frontage || d < (low ? 18 : 24)) && !h.crew);
    if(staffTarget&&!scored.some(({inside,h})=>inside&&!h.room)){
      for(const h of halls)if(h.crew&&!crew.has(h)){h.crew();h.crew=null;}
      staffTarget.h.crew=mountGuildFigures(staffTarget.h.anchor,staffTarget.h.site,low);
      return; // one cold allocation stage per update
    }
    if(frontPending&&!frontWarmSet.has(frontPending.h)){frontPending.builder.cancel();frontPending=null;}
    // Do not admit an interior without its permanent frontage. A teleported
    // camera already inside can complete the one closest front synchronously.
    const inside=scored.find(q=>q.inside&&q.h.site.id!=='range'&&!q.h.frontage);
    const entered=scored.find(q=>q.inside&&q.h.frontage&&!q.h.room);
    const nextFront=inside||(!entered&&(frontKeep.find(q=>q.h===frontPending?.h)||frontKeep.find(q=>!q.h.frontage)));
    if(nextFront){
      if(frontPending?.h!==nextFront.h){
        frontPending?.builder.cancel();
        frontPending={h:nextFront.h,builder:beginGuildFacade(nextFront.h.site,low)};
      }
      const parts=frontPending.builder.step(inside?Infinity:3.5);
      if(parts){mountFront(nextFront.h,parts);frontPending=null;showLayers(nextFront.h,frontSet.has(nextFront.h),show.has(nextFront.h));}
      // Give the closest visible/entered room precedence if its facade is ready.
      if(!inside)return;
    }
    if(pending&&!keep.has(pending.h))pending=null;
    const next=warm.find(q=>!q.h.room&&(q.h.site.id==='range'||q.h.frontage));
    if(next){
      while(halls.filter(h=>h.room).length>=capacity){
        const old=halls.filter(h=>h.room&&!show.has(h)).sort((a,b)=>a.last-b.last)[0];
        if(!old)break;drop(old);
      }
      if(halls.filter(h=>h.room).length<capacity){
        if(pending?.h!==next.h)pending={h:next.h,builder:next.h.site.id==='range'?beginGuildHall(next.h.site,low):beginGuildInterior(next.h.site,low)};
        const built=pending.builder.step(next.inside?Infinity:3.5);
        if(built){pending=null;mount(next.h,time,false,built);
          showLayers(next.h,frontSet.has(next.h),show.has(next.h));}

      }
    }
  }
  return {update,halls};
}
