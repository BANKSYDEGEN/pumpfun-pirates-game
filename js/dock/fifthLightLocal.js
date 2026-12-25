// The story journal is presentation-only, like First Voyage. No XP, currency,
// inventory or server mission write is exposed here. The existing once-lifetime
// shirt endpoint is the ONLY account-changing action in this controller.
import {jobs,shirts} from './fifthLightCampaign.js';
import {reduceChapter2} from './powderTrailPlayable.js';
import {reduceChapter3} from './drownedBellPlayable.js';
import {beacons} from './lights.js';
import {hasStarterShirtReceipt} from './voyageRules.js';
// One-time campaign reset: don't read or erase the old preview journal.
export const storyKey=scope=>'pfp.chapterOne.fifthLight.playable.v2.'+String(scope||'device');
export const storySkipKey=scope=>'pfp.chapterOne.fifthLight.playable.v1.'+String(scope||'device')+'.skip';
const blank=()=>({v:1,stage:0,accepted:false,shirt:null,cask:false,lamps:[],fort:[],step:0});
const validShirt=x=>Object.hasOwn(shirts,x);
const validFort=x=>Number.isInteger(x)&&x>=40&&x<52;
const validEscort=x=>Number.isInteger(x)&&x>=36&&x<40;
const clean=(x,ok,n)=>Array.isArray(x)?[...new Set(x.filter(ok))].slice(0,n):[];
export function restoreFifthLight(raw){
 const s=blank();
 if(raw?.v!==1||!Number.isInteger(raw.stage)||raw.stage<0||raw.stage>jobs.length)return s;
 s.stage=raw.stage;s.accepted=s.stage<jobs.length&&raw.accepted===true;
 if(s.accepted&&s.stage>=9&&Number.isInteger(raw.step)&&raw.step>=0&&raw.step<(jobs[s.stage]?.steps?.length||0))s.step=raw.step;
 if(s.accepted&&s.stage===0&&validShirt(raw.shirt))s.shirt=raw.shirt;
 if(s.accepted&&s.stage===4)s.cask=raw.cask===true;
 if(s.accepted&&s.stage===5)s.lamps=clean(raw.lamps,id=>beacons.some(b=>b.id===id),3);
 if(s.accepted&&s.stage===8)s.fort=clean(raw.fort,validFort,3);
 if(s.accepted&&s.stage===16)s.fort=clean(raw.fort,validEscort,2);
 return s;
}
export function reduceFifthLight(s,e){
 if(!e||e.stage!==s.stage||s.stage===jobs.length||s.stage>=9&&e.step!==s.step)return s;
 const next=()=>({...blank(),stage:s.stage+1});
 if(e.op==='accept'&&!s.accepted&&e.near===true&&
   (s.stage!==0||e.receipt?.ok===true&&e.receipt.receipt==='first_voyage_redcoat_accepted_v1'))return {...s,accepted:true};
 if(!s.accepted)return s;
 if(s.stage>=21)return reduceChapter3(s,e,next);
 if(s.stage>=9)return reduceChapter2(s,e,next);
 switch(s.stage){
 case 0:
  if(e.op==='claim'&&e.near===true&&!s.shirt&&hasStarterShirtReceipt(e.receipt)&&e.receipt.outfit===e.receipt.item.split(':')[2])return {...s,shirt:e.receipt.item};
  if(e.op==='return'&&e.near===true&&s.shirt&&e.receipt?.ok===true&&e.receipt.receipt==='first_voyage_redcoat_v1'&&e.receipt.item===s.shirt)return next();
  break;
 case 1:case 2:if(e.op==='inspectGear'&&e.near===true&&e.value===(s.stage===1?'cutlass':'navy'))return next();break;
 case 3:if(e.op==='paint'&&e.near===true&&e.applied===true)return next();break;
 case 4:
  if(e.op==='pickup'&&e.near===true&&!s.cask)return {...s,cask:true};
  if(e.op==='deliver'&&e.near===true&&s.cask)return next();break;
 case 5:
  if(e.op==='lamp'&&e.near===true&&beacons.some(b=>b.id===e.value)&&!s.lamps.includes(e.value)){
   const lamps=[...s.lamps,e.value];return lamps.length===4?next():{...s,lamps};
  }break;
 case 6:if(e.op==='inspect'&&e.near===true&&e.hull>0)return next();break;
 case 7:if(e.op==='haul'&&e.paid===true)return next();break;
 case 8:if(e.op==='patrol'&&e.paid===true&&validFort(e.spawn)&&!s.fort.includes(e.spawn)){
  const fort=[...s.fort,e.spawn];return fort.length===4?next():{...s,fort};
 }break;
 }
 return s;
}
