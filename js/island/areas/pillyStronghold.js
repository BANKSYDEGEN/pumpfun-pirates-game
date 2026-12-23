// Bell & Bone. All art and collision below use the same east/south offsets
// from the treasury. The graded ground is the floor, including under the dig.
import {buildGuildHall,beginGuildHall,tickGuild,disposeGuildHall} from '../guildFinish.js';
import {hitBox} from './roostSite.js';

const X=-452,Y=6.5,Z=596, sides=[-1,1], pad=[-524,-380,556,636,Y,12];
export const inStronghold=(x,z)=>x>=pad[0]&&x<=pad[1]&&z>=pad[2]&&z<=pad[3];
const solids=[];
function part(type,x,z,w,d,h,lo=-.35){solids.push({type,x,z,w,d,h,lo});}
for(const a of sides){
  for(const b of sides){
    part('watch',a*62,b*29,10,10,13);
    part('wall',a*31,b*32,52,2,5.1);
    part('wall',a*65,b*14,2,20,5.1);
    part('gate',a*6,b*32,3,4,8);
    part('pier',a*6,b*4,1.5,1.5,6.9);
    part('stores',a*22,b*14,4,7,2.2);
    part('cover',a*44,b*20,9,2,1.6);
    part('cargo',a*55,b*18,3,3,2.7);
    part('cover',a*11,b*22,7,2,1.6);
  }
  part('lintel',0,a*32,9,3.6,7.2,4.8);
  part('vault',a*6,0,1.4,7,4.4);
  part('loot',a*4.4,0,1.7,5.2,1.3);
  part('beam',0,a*4,11,1.35,6.7,5.4);
}
part('ceiling',0,0,14,10,7,6.65);

export function strongholdHit(o,d,min,max){
  const x=o[0]-X,y=o[1]-Y,z=o[2]-Z;
  if(hitBox(x,y,z,...d,68,35,-.4,13,min,max)==null)return null;
  let closest=null;
  for(const q of solids){
    const a=hitBox(x-q.x,y,z-q.z,...d,q.w/2,q.d/2,q.lo,q.h,min,closest??max);
    if(a!=null)closest=a;
  }
  return closest;
}

const rock=0x767066, ash=0x494448, sandstone=0xccaa75, chalk=0xffefbe, coal=0x1b2226,
  spruce=0x103638, mint=0x23db92, jade=0x097b5d, gold=0xeab554, copper=0x975437,
  beam=0x4e2d21, oak=0x86532e, pine=0xab7544, tile=0x175457;
