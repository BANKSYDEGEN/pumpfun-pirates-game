import { populationEnabled, populationDensity, populationBudget } from '../worldPopulation.js';
// Harbor residents follow the sky clock. Conversation can pause a route,
// but these civilians never acquire a combat target.
import * as T from 'three';
import { skyPhase } from '../skyCycle.js';
import { pirateFigure } from '../pirates.js';
import { setBodyLook } from '../pirateGear.js';
import { rig, arm, eul } from '../onfoot/swimPose.js';
// Town-local lanes. Keep the shopkeepers and casino cast separate from
// these passing customers: the new routes stay outside those interiors.
export const HARBOR_RESIDENTS = [
 {id:'mara',role:'shop',zone:'plaza',female:true,look:['shirt','bandana',3,5],path:[[-49,-26],[-49,-33.6],[-47,-33.6],[-47,-42],[-49,-42.9]]},
 {id:'inez',role:'shop',zone:'plaza',female:true,look:['coat','none',7,1],path:[[-39,-26],[-39,-32],[-38.5,-42.4]]},
 {id:'tobias',role:'shop',zone:'plaza',look:['shirt','tricorn',5,4],path:[[19.5,-26],[19.5,-32],[20.5,-36.9]]},
 {id:'bea',role:'shop',zone:'plaza',female:true,look:['shirt','none',2,3],path:[[47,-26],[47,-34.2]]},
 {id:'otto',role:'shop',zone:'plaza',look:['coat','bicorne',4,2],path:[[73.2,-26],[73.2,-34.2]]},
 {id:'fin',role:'fish',zone:'dock',look:['shirt','bandana',6,1],path:[[6,12],[6,25],[6,55.8]]},
 {id:'lena',role:'fish',zone:'dock',female:true,look:['shirt','none',4,4],path:[[58,12],[58,25],[58,55.8]]},
 {id:'barnaby',role:'work',zone:'dock',look:['tank','bandana',8,2],path:[[-46,10],[-46,25],[-46,48]]},
 {id:'ada',role:'work',zone:'dock',female:true,look:['shirt','bandana',5,1],path:[[-98,10],[-98,25],[-98,48]]},
 {id:'eli',role:'walk',zone:'plaza',look:['coat','none',4,3],path:[[12,-26],[35,-26],[56,-26],[86,-26]]},
 {id:'rosa',role:'social',zone:'plaza',female:true,look:['coat','tricorn',7,4],path:[[20,-16],[20,-10],[43,-10],[43,-17]]},
 {id:'jack',role:'social',zone:'plaza',look:['shirt','bicorne',2,5],path:[[48,-12],[58,-12],[75,-12]]},
 {id:'mateo',role:'work',zone:'dock',look:['tank','none',6,3],path:[[-151,15],[-150,6],[-127,5],[-103,5]]},
 {id:'nora',role:'walk',zone:'dock',female:true,look:['shirt','bandana',3,2],path:[[-40,5],[-15,5],[15,5],[44,5],[70,5]]},
 {id:'lev',role:'courier',zone:'hill',look:['shirt','none',5,3],path:[[4,-71],[4,-85],[4,-102]]},
 {id:'silas',role:'work',start:.66,zone:'hill',look:['shirt','tricorn',4,5],path:[[8,-65],[8,-83],[8,-97],[7,-118],[8,-139]]},
 {id:'effie',role:'walk',start:.52,zone:'hill',female:true,look:['coat','bandana',5,2],path:[[3,-105],[3,-121],[3,-139],[4,-158],[4,-180],[5,-194]]},
 {id:'tom',role:'watch',zone:'hill',look:['coat','bicorne',6,4],path:[[8,-157],[8,-175],[8,-198]]},
 {id:'celia',role:'social',zone:'tavern',female:true,look:['shirt','bandana',3,3],path:[[84,-16],[89,-18],[93,-23],[99,-24.5],[102,-24.5]]},
 {id:'owen',role:'tavern',zone:'tavern',look:['coat','tricorn',7,1],path:[[98,-21],[99,-22.9],[102,-22.9]]},
 {id:'hazel',role:'watch',zone:'tavern',female:true,look:['coat','none',4,1],path:[[98,-26],[99,-25.1],[102,-25.1]]},
];
const DAY=24;
// Campaign follows Bea and Barnaby; retain other named working/story
// contacts rather than hiding a valid quest or shop as scenery.
const protectedResidentIds=new Set(['barnaby','ada','silas','lev']);
export const essentialHarborResident=d=>d.role==='shop'||protectedResidentIds.has(d.id);
export function harborBudget(quality){return quality==='low'?3:quality==='ultra'?7:5;}
export function dutyFor(role,hour,offset=0){
 const h=((hour+offset)%DAY+DAY)%DAY;
 if(role==='fish') return h>=4.5&&h<12.5||h>=15&&h<18.5?'fish':h>=22||h<4?'off':'rest';
 if(role==='shop') return h>=8&&h<18?'shop':h>=18&&h<21?'drink':h>=21||h<6.5?'off':'rest';
 if(role==='work') return h>=6&&h<18?'work':h>=18&&h<21?'drink':h>=23||h<5?'off':'rest';
 if(role==='social')return h>=17&&h<23?'drink':h>=8&&h<17?'walk':'off';
 if(role==='tavern')return h>=16&&h<24||h<1?'drink':h>=10&&h<16?'walk':'off';
 if(role==='courier')return h>=7&&h<23?'walk':'off';
 if(role==='watch')return h>=20||h<5.5?'walk':'off';  // Late travelers, not combat guards.
 return h>=7&&h<22?'walk':'off';
}
const cycles=duty=>duty==='shop'||duty==='work'||duty==='walk';
const endsAtFar=(duty,def)=>duty==='fish'||cycles(duty)||(duty==='drink'&&(def.role==='social'||def.role==='tavern'));
export function routeFrom(path,convert=(x,z)=>[x,z]){
 const points=path.map(([x,z])=>convert(x,z)),cum=[0];
 for(let i=1;i<points.length;i++)cum.push(cum[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
 return {points,cum,length:cum.at(-1)};
}
export function routePoint(route,distance,out={}){
 const d=Math.max(0,Math.min(route.length,distance));let i=1;while(i<route.cum.length-1&&d>route.cum[i])i++;
 const a=route.points[i-1],b=route.points[i],len=route.cum[i]-route.cum[i-1],f=len>0?(d-route.cum[i-1])/len:0;
 out.x=a[0]+(b[0]-a[0])*f;out.z=a[1]+(b[1]-a[1])*f;out.yaw=Math.atan2(b[0]-a[0],b[1]-a[1]);return out;
}
export function makeResident(def,route,i,hour){
 const offset=((i*29)%9-4)*.14,duty=dutyFor(def.role,hour,offset),cycle=cycles(duty);
 const d=endsAtFar(duty,def)&&!cycle?route.length:cycle?route.length*(def.start??((i*.37)%1)):0;
 return {def,route,offset,d,goal:endsAtFar(duty,def)?route.length:0,duty,wait:0,position:routePoint(route,d),moving:false,version:0,visible:false,fig:null,y:0,yaw:0,checkedAt:-Infinity};
}
export function stepResident(a,hour,dt){
 if(a.talking){
   a.active=true;a.moving=false;a.action='shop';
   if(a.lookAt)a.yaw=Math.atan2(a.lookAt.x-a.position.x,a.lookAt.z-a.position.z);
   return a;
 }
 if(a.shelter && (a.def.role==='fish'||a.def.role==='work')){
   a.duty='shelter';a.goal=0;a.wait=0;
   a.moving=a.d>.001;a.d=Math.max(0,a.d-dt*2.5);routePoint(a.route,a.d,a.position);
   a.yaw=a.position.yaw+Math.PI;a.active=true;a.action=a.moving?'walk':'idle';return a;
 }
 const duty=dutyFor(a.def.role,hour,a.offset),cycle=cycles(duty);
 if(duty!==a.duty){a.duty=duty;a.wait=0;a.goal=endsAtFar(duty,a.def)?a.route.length:0;}
 a.wait=Math.max(0,a.wait-dt);const delta=a.goal-a.d,speed=a.def.role==='work'?1.2:1.45;
 const advance=Math.min(Math.abs(delta),dt*speed); a.moving=advance>1e-5;
 a.d+=Math.sign(delta)*advance;routePoint(a.route,a.d,a.position);
 if(a.moving)a.yaw=a.position.yaw+(delta<0?Math.PI:0);
 if(Math.abs(a.goal-a.d)<1e-5){
   if(a.moving){a.wait=duty==='shop'?(a.goal===0?7:24):duty==='work'?7:duty==='walk'?5:0;a.moving=false;}
   if(cycle&&a.wait<=0)a.goal=a.goal===0?a.route.length:0;
 }
 a.action=a.moving?(duty==='work'&&delta>0?'carry':'walk'):duty==='fish'&&a.d>=a.route.length-.02?'fish':duty==='drink'?'drink':duty==='shop'&&a.d>=a.route.length-.02?'shop':'idle';
 if(!a.moving&&a.action==='fish')a.yaw=routePoint(a.route,a.route.length,a.position).yaw;
 if(!a.moving&&a.action==='shop')a.yaw=routePoint(a.route,a.route.length,a.position).yaw;
 a.active=duty!=='off'||a.d>.02;return a;
}
function createProps(){
 const wood=new T.MeshStandardMaterial({color:0x593727,roughness:.84}),metal=new T.MeshStandardMaterial({color:0xb99557,roughness:.38,metalness:.5});
 const rodGeo=new T.CylinderGeometry(.012,.031,1.9,6),reelGeo=new T.CylinderGeometry(.071,.071,.045,8),mugGeo=new T.CylinderGeometry(.075,.06,.15,9),crateGeo=new T.BoxGeometry(.43,.35,.32),strapGeo=new T.BoxGeometry(.038,.36,.33);
 const lineMat=new T.LineBasicMaterial({color:0xa7b2a9,transparent:true,opacity:.74});
 function prop(){const root=new T.Group(),rod=new T.Group(),mug=new T.Group(),box=new T.Group();
 const pole=new T.Mesh(rodGeo,wood);pole.position.y=.89;rod.add(pole);const reel=new T.Mesh(reelGeo,metal);reel.rotation.z=Math.PI/2;reel.position.y=.14;rod.add(reel);
 const cup=new T.Mesh(mugGeo,wood);cup.position.y=.07;mug.add(cup);const band=new T.Mesh(reelGeo,metal);band.position.y=.07;band.rotation.x=Math.PI/2;band.position.x=.075;mug.add(band);
 box.add(new T.Mesh(crateGeo,wood));for(const x of [-.13,.13]){const s=new T.Mesh(strapGeo,metal);s.position.x=x;box.add(s);}
 const cordGeo=new T.BufferGeometry();cordGeo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(6),3));const cord=new T.Line(cordGeo,lineMat);cord.frustumCulled=false;root.add(rod,mug,box,cord);root.visible=false;return {root,rod,mug,box,cord,dispose:()=>cordGeo.dispose()};}
 return prop;
}
export function installActivity(p,fig,a,props){
 const r=rig(p);if(!r)return;const {B,R,dir}=r,S=Object.fromEntries(['upperarm.R','forearm.R','upperarm.L','forearm.L','head'].map(k=>[k,new T.Quaternion()]));
 const hand=new T.Vector3(),right=new T.Vector3(),left=new T.Vector3(),tip=new T.Vector3();let elapsed=0,last='';
 function handPoint(side,into){const b=B['forearm.'+side];const s=side==='R'?-1:1;into.set(s*b.position.length()*.88,0,0);b.localToWorld(into);fig.worldToLocal(into);return into;}
 p.addPost('harborResident',function(dt){
  if(!fig.visible)return;elapsed+=Math.min(.1,dt);const mode=a.action;const changed=mode!==last;if(changed){last=mode;elapsed=0;}
  const fish=mode==='fish',drink=mode==='drink',carry=mode==='carry',shop=mode==='shop';
  props.root.visible=fish||drink||carry;props.rod.visible=props.cord.visible=fish;props.mug.visible=drink;props.box.visible=carry;
  if(!(fish||drink||carry||shop))return;
  if(fish){const pull=Math.max(0,Math.sin(elapsed*1.2))**7;arm(S,R,dir,'R',.38,-.36+.22*pull,.85,.74+.58*pull);arm(S,R,dir,'L',.4,-.52,.75,.54);}
  else if(drink){const sip=Math.max(0,Math.sin(elapsed*.58))**8;arm(S,R,dir,'R',.36,-.64+.67*sip,.53,.84+.91*sip);eul(S,R,'head',-.11*sip,0,0);B.head.quaternion.slerp(S.head,.8);}
  else if(carry){arm(S,R,dir,'R',.34,-.43,.8,1.22);arm(S,R,dir,'L',.34,-.43,.8,1.22);}
  else {const g=Math.max(0,Math.sin(elapsed*.8))**3;arm(S,R,dir,'R',.6,-.74+.28*g,.22+.6*g,.4+.8*g);eul(S,R,'head',.13+.08*Math.sin(elapsed*.9),.24*Math.sin(elapsed*.48),0);B.head.quaternion.slerp(S.head,.72);}
  const bones=fish||carry?['upperarm.R','forearm.R','upperarm.L','forearm.L']:['upperarm.R','forearm.R'];for(const k of bones)B[k].quaternion.slerp(S[k],.86);
  // Shop gestures don't hold a prop. The renderer will update the bones.
  // For other activities localToWorld/worldToLocal refresh precisely the
  // ancestor chains of the hands and figure, not the whole dressed rig.
  if(shop)return;
  handPoint('R',right);
  if(fish){props.rod.position.copy(right);props.rod.rotation.x=.95+.12*Math.sin(elapsed*1.1);props.rod.updateMatrix();tip.set(0,1.83,0).applyMatrix4(props.rod.matrix);const a=props.cord.geometry.attributes.position;a.setXYZ(0,tip.x,tip.y,tip.z);a.setXYZ(1,tip.x,-1.5,tip.z+3.4);a.needsUpdate=true;}
  else if(drink)props.mug.position.copy(right);
  else if(carry){handPoint('L',left);props.box.position.copy(hand.copy(right).add(left).multiplyScalar(.5));props.box.position.z+=.08;}
 },7);
}
export function createHarborLife({parent,layout,quality,ground,water,blocked,allowArt=null,makeFigure=pirateFigure,clock=skyPhase}){
 const group=new T.Group();group.name='harbor_daily_life';group.userData.live=true;parent.add(group);
 const limit=harborBudget(quality),radius=quality==='low'?42:quality==='ultra'?84:68;const init=clock()*24;
 const residents=HARBOR_RESIDENTS.map((d,i)=>makeResident(d,routeFrom(d.path,(x,z)=>layout.footToHarbor(...layout.CO.t2w(x,z))),i,init));
 let props=null,last=-1,lastBuild=-Infinity,hour=init,phaseCheck=-Infinity,frame=0,priorAmbient=true;
 const chosen=[];
 function release(a){if(a.fig){a.fig.userData.dispose?.();a.fig.removeFromParent();a.props?.dispose();a.fig=a.props=null;}a.visible=false;}
 function build(a){props??=createProps();const [outfit,hat,skin,hair]=a.def.look;const prop=props();a.props=prop;
  const intro=a.intro=allowArt&&!essentialHarborResident(a.def)?{ready:false,started:last}:null;
  a.fig=makeFigure({worldLitWardrobe:true,low:true,v8Display:quality!=='low',female:!!a.def.female,height:1.7+(a.def.id.length%3)*.045,clip:'idle',gear:{outfit,hat,pants:'classic_pants',boots:'boots_classic',outfitColor:1+(a.def.id.charCodeAt(0)%12)},onReady:(p,dressed)=>{if(!a.fig||a.props!==prop)return;setBodyLook(p,{skinColor:skin,hairColor:hair,eyeColor:2});installActivity(p,a.fig,a,prop);const trim=()=>p.root.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=false;});trim();Promise.resolve(dressed).then(trim).catch(()=>{}).then(()=>{if(intro)intro.ready=true;});}});
  a.fig.name='harbor_resident_'+a.def.id;a.fig.userData.harborResident=true;a.fig.add(prop.root);group.add(a.fig);a.fig.visible=false;
 }
 function update(cam,t){if(!cam||!Number.isFinite(t))return;const dt=last<0?0:Math.max(0,Math.min(.1,t-last));last=t;
   if(t-phaseCheck>.5||t<phaseCheck){phaseCheck=t;hour=clock()*24;}
   for(const a of residents)stepResident(a,hour,dt);
   const ambient=populationEnabled('residents'), changed=ambient!==priorAmbient;priorAmbient=ambient;
   if(frame++%5===0||changed){chosen.length=0;for(const a of residents){
       if(!ambient&&!essentialHarborResident(a.def))continue;
       const d2=(a.position.x-cam.x)**2+(a.position.z-cam.z)**2;// Retain a resident across the distance threshold so adjacent actors do not
       // repeatedly evict and rebuild one another while the camera walks past.
       const r=radius+(a.fig?8:0);if(a.active&&cam.y<(a.def.zone==='hill'?40:28)&&d2<r*r)chosen.push({a,d2:a.talking?-1:Math.max(0,Math.sqrt(d2)-(a.fig?6:0))});}
     chosen.sort((a,b)=>a.d2-b.d2);
     const target=ambient?populationBudget(limit,quality==='low'?limit:quality==='ultra'?10:7,populationDensity('residents')):limit;
     if(target<limit){
       // Never hide a shop/story contact that would have been selected at
       // the normal density. Only reduce optional residents.
       const original=chosen.slice(0,limit),essential=original.filter(q=>essentialHarborResident(q.a.def));
       const optional=original.filter(q=>!essentialHarborResident(q.a.def)).slice(0,Math.max(0,target-essential.length));
       chosen.splice(0,chosen.length,...essential,...optional);chosen.sort((a,b)=>a.d2-b.d2);
     }else chosen.length=Math.min(target,chosen.length);
     const selected=new Set(chosen.map(q=>q.a));
     for(const a of residents)if(a.fig&&!selected.has(a))release(a);
     if(t-lastBuild>.24){const next=chosen.find(q=>!q.a.fig);if(next){build(next.a);lastBuild=t;}}
   }
   for(const {a} of chosen){const f=a.fig;if(!f)continue;
     const {x,z}=a.position,check=t-a.checkedAt>.2||t<a.checkedAt;
     // Keep slower water/obstacle probes and idle costs unchanged. A moving
     // drawn pirate on sloped Hill Street needs the floor at its current
     // X/Z, not the last probe's. Flat plaza/dock routes retain their cadence.
     if(check||(a.def.zone==='hill'&&a.visible&&(f.position.x!==x||f.position.z!==z)))a.y=ground(x,z);
     if(check){a.checkedAt=t;const w=water(x,z);a.visible=Number.isFinite(a.y)&&(w==null||w<a.y-.15)&&!blocked(x,z);}
     if(!a.visible||!a.active||!Number.isFinite(a.y)){f.visible=false;continue;}
     // Prepare distant civilians with their actual outfits before first draw.
     // Nearby, talking and mission residents never wait for background work.
     if(a.intro){
       if(!a.talking&&(x-cam.x)**2+(z-cam.z)**2>64){
         if(!a.intro.ready&&t-a.intro.started<2)continue;
         if(!allowArt(f))continue;
       }
       a.intro=null;
     }
     f.visible=true;f.position.set(x,a.y+.012,z);const angle=Math.atan2(Math.sin(a.yaw-f.rotation.y),Math.cos(a.yaw-f.rotation.y));f.rotation.y+=angle*Math.min(1,dt*9);f.userData.harborAction=a.action;const p=f.userData.v4;if(p)p.play(a.moving?'walk':'idle',{timeScale:a.def.role==='work'?.8:1,fade:.18});
   }
 }
 return {update,residents,group,limit,dispose(){for(const a of residents)release(a);group.removeFromParent();}};
}
