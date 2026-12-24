import {winterHill} from './winterHill.js';
import {winterDistricts} from './winterDistricts.js';
import {streamDistricts} from './winterWonderland.js';
import {holidayBatch} from './holidayCraft.js';
import {createPlaza} from './holidayPlaza.js';
import {holidayRoutes,launchSites} from './holidayRoutes.js';
import {createFireworkShow} from './holidayFireworks.js';
import {coastalSites,moreLaunchSites} from './holidayCoasts.js';
import {createMist} from './holidayMist.js';
import {skyPhase} from '../skyCycle.js';

export function holidaySites(options){
  return [...winterHill(options),...winterDistricts(options),...holidayRoutes(options)];
}
export function createHolidayDisplay(options){
  const {theme,parent,plaza,low}=options;
  const streets=streamDistricts(options,[...holidaySites(options),...coastalSites(options,theme)],lite=>holidayBatch(theme,lite));
  const mist=theme==='halloween'?createMist(options):null;
  const fireworks=theme==='newyear'||theme==='july';
  const show=fireworks?createFireworkShow(parent,theme,low,[...launchSites(options),...moreLaunchSites(options)]):null;
  const reach=fireworks?(low?215:345):(low?126:208);
  const local={x:0,z:0}, cs=Math.cos(plaza.yaw), sn=Math.sin(plaza.yaw);
  let display=null,disposed=false;
  function update(camera,t,now,rehearsal,localNow=now){
    if(disposed)return;
    mist?.update(camera,t);
    show?.update(now,skyPhase(now),rehearsal,camera,localNow);
    const dx=camera.x-plaza.x,dz=camera.z-plaza.z,d=Math.hypot(dx,dz);
    if(d>reach+40 && display){display.dispose();display=null;}
    if(d<reach && !display){
      const y=plaza.groundY();
      if(Number.isFinite(y)){
        display=createPlaza(theme,low);
        display.group.position.set(plaza.x,y,plaza.z);
        display.group.rotation.y=plaza.yaw;
        parent.add(display.group);
      }
    }else streets.update(camera,t);
    if(display) display.group.visible=d<reach;
    if(display?.group.visible){
      local.x=dx*cs-dz*sn;local.z=dx*sn+dz*cs;
      display.update(t,now,rehearsal,local,localNow);
    }
  }
  return {update,get haze(){return !!mist?.visible;},setBlocked(v){mist?.setBlocked(v);},dispose(){
    if(disposed)return;
    disposed=true;
    mist?.dispose();streets.dispose();display?.dispose();show?.dispose();display=null;
  }};
}
