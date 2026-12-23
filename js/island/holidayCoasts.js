// All anchors are in Foot metres. Use actual lighthouse positions and
// coastal landmarks so seasonal props never change collision, loot or mission data.
import {STAR,CRIMSON,THORN,EMBER,BELL,SOUTH_ON} from './areas/southSites.js';
import {createTrimmings} from './winterCraft.js';
import {PALETTES,charm,egg,frame} from './holidayCraft.js';

const gold=0xe7ac50, dark=0x332337, ivory=0xffefbf, tau=2*Math.PI;
const palette=theme=>theme==='christmas'?[0xec3038,0xffce55,0x38cd87,0xfff9d6]:PALETTES[theme];
const signs=[-1,1], X=[1,0,0];
export const NORTH={id:'northern-sandbar',x:-150,z:-770};
export const PILLY={id:'pilly-fort',x:-452,z:596,y:6.5};
const at=(p,y)=>[p[0],p[1]+y,p[2]];
const round=(p,a,r,h)=>[p[0]+r*Math.sin(a),p[1]+h,p[2]+r*Math.cos(a)];

// Relief fittings, visible on both faces. A separate bell, heart, egg, compass,
// star or lantern hangs beneath each crest.
export function coastBadge(b,theme,p,u,r,variant=0){
  const f=frame(p,u,r), c=palette(theme);
  const bar=(a,d,w,k,e=w)=>b.rod(a,d,r*w,k,r*e,8);
  if(theme==='christmas'){
    for(const s of signs){
      const q=f(.32*s,.04), foot=f(.49*s,-.48);
      bar(f(.25*s,.48),q,.075,gold,.32);
      bar(q,foot,.32,0xefab36,.4);bar(foot,f(.51*s,-.59),.43,ivory);
      bar(f(.49*s,-.53),f(.52*s,-.74),.12,dark,.08);
      b.bulb(f(.52*s,-.73),0xffcd60,.08*r);
    }
    b.bow(f(0,.55),u,.58*r);
  }else if(theme==='halloween'){
    // Ribbed paper pumpkin with lit eyes, triangular nose and a jagged grin.
    const n=16;
    for(let i=0;i<n;i++){
      const a=tau*i/n;
      const lo=round(p,a,.45*r,-.67*r),mid=round(p,a,r,0),hi=round(p,a,.45*r,.67*r);
      const shade=i%2?0xd9480b:0xf58013;
      b.rod(lo,mid,.153*r,shade,.221*r,5);b.rod(mid,hi,.221*r,shade,.15*r,5);
    }
    bar(f(0,.58),f(.22,1),.185,0x658044,.10);
    for(const s of signs){
      const face=(x,y)=>f(x,y,s*(1.26-.3*Math.abs(y)-.34*x*x));
      for(const d of signs){
        b.triangle(face(d*.12,.12),face(d*.66,.14),face(d*.59,.42),0xffdd66);
        b.bulb(face(d*.43,.22),0xff8721,.095*r);
      }
      for(let i=0;i<6;i++){
        const x=(i-3)*.207, y=-.36+.36*x*x;
        bar(face(x,y),face(x+.207,-.36+.36*(x+.207)**2),.064,0xffb317);
        if(i%2)b.bulb(face(x,y),0xffbb28,r*.052);
      }
    }
  }else if(theme==='easter'){
    egg(b,p,r*.69,c[variant%c.length],c[(variant+2)%c.length],false);
    for(const d of signs)bar(f(.24*d,.63),f(.48*d,1.31),.143,0xffeacb,.07);
  }else{
    charm(b,theme,p,u,r,variant,true);
    if(theme==='valentine'){
      bar(f(-1.23,-.75,-.08),f(1.17,.73,-.08),.048,ivory);
      b.triangle(f(.83,.74),f(1.31,.86),f(1.07,.43),gold);
    }
    if(theme==='july')for(const s of signs){
      const v=f(.4*s,-.52),w=f(.73*s,-1.35),m=f(.35*s,-1.16);
      b.triangle(v,w,m,s>0?0x1c63d2:0xe62246);
      b.triangle(v,m,f(.21*s,-.48),ivory);
    }
    if(theme==='newyear')for(let i=0;i<12;i++){
      const a=i*tau/12;
      b.bulb(f(1.13*Math.sin(a),1.13*Math.cos(a)),c[i%c.length],.058*r);
    }
  }
}

