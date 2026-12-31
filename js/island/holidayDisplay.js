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

// The New Year's four clock faces and supporting plinth are physical
// scenery, not editor props. Dimensions follow plinth() in holidayPlaza
// and tower() in holidayBall, shared by both graphics tiers. Resolve against
// the stream's actual position/yaw; no persistent obstacle IDs or terrain
// edits. The animated globe and firework effects aren't structural blockers.
const TOWER_BANDS=[
  [-.11,1.25,2.32,false], // circular brass footing and clock pedestal
  [1.15,4.38,1.76,true],  // four flat dials/corner columns
  [4.13,5.01,2.23,false], // flared crown
  [4.95,19.23,.53,false], // trestle mast
  [18.35,20.75,.85,false] // upper crown and mast finial
];
function depthAt(x,z,y,pad=.45){
  let d=Infinity;
  for(const [bottom,top,r,box] of TOWER_BANDS){
    if(y!==null&&(y>=top||y+1.8<=bottom))continue;
    if(box){
      const a=Math.abs(x)-r,b=Math.abs(z)-r;
      d=Math.min(d,Math.hypot(Math.max(0,a),Math.max(0,b))+Math.min(0,Math.max(a,b))-pad);
    }else d=Math.min(d,Math.hypot(x,z)-r-pad);
  }
  return d;
}
export function newYearTowerBlocked(site,x,z,feetY,px,pz){
  if(!site||!Number.isFinite(x)||!Number.isFinite(z))return false;
  const {x:cx,y:cy,z:cz, yaw}=site, dx=x-cx,dz=z-cz;
  if(dx*dx+dz*dz>3.2**2)return false;
  const c=Math.cos(yaw),s=Math.sin(yaw),y=Number.isFinite(feetY)?feetY-cy:null;
  const d=depthAt(dx*c-dz*s,dx*s+dz*c,y);
  if(d>=0)return false;
  if(!Number.isFinite(px)||!Number.isFinite(pz))return true;
  const a=px-cx,b=pz-cz,prev=depthAt(a*c-b*s,a*s+b*c,y);
  // The holiday can turn on while someone is inside the display. Permit
  // movement toward the exterior, never deeper penetration or re-entry.
  return !(prev<0&&d>prev+1e-6);
}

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
  return {update,blocked(x,z,feetY,px,pz){
    if(disposed||theme!=='newyear'||!display)return false;
    const p=display.group.position;
    return newYearTowerBlocked({x:p.x,y:p.y,z:p.z,yaw:plaza.yaw},x,z,feetY,px,pz);
  },get haze(){return !!mist?.visible;},setBlocked(v){mist?.setBlocked(v);},dispose(){
    if(disposed)return;
    disposed=true;
    mist?.dispose();streets.dispose();display?.dispose();show?.dispose();display=null;
  }};
}
