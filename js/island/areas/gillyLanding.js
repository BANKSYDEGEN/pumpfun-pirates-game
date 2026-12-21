// Gilly's Fishing Supply. Geometry and gameplay use the same foot-space
// anchors. The shop opens south. The original cast faces north.
import * as T from 'three';
import { buildGuildHall,beginGuildHall,disposeGuildHall,tickGuild } from '../guildFinish.js';
import { garden } from '../courtGarden.js';
import { addPlant } from '../courtUnderstory.js';
import { gillyHouse } from './gillyHouse.js';
import { gillyTackle,gillyFittings } from './gillyTackle.js';
import { gillyPier,gillyRail } from './gillyPier.js';
import { gillySkiff,gillyCleats } from './gillySkiff.js';
import { LANDING_Y as Y,PIER,HOUSE,SIGN,PLATFORMS,landingDecks } from './gillySite.js';

const sill=0x633825,elm=0x70401e,teal=0x15484b,salt=0xf8de99,brass=0xc4893f;
const boards=[0xa67347,0xae7b4c,0x976241,0xb48759,0xa16f45,0x99643a];
const shift=([X,Z],items)=>items.map(([x,z,w,d,a=0])=>[x+X,z+Z,w,d,a]);
export const fisherySolids=[
  ...shift(HOUSE,[[0,-3.85,10.3,.3],[-4.99,0,.3,8],[4.99,0,.3,8],
    [-4.95,3.82,.32,.32],[4.95,3.82,.32,.32],[-.37,3.82,.24,.24],...gillyFittings]),
  ...shift(PIER,gillyRail),
  [SIGN[0],SIGN[1],.36,.36,0]
];
export function registerFishery(h){
  for(const d of landingDecks())h.addDeck(d);
  for(const [x,z,w,d,a] of fisherySolids)h.addBox(x,z,w,d,a,{y0:Y-.25,y1:Y+4.3});
  h.poi('gilly_shop','Gilly’s Fishing Supply',...HOUSE,{clear:9});
}

function veranda(P,{low,far},H){
  const B=P.box,R=P.rod;
  for(const [,a,b,c,d] of PLATFORMS.slice(1)){
    const A=a-HOUSE[0],C=c-HOUSE[1],l=b-a,w=d-c,u=A+l/2,v=C+w/2;
    B('wood',sill,u,far?-.135:-.216,v,l,far?.27:.212,w);
    B('wood',elm,u,-.49,C+.15,l,.68,.25);
    for(const s of [-1,1]){
      B('wood',sill,u+s*(l/2-.088),-.375,v,.171,.65,w-.03);
      B('wood',elm,u+s*(l/2-.104),-.054,v,.204,.108,w);
    }
    if(far)continue;
    const n=Math.ceil((l-.416)/(low?.48:.328)),step=(l-.416)/n;
    for(let i=0;i<n;i++){
      const x=A+.208+step*(i+.5),h=low?w:w*(.38+.09*((i*5)%4));
      for(const [z,len] of [[C,h],[C+h,w-h]]){
        if(len<.001)continue;
        B('wood',boards[(i*7+(z>C?3:0))%6],x,-.06,z+len/2,step-.011,.12,len-.012);
        if(!low&&z===C&&i%2===0)for(const dx of [-.073,.073])
          B('iron',0x513424,x+dx,.002,C+.112,.028,.006,.028);
      }
    }
    if(c< -64)for(let i=0;i<=5;i++){
      const x=A+.152+(l-.304)*i/5;
      R('wood',elm,[x,-1.24,C+.016],[x,-.12,C+.016],.157,7);
      B('wood',sill,x,-.79,C+.41,.133,.156,1.276,0,-.72);
    }
  }
  // Brass registration strips on the seam between the shore and boarding planks.
  B('wood',elm,-3.25,-.14,5.987,18.5,.254,.072);
  if(far)return;
  B('brass',brass,-3.25,.003,5.905,18.405,.011,.049);
  for(const d of [-1,1]){
    B('brass',brass,-7.5+d*1.528,.004,4.012,.052,.012,3.72);
    B('brass',brass,1.5+d*1.534,.004,4.993,.052,.012,1.685);
  }
  // A ship's directional fingerboard at the fork. No poles in either lane.
  const x=SIGN[0]-HOUSE[0],z=SIGN[1]-HOUSE[1],y=H(...SIGN)-Y;
  B('wood',elm,x,y+1.19,z,.234,2.93,.234);
  for(const t of [.24,.62,2.405])B('brass',brass,x,y+t,z,.273,.081,.273);
  for(const [h,label,s] of [[1.99,'GILLY’S',1],[1.397,'CASTING PIER',1]]){
    B('wood',sill,x,y+h,z+.165,2.53,.567,.17);
    P.sign(label,x,y+h,z+.262,2.465,.507,salt,teal);
    P.tri('wood',elm,[x+s*1.26,y+h-.28,z+.25],[x+s*1.556,y+h,z+.25],[x+s*1.26,y+h+.28,z+.25]);
  }
  R('brass',brass,[x,y+2.68,z-.036],[x,y+2.68,z+.191],.379,low?10:22);
  P.crest(x,y+2.68,z+.203,.721,salt,teal);
}