// A lantern suspended from two stays, with a gilded frame and patterned
// gores. Built into the district pair, with no point lights or extra textures.
export function skyLantern(b,theme,p,r,low,index){
  const count=low?8:12, c=palette(theme);
  const sections=[[.045,-1.16],[.44,-.84],[.84,-.39],[1,.18],[.81,.67],[.47,.97],[.035,1.12]];
  const point=(i,j)=>round(p,tau*i/count,sections[j][0]*r,sections[j][1]*r);
  for(let i=0;i<count;i++){
    for(let j=0;j<sections.length-1;j++){
      const a=point(i,j),d=point(i+1,j),e=point(i+1,j+1),f=point(i,j+1);
      const hue=c[(i+index)%c.length],trim=j===0||j===5;
      const ink=trim?gold:theme==='halloween'?(i%2?0x372052:0x5e2770):
        theme==='july'&&j===4?0x23489e:hue;
      const light=(.62+.24*Math.cos(i*tau/count))*(.68+.081*j);
      b.triangle(a,d,e,ink,light);b.triangle(a,e,f,ink,light*.95);
      if(i%2===0)b.rod(a,f,.021*r,gold,.021*r,3);
      if(j===2||j===4)b.rod(a,d,r*.032,ivory,r*.032,3);
    }
    b.bulb(point(i,3),c[i%c.length],.058*r);
  }
  b.rod(at(p,1.04*r),at(p,1.29*r),r*.072,gold);
  b.bulb(at(p,1.31*r),ivory,r*.128);
  b.rod(at(p,-1.07*r),at(p,-1.67*r),r*.027,gold);
  coastBadge(b,theme,at(p,-1.86*r),X,.54*r,index);
  for(const s of signs)b.rod(round(p,s*1.57,.44*r,-.84*r),at(p,-1.43*r),.016*r,gold);
}
// A gilded wheel on a timber cradle for each beach. Count the spokes:
// eight at Sandbar, ten at Southstar, twelve at Crimson. The hubs change
// with the holiday and use the same light batch as the lighthouse.
export function festivalWheel(b,theme,p,u,index=0){
  const f=frame(p,u,1),pal=palette(theme),n=8+2*(index%3),m=n*3;
  const rim=(i,r,h=0)=>f(Math.sin(i*tau/m)*r,Math.cos(i*tau/m)*r,h);
  const oak=0x8d4925;
  for(const s of signs){
    b.rod(f(s*.67,-2.58),f(s*.67,-.877),.131,oak,.11,7);
    for(const h of [-1.2,-1.76])b.rod(f(s*.67,h),f(s*.67,h+.1),.149,gold,.145,7);
    b.rod(f(s*.67,-1.75),f(s*.12,-1.35),.072,oak);
  }
  for(let i=0;i<m;i++){
    const c=pal[(i+index)%pal.length];
    b.rod(rim(i,1.15),rim(i+1,1.15),.089,theme==='christmas'?0x0e663d:oak,.089,6);
    b.rod(rim(i,1.064),rim(i+1,1.064),.029,gold);
    for(const s of signs)b.bulb(rim(i,1.15,.103*s),c,.065);
    if(i%3===0){
      b.rod(rim(i,.87),rim(i,1.481),.068,gold,.078,6);
      b.rod(rim(i,1.33),rim(i,1.47),.098,oak,.079,6);
      b.bulb(rim(i,1.48),ivory,.092);
    }
  }
  coastBadge(b,theme,p,u,theme==='halloween' ? .751 : theme==='july' ? .707 : .813,index);
  for(const s of signs)b.rod(f(s*.55,.75),f(s*.31,.38),.028,gold);
}

