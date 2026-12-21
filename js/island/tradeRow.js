import * as T from 'three';
import { t2w, t2wYaw } from './coast.js';
import { TRADE_SITES, TRADE_Z } from './tradeConfig.js';
import { buildTradeHall, tickTrade } from './tradeKit.js';
import { mountTradeFigures } from './tradeFigures.js';

// Physics is registered by plazaTown independently of renderer quality or
// asset readiness. A cold frame admits at most one detailed room or crew.
export function createTradeRow(root,low,streetY){
  const halls=TRADE_SITES.map(site=>{
    const anchor=new T.Group(),[x,z]=t2w(site.lx,TRADE_Z);
    anchor.position.set(x,streetY,z);anchor.rotation.y=t2wYaw(0);
    anchor.name='trade_'+site.id;anchor.userData.noMerge=true;
    const shell=buildTradeHall(site,low,true);anchor.add(shell);root.add(anchor);
    return {site,anchor,shell,room:null,crew:null};
  });
  // A removed parent does not dispatch removed to descendants. Release
  // live mixers here too, including when the island is mounted again.
  root.addEventListener('removed',()=>{
    for(const h of halls){h.crew?.();h.crew=null;}
  });
  function update(cam,time,all=false){
    tickTrade(time||0);
    let next=null,best=Infinity;
    for(const hall of halls){
      const {site,anchor,shell,room}=hall;
      const dist=cam.distanceToSquared(anchor.position);
      const limit=(low?32:58)+(site.w>25?6:0)+(room?.visible?6:0);
      const close=all||dist<limit*limit;
      if(room){room.visible=close;shell.visible=!close;}
      if(!close)continue;
      if(all){mount(hall,true);continue;}
      if((!room||(!hall.crew&&dist<(low?27:42)**2))&&dist<best){best=dist;next=hall;}
    }
    if(next)mount(next,false);
  }
  function mount(hall,all){
    if(!hall.room){
      hall.room=buildTradeHall(hall.site,low);hall.anchor.add(hall.room);
      hall.shell.visible=false;
      if(!all)return;
    }
    if(!hall.crew)hall.crew=mountTradeFigures(hall.room,hall.site.id,low);
  }
  return {update,halls};
}