const site={id:'pilly_stronghold',dress(P,_,{low,far}){
  const B=P.box,R=P.rod,detail=!low&&!far;
  function lamp(x,y,z){
    if(far)return;
    B('iron',coal,x,y,z,.54,1.15,.54);
    B('light',0xffbc49,x,y,z,.59,.73,.59);
    B('brass',gold,x,y+.55,z,.7,.11,.7);
    P.lamp(x,y,z,1.3);
  }
  // Two-tone capsule standards face both approaches.
  function flag(x,y,z,k=1){
    R('wood',beam,[x,y,z],[x,y+6*k,z],.12*k,6);
    B('cloth',spruce,x+2.5*k,y+4.2*k,z,5*k,3.1*k,.13);
    for(const h of [2.72,5.68])B('cloth',gold,x+2.5*k,y+h*k,z,5*k,.11*k,.16);
    const pt=t=>[x+(2.47+t)*k,y+(4.2+.58*t)*k,z];
    R('paint',mint,pt(-1.03),pt(0),.59*k,10);
    R('paint',chalk,pt(0),pt(1.03),.59*k,10);
    for(const s of sides)R('paint',s===1?chalk:mint,pt(s*1.02),pt(s*1.39),.59*k,10,.19*k);
  }
  function roof(x,y,z,w,d,rise){
    B('wood',beam,x,y,z,w,.44,d);
    B('copper',gold,x,y+.23,z,w+.08,.16,d+.08);
    const corners=[[1,1],[1,-1],[-1,-1],[-1,1]].map(([a,b])=>[x+a*w/2,y+.32,z+b*d/2]);
    const peak=[x,y+rise,z];
    for(let i=0;i<4;i++){
      P.tri('tile',i%2?tile:spruce,corners[i],corners[(i+1)%4],peak);
      if(!far)R('copper',copper,corners[i],peak,.15,5);
    }
  }
  function crate(x,z,w,d,h){
    B('wood',oak,x,h/2,z,w,h,d);
    if(far)return;
    for(const a of sides){
      B('wood',pine,x,h/2+a*(h/2-.16),z,w+.08,.28,d+.1);
      for(const b of sides)B('wood',beam,x+a*(w/2-.13),h/2,z+b*(d/2-.13),.34,h,.34);
      if(detail)R('wood',pine,[x-w*.46,.2,z+a*d/2],[x+w*.46,h-.2,z+a*d/2],.15,4);
    }
  }
  for(const {type,x,z,w,d,h,lo} of solids){
    switch(type){
      case 'watch':{
        B('stone',rock,x,5,z,10,10.8,10);
        B('stone',ash,x,1,z,10.5,2.6,10.5);
        B('stone',sandstone,x,8.5,z,10.9,.63,10.9);
        B('wood',beam,x,9.55,z,11.6,1.45,11.6);
        B('paint',spruce,x,11.5,z,9.9,3,9.9);
        for(const a of sides){
          B('shadow',coal,x,11.74,z+a*5,8.7,1.58,.14);
          B('shadow',coal,x+a*5,11.74,z,.14,1.58,8.7);
          if(!far)for(const i of [-1,0,1]){
            B('wood',oak,x+i*4.54,11.63,z+a*5,.51,3.4,.53);
            B('wood',oak,x+a*5,11.63,z+i*4.54,.53,3.4,.51);
            B('iron',coal,x+3*i,6.3,z+a*5,.46,1.84,.16);
            B('iron',coal,x+a*5,6.3,z+3*i,.16,1.84,.46);
          }
          if(!far)for(const b of sides){
            B('stone',sandstone,x+a*4.7,5.47,z+b*4.7,.94,6,.94);
            if(detail)for(let i=0;i<5;i++)B('brick',rock,x+a*4.7,3+i*1.2,z+b*4.7,1.1,.46,1.1);
          }
        }
        roof(x,13,z,12.6,12.6,4.9);flag(x,17.6,z,1.3);break;
      }
      case 'wall':{
        const wide=w>d,len=Math.max(w,d);
        B('stone',ash,x,1,z,w,2.7,d);
        B('stone',sandstone,x,2.32,z,w+.18,.31,d+.18);
        B('wood',oak,x,3.68,z,wide?w:1.24,2.74,wide?1.24:d);
        if(far)break;
        const n=Math.round(len/(low?2.1:1.04));
        for(let i=0;i<n;i++){
          const t=len*((i+.5)/n-.5),u=x+(wide?t:0),v=z+(wide?0:t),top=5.08+.18*Math.cos(i*13.3);
          if(detail)R('wood',[oak,pine,beam,oak][i%4],[u,2.45,v],[u,top,v],.64,6,.6);
          R('wood',i%3?pine:oak,[u,top-.18,v],[u,top+.98,v],.61,5,.035);
        }
        for(const j of [2.9,4.51])B('wood',beam,x,j,z,w-.27,.34,d-.27);
        for(let i=0;i<len;i+=5){
          const t=i-len/2+.65;
          B('stone',rock,x+(wide?t:0),1.48,z+(wide?0:t),wide?1.03:2.6,3.4,wide?2.6:1.03);
        }
        break;
      }
      case 'gate':case 'pier':{
        B('stone',rock,x,h/2-.2,z,w,h+.4,d);
        for(const y of [.48,h-1.22,h-.22])B('stone',sandstone,x,y,z,w+.3,.57,d+.3);
        B('cloth',jade,x,h*.58,z+Math.sign(z)*d/2,w*.68,h*.51,.1);
        lamp(x,3.6,z+Math.sign(z)*(d/2+.28));
        if(type==='gate'){roof(x,h,z,3.9,4.8,2.4);flag(x,10.2,z,.85);}
        break;
      }
      case 'lintel':case 'beam':{
        B('wood',beam,x,(lo+h)/2,z,w,h-lo,d);
        if(type==='lintel'){
          B('paint',spruce,x,6,z,w+.15,1.7,d+.17);
          for(const i of sides){
            B('brass',gold,x,6+i*.87,z,w+.26,.15,d+.26);
            if(!far)P.sign('PILLY STRONGHOLD',x,6,z+i*1.93,8.8,1.6,chalk,spruce,i<0?Math.PI:0);
          }
        }else if(!far)P.sign('TREASURY',0,6.08,z+Math.sign(z)*.71,6.4,1.26,gold,spruce,z<0?Math.PI:0);
        break;
      }
      case 'ceiling':roof(x,6.9,z,16.3,11.7,6.6);flag(-1.7,12.5,0,1.65);break;
      case 'vault':{
        B('stone',ash,x,h/2,z,w,h,d);
        B('brass',gold,x,h,z,w+.1,.3,d+.1);
        for(let i=-2;i<=2;i++)B('iron',coal,x,5.42,z+i*1.29,.27,2.35,.27);
        break;
      }
      case 'loot':{
        for(const j of [-1,0,1]){
          const v=z+j*1.8;
          B('wood',copper,x,.48,v,1.55,1.04,1.62);
          B('brass',gold,x,1,v,1.63,.16,1.7);
          B('brass',0xffcf55,x,1.15,v,1.3,.23,1.45);
          if(!far)for(const s of sides){
            B('iron',coal,x,.53,v+s*.55,1.62,1.13,.15);
            B('brass',gold,x+s*.28,1.32,v,.45,.19,.92,.14*s);
            if(detail)for(let k=0;k<5;k++)B('glass',[0xff3c40,0x13d28c,0x63dfff][k%3],x+s*.4,1.46,v-.52+k*.24,.16,.2,.17,k,.4);
          }
        }
        break;
      }
      case 'cover':
        B('stone',rock,x,.67,z,w,1.67,d);
        B('stone',sandstone,x,1.48,z,w+.08,.25,d+.08);break;
      case 'stores':case 'cargo':
        crate(x,z,w,d,h);
        if(type==='stores'&&!far)for(const s of sides)B('iron',coal,x,h/2,z+s*d*.32,w+.13,h+.1,.19);
        break;
    }
  }
  // A brass compass on the packed earth marks the dig without blocking it.
  if(!far)for(let i=0;i<24;i++){
    const a=i*Math.PI/12;
    B('brass',gold,Math.cos(a)*2.56,.027,Math.sin(a)*2.56,i%3?.16:.55,.06,.59,-a);
  }
}};
function position(g){g.position.set(X,Y,Z);return g;}
function ready(ctx,near){
  const far=ctx.farPreview||pillyStronghold.buildFar();
  let inside=false;
  return {near,far,tick(t){tickGuild(t);},
    player(p,api){
      const entered=inStronghold(...p);
      if(!inside&&entered)api.toast?.('PILLY STRONGHOLD<br><small>Defeat 4 different guards in 5 minutes for a daily treasury chart.</small>',4600);
      inside=entered;
    },
    onDispose(){disposeGuildHall(near);disposeGuildHall(far);}
  };
}
export const pillyStronghold={
  id:site.id,rect:pad.slice(0,4),terrain:{pads:[pad]},nearRadius:[100,152],loadRadius:[147,202],farShowFloor:660,
  register(h){
    h.poi(site.id,'Pilly Stronghold',X,Z,{clear:10});
    for(const q of solids)h.addBox(X+q.x,Z+q.z,q.w,q.d,0,{y0:Y+q.lo,y1:Y+q.h});
  },
  buildFar(){return position(buildGuildHall(site,true,true));},
  build(ctx){return ready(ctx,position(buildGuildHall(site,ctx.low,false)));},
  *buildSteps(ctx){
    const job=beginGuildHall(site,ctx.low);let g;
    do{yield;g=job.step(ctx.low?2:3);}while(!g);
    return ready(ctx,position(g));
  },
  onPlayer(p,t,api,b){b.player(p,api);}
};