function coastalBatch(theme,low){
  const b=createTrimmings(low),colors=palette(theme);
  return {
    crest:(...args)=>coastBadge(b,theme,...args),
    lantern:(p,r,i)=>skyLantern(b,theme,p,r,low,i),
    wheel:(p,u,i)=>festivalWheel(b,theme,p,u,i),
    rod:b.rod,
    swag(a,d,sag,scale=.5,offset=0){
      const x=d[0]-a[0],z=d[2]-a[2],L=Math.hypot(x,z);
      const q=t=>[a[0]+x*t,a[1]+(d[1]-a[1])*t-4*t*(1-t)*sag,a[2]+z*t];
      const n=Math.max(4,Math.ceil(L/(low?1.26:.91)));
      const u=[x/L,0,z/L];
      for(let i=0;i<n;i++){
        const p=q(i/n),v=q((i+1)/n);
        b.rod(p,v,.031,theme==='christmas'?0x184e39:dark);
        const col=colors[(i+offset)%colors.length];
        b.bulb(at(p,-.06),col,.105,.92);
        if(i%2===1 && scale && (L>7||theme==='july')){
          const atP=frame(p,u,.44);
          b.triangle(atP(-.47,0),atP(.47,0),atP(0,-1.16,.13),col);
        }
      }
      if(scale){
        const mid=q(.5);b.rod(mid,at(mid,-.24),.022,gold);
        coastBadge(b,theme,at(mid,-.24-scale*.79),u,scale,offset);
      }
    },
    finish(id,materials){
      const group=b.finish(id,materials);group.name=theme+'_'+id;
      group.children.forEach(o=>o.name=o.name.replace('winter_',theme+'_'));
      return group;
    }
  };
}

export function islandLights({CO}){
  const [x,z]=CO.t2w(CO.ISLET.lx,CO.ISLET.lz);
  return [{id:'harbor-sandbar',x,z,yaw:0},...(SOUTH_ON?[STAR,CRIMSON]:[])];
}
export function moreLaunchSites(options){
  const places=[PILLY,NORTH,...islandLights(options),EMBER,THORN,BELL];
  return places.map(({id,x,z},i)=>({id,x,y:options.ground(x,z)+21,z,spread:i===0?62:31,
    rise:26,radius:8.5,delay:.17*(i%5),seed:67+i*11}));
}

