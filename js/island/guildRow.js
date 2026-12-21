import * as T from 'three';
import { t2w, t2wYaw } from './coast.js';
import { GUILD_SITES,activeGuild } from './guildSites.js';
import { buildGuildHall,tickGuild,disposeGuildHall,beginGuildHall } from './guildFinish.js';
import { guildFixtures } from './guildEvents.js';
import { mountGuildFigures } from './guildFigures.js';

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
    return {site,anchor,shell,room:null,crew:null,sync:null,last:-Infinity,lastCrew:-Infinity};
  });
  const limit=low?1:2, capacity=low?2:3;
  const crewLimit=low?1:2;
  let pending=null;
  function drop(h){
    h.crew?.();h.crew=null;h.sync=null;
    if(h.room)disposeGuildHall(h.room);
    h.room=null;h.shell.visible=true;
  }
  root.addEventListener('removed',()=>{pending=null;halls.forEach(drop);});
  function mount(h,time,crew=false,built=null){
    if(!h.room){
      h.room=built||buildGuildHall(h.site,low);h.anchor.add(h.room);
      h.sync=guildFixtures(h.room,h.site,low);
    }
    if(crew&&!h.crew) h.crew=mountGuildFigures(h.room,h.site,low);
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
    const show=new Set(visible.map(q=>q.h)), crew=new Set(visible.slice(0,all?halls.length:crewLimit).map(q=>q.h));
    const warm=scored.filter(q=>all||q.d<(low?24:35)).slice(0,all?halls.length:capacity);
    const keep=new Set(warm.map(q=>q.h));
    for(const h of halls){
      if(show.has(h))h.last=time;
      if(crew.has(h))h.lastCrew=time;
      if(h.crew&&!crew.has(h)&&time-h.lastCrew>(low?2:4)){h.crew();h.crew=null;}
      if(h.room&&!keep.has(h)&&time-h.last>(low?4:8))drop(h);
      if(h.room)h.room.visible=show.has(h);
      h.shell.visible=!h.room?.visible;
      if(h.room?.visible)h.sync?.(time);
    }
    if(all){pending=null;for(const {h} of visible){mount(h,time,true);h.room.visible=true;h.shell.visible=false;}return;}
    if(pending&&!keep.has(pending.h))pending=null;
    const next=warm.find(q=>!q.h.room);
    if(next){
      while(halls.filter(h=>h.room).length>=capacity){
        const old=halls.filter(h=>h.room&&!show.has(h)).sort((a,b)=>a.last-b.last)[0];
        if(!old)break;drop(old);
      }
      if(halls.filter(h=>h.room).length<capacity){
        if(pending?.h!==next.h)pending={h:next.h,builder:beginGuildHall(next.h.site,low)};
        const built=pending.builder.step(next.inside?Infinity:3.5);
        if(built){pending=null;mount(next.h,time,false,built);
          next.h.room.visible=show.has(next.h);next.h.shell.visible=!next.h.room.visible;}

      }
    }else{
      const target=visible.find(q=>crew.has(q.h)&&q.h.room&&!q.h.crew);
      if(target){
        for(const h of halls)if(h.crew&&!crew.has(h)){h.crew();h.crew=null;}
        mount(target.h,time,true);
      }
    }
  }
  return {update,halls};
}