const skiff=[-212,20.06,-93.5];
export function fisherySections(H,{playableCanoe=true}={}){
  const site=(id,x,y,z,dress)=>({id,anchor:[x,y,z],grade:0,dress(P,s,opts){dress(P,opts);}});
  return [
    site('gilly_supply',HOUSE[0],Y,HOUSE[1],(P,o)=>{veranda(P,o,H);gillyHouse(P,o);gillyTackle(P,o);}),
    site('gilly_jetty',PIER[0],Y,PIER[1],(P,o)=>{
      gillyPier(P,{...o,H:(x,z)=>H(PIER[0]+x,PIER[1]+z)-Y,water:20.05-Y});
      for(const [, ,z] of gillyCleats)
        P.rod('iron',0x393833,[-5.336,-.175,-30.5+z],[-5.5,-.175,-30.5+z],.075,7);
    }),
    ...(!playableCanoe?[site('gilly_dory',...skiff,gillySkiff)]:[])
  ];
}

function beds(root,H,low){
  const g=garden();
  // Keep both beach approaches free. Clumps follow the ground, not the dock deck.
  const patches=[[-211.38,-57.24],[-212.52,-56.71],[-215.05,-56.63],
    [-209.62,-65.09],[-210.42,-66.3],[-212.64,-64.82],[-188.91,-59.65],
    [-190.08,-62.8],[-189.53,-65.25],[-190.33,-69.64],[-193.49,-72.37]];
  for(let i=0;i<patches.length;i++){
    const [x,z]=patches[i];
    for(let j=0;j<(low?2:4);j++){
      const u=x+.56*Math.sin(i*5+j*2),v=z+.45*Math.cos(i*9+j*2);
      addPlant(g,['fern','ginger','bromeliad','ti'][(i+j)%4],u,H(u,v)-.047,v,.69+.19*((i*11+j)%4),i*27+j+89,low);
    }
  }
  return g.finish(root,'lakeshore',low);
}
// Two short hawsers follow the skiff at both ends. The pier and ladder stay fixed.
function mooring(root){
  const mat=new T.MeshStandardMaterial({color:0xb19061,roughness:.85});
  const geo=new T.CylinderGeometry(.026,.026,1,6);
  const up=new T.Vector3(0,1,0),delta=new T.Vector3(),pt=new T.Vector3();
  const lines=gillyCleats.map(q=>{
    const mesh=new T.Mesh(geo,mat);mesh.name='gilly_mooring';mesh.userData.noMerge=true;mesh.userData.noFreeze=true;
    root.add(mesh);
    return {mesh,end:new T.Vector3(...q),start:new T.Vector3(-210.5,Y-.175,skiff[2]+q[2])};
  });
  return {update(boat){
    for(const {mesh,end,start} of lines){
      pt.copy(end).applyQuaternion(boat.quaternion).add(boat.position);
      mesh.position.lerpVectors(pt,start,.5);delta.subVectors(pt,start);
      mesh.scale.y=delta.length();mesh.quaternion.setFromUnitVectors(up,delta.normalize());
    }
  },dispose(){mat.dispose();geo.dispose();for(const q of lines)q.mesh.removeFromParent();}};
}
function place(g,s,root){
  g.position.set(...s.anchor);g.userData.noMerge=true;
  if(s.id==='gilly_dory')g.userData.noFreeze=true;
  root.add(g);return g;
}
export function buildFishery({near,far,low,H,instant=false,playableCanoe=typeof location==='undefined'||!/[?&]sailall=0(?:&|$)/.test(location.search)}){
  const sections=fisherySections(H,{playableCanoe});
  const proxy=new T.Group();proxy.name='lagoon_pier_proxy';proxy.userData.noMerge=true;
  const distant=sections.map(s=>place(buildGuildHall(s,true,true),s,proxy));
  far.add(proxy);
  const shell=proxy.clone();near.add(shell);
  shell.children.forEach(o=>o.userData.noMerge=true);
  const detail=[],jobs=sections.slice(),ropes=playableCanoe?null:mooring(near);
  let job=null,plant=null,closed=false;
  function step(budget){
    if(!jobs.length)return;
    const s=jobs[0];
    job ||= beginGuildHall(s,low);
    const built=job.step(budget);
    if(!built)return;
    shell.children[detail.length].visible=false;
    detail.push(place(built,s,near));job=null;jobs.shift();
    if(!jobs.length)plant=beds(near,H,low);
  }
  function tick(t,cam){
    if(closed)return;
    const dt=cam?Math.hypot(cam.x+201,cam.z+73):0;
    if(jobs.length&&dt<(low?65:102))step(low?2.4:4);
    tickGuild(t);
    if(ropes){
      const boat=detail[2]||shell.children[2];
      boat.position.y=skiff[1]+.043*Math.sin(1.26*t)+.011*Math.sin(2.3*t);
      boat.rotation.set(.012*Math.sin(t*.95),.017*Math.sin(t*.57),.041*Math.cos(t*1.27));
      ropes.update(boat);
    }
  }
  if(instant)while(jobs.length)step(Infinity);
  tick(0,{x:1e4,z:1e4});
  return {detail,proxy,tick,dispose(){
    if(closed)return;closed=true;
    ropes?.dispose();shell.removeFromParent();proxy.removeFromParent();
    for(const g of [...distant,...detail])disposeGuildHall(g);
    if(plant){plant.removeFromParent();plant.geometry.dispose();}
  }};
}