export function coastalSites(options,theme){
  const {ground:H}=options, sites=[];
  const district=(id,x,z,r,build)=>sites.push({id,x,z,r,build,makeBatch:low=>coastalBatch(theme,low)});
  const wheel=(b,x,z,yaw,i)=>b.wheel([x,H(x,z)+2.08,z],[Math.cos(yaw),0,Math.sin(yaw)],i);
  // The gallery lights keep their original rail and stair gap. Festoon the
  // outer stone base below the lens, avoiding the door side and all digs.
  for(const [i,t] of islandLights(options).entries()){
    district('shore-'+t.id,t.x,t.z,29,b=>{
      const base=H(t.x,t.z)-.15;
      const side=i===2?-1:1;
      wheel(b,t.x+side*8.3*Math.sin(t.yaw),t.z+side*8.3*Math.cos(t.yaw),-t.yaw,i);
      const angle=Math.atan2(-Math.sin(t.yaw),Math.cos(t.yaw));
      const rim=(j,h=5.4,r=2.31)=>[t.x+Math.cos(angle+j)*r,base+h,t.z+Math.sin(angle+j)*r];
      for(let j=0;j<16;j++){
        const a=tau*j/16;
        b.swag(rim(a),rim(a+tau/16),.043,0,j+i);
        if(j%2===0)b.rod(rim(a,5.4,1.55),rim(a),.044,gold);
        if(j%4===2){
          b.rod(rim(a),rim(a,4.78),.029,gold);
          b.crest(rim(a,4.55),[-Math.sin(angle+a),0,Math.cos(angle+a)],.55,j+i);
        }
      }
      for(const s of signs){
        const hook=rim(s*1.57,10.38), top=rim(s*1.57,21.9+i*1.55+s*1.4);
        top[0]+=-Math.sin(angle)*s*(9+i);top[2]+=Math.cos(angle)*s*(9+i);
        b.rod(rim(s*1.57,10.38,1.12),hook,.056,gold);
        b.rod(hook,at(top,-1.43*1.62),.027,gold);
        b.lantern(top,1.62,i+(s+1));
      }
    });
  }
  // Free-standing kites moored outside the two treasure marks on the north
  // beach. The posts stay on dry ground and the canopy never crosses the digs.
  district(NORTH.id,NORTH.x,NORTH.z,23,b=>{
    for(const s of signs){
      const x=NORTH.x+13*s,z=NORTH.z-6,base=[x,H(x,z)-.24,z],post=at(base,4.4);
      b.rod(base,post,.153,0x62361d,.084,8);
      const top=[x+2*s,14+s*1.7,z-3];
      b.rod(post,at(top,-1.43*1.86),.026,gold);
      b.lantern(top,1.86,s+2);
      b.swag(post,[-150,16.4,-786],1.18,.68,s+1);
    }
    b.lantern([-150,20.08,-786],2.5,0);
    wheel(b,-150,-783,0,3);
  });
  if(SOUTH_ON){
    district('pilly-quay',BELL.x,BELL.z,15,b=>{
      wheel(b,BELL.x-8.4,BELL.z+1.6,.38,4);
      const p=s=>[BELL.x+s*6.15,BELL.y+5.12,BELL.z-.7];
      b.swag(p(-1),p(1),.54,.61);
      for(const s of signs){
        const v=at(p(s),6.41);
        b.rod(p(s),at(v,-1.43*1.3),.023,gold);b.lantern(v,1.3,s+2);
      }
    });
    district('ember-signal',EMBER.x,EMBER.z,15,b=>{
      wheel(b,EMBER.x+8.6,EMBER.z-.5,-.38,5);
      for(const [w,h] of [[5.5,9.81],[3.47,12.07]]){
        const p=s=>[EMBER.x+w*s,EMBER.y+h,EMBER.z-3.89];
        b.swag(p(-1),p(1),.47,.51,1);
      }
      for(const s of signs)b.crest([EMBER.x+4.01*s,EMBER.y+4.46,EMBER.z-1.94],X,.48);
    });
    district('thornwatch-walls',THORN.x,THORN.z,18,b=>{
      const p=(x,z)=>[THORN.x+x,THORN.y+5.78,THORN.z+z];
      b.swag(p(-8.38,.16),p(3.23,.16),.42,.62);
      for(const s of signs)b.swag(p(8.76*s,-9.86),p(8.76*s,-.28),.52,.56);
      b.swag(p(-8.3,-10.17),p(8.3,-10.17),.4,.54);
    });
  }
  // Hang below the covered firing platforms, outside both stair approaches.
  for(const s of signs)district('pilly-gate-'+(s<0?'north':'south'),PILLY.x,PILLY.z+s*34,58,b=>{
    const p=(u,h=6.66,v=34.25)=>[PILLY.x+u,PILLY.y+h,PILLY.z+s*v];
    b.swag(p(-6.35,9.85,35.51),p(6.35,9.85,35.51),.62,.74,2);
    for(const side of signs){
      b.crest(p(side*6.35,6.54,35.5),X,.88);
      for(let j=0;j<3;j++) b.swag(p(side*(9+j*14.4)),p(side*(23.4+j*14.4)),.59,.62,j);
    }
  });
  district('pilly-treasury',PILLY.x,PILLY.z,14,b=>{
    for(const s of signs){
      const q=d=>[PILLY.x+d*7.88,PILLY.y+6.9,PILLY.z+s*5.94];
      // Keep the centre of each painted TREASURY sign unobstructed.
      b.swag(q(-1),q(-.433),.24,.43,2);
      b.swag(q(.433),q(1),.24,.43,2);
      b.swag(q(-.433),q(.433),.042,0,1);
      b.swag([PILLY.x+s*8.2,PILLY.y+6.86,PILLY.z-5.7],[PILLY.x+s*8.2,PILLY.y+6.86,PILLY.z+5.7],.5,.54);
    }
  });
  district('rum-works',109,-310,19,b=>{
    const y=H(110,-312.8);
    for(const z of [-318.36,-302.04]){
      const p=(x,h)=>[x,y+h,z];
      b.swag(p(96.1,4.33),p(101.7,4.33),.24,.38);
      for(const s of signs)b.swag(p(110,5.82),p(110+s*8.3,5.82),.31,.51);
    }
  });
  district('mossbeard-chart-house',6,-386,10,b=>{
    const y=H(6,-385);
    b.swag([1.6,y+3.02,-389.89],[10.15,y+3.02,-389.89],.18,.30);
    for(const x of [1.6,10.15])b.swag([x,y+3,-389.75],[x,y+4.58,-385.04],.18,.26);
  });
  district('ruins-arch',45,-437,12,b=>{
    const point=i=>[45+4.45*Math.cos(tau*i/24),36.35+4.45*Math.sin(tau*i/24),-435.96];
    for(let i=0;i<12;i++)b.swag(point(i),point(i+1),.04,0,i);
    b.crest([45,39.9,-435.95],X,.81);
  });
  return sites;
}
