import {LANDING_ON, LANDING_Y, PIER, HOUSE} from './areas/gillySite.js';
import {SUMMIT} from './summit.js';
import {TOWERS,RISE,inWorld} from './areas/roostSite.js';
import {PARCEL} from '../tavern/parcel.js';

export function launchSites({CO,ground}){
  const sites=[];
  const add=(id,x,y,z,spread,rise,radius)=>sites.push({id,x,y,z,spread,rise,radius,delay:sites.length*.17,seed:sites.length*7});
  const town=(id,u,v,y,spread,rise,radius)=>{
    const [x,z]=CO.t2w(u,v);
    add(id,x,y??ground(x,z)+18,z,spread,rise,radius);
  };
  town('harbor',6,22,6,23,35,10);
  town('tavern',PARCEL.lx,PARCEL.lz,PARCEL.y+16,28,29,9);
  town('hill-street',6,-99,null,23,31,9);
  town('hill-crown',6,-181,null,22,32,10);
  for(const t of TOWERS)add(t.id,t.x,t.y+37,t.z,32,27,10);
  return sites;
}

// Chain lights attach to the outboard faces of real supports. Never span
// the fishing head, ladder, zip grip or the middle of a landing.
export function holidayRoutes({ground,layout}){
  const sites=[], sides=[-1,1];
  for(const t of TOWERS)sites.push({id:t.id,x:t.x,z:t.z,r:13,build(b){
    const corners=[[-6,-9],[6,-9],[9,-6],[9,6],[6,9],[-6,9],[-9,6],[-9,-6]];
    const posts=corners.map(([u,v])=>{
      const [x,z]=inWorld(t,u*1.007,v*1.007);
      return [x,t.y+RISE-.21,z];
    });
    for(let i=0;i<8;i++){
      const a=posts[i],c=posts[(i+1)%8];
      b.string(a,c,{sag:i%2?.18:.52,spacing:.58,palette:i%2?'ice':'warm',pendant:i%2?null:'star'});
      b.bulb(a,0xffda9d,.095);
    }
  }});
  if(LANDING_ON)sites.push({id:'gilly-landing',x:PIER[0],z:PIER[1]-13,r:24,build(b){
    const awning=s=>[HOUSE[0]+5.25*s,LANDING_Y+4.01,HOUSE[1]+5.385];
    b.string(awning(-1),awning(1),{spacing:.52,sag:.24,palette:'ice',pendant:'star'});
    for(const s of sides){
      const post=i=>[PIER[0]+s*1.725,LANDING_Y+.935,PIER[1]-.43-i*3.96];
      for(let i=0;i<7;i++)b.string(post(i),post(i+1),{sag:.19,spacing:.56,palette:'warm'});
    }
  }});
  const [ax,az]=SUMMIT.castle,[bx,bz]=SUMMIT.skull;
  const x=(ax+bx)/2,z=(az+bz)/2, len=Math.hypot(bx-ax,bz-az);
  const ux=(bx-ax)/len,uz=(bz-az)/len;
  if(ground)sites.push({id:'waterfall-lake',x,z,r:len/2,build(b){
    const y=Math.max(SUMMIT.y+.56,Math.min(ground(ax,az),ground(bx,bz))+.044);
    for(const s of sides){
      const post=i=>{
        const d=(len/2-4.79)*(i*.25-1);
        return [x+uz*2.18*s+ux*d,y+1.05,z-ux*2.18*s+uz*d];
      };
      for(let i=0;i<8;i++) b.string(post(i),post(i+1),{sag:.15,spacing:.53,palette:'rainbow'});
    }
  }});
  for(const deck of layout?.decks||[]){
    const p=deck.landing;
    if(!p || !Number.isFinite(p.post) || !Number.isFinite(p.center) || !layout.harborToFoot)continue;
    const [x,z]=layout.harborToFoot(deck.x,deck.z), c=Math.cos(deck.yaw),s=Math.sin(deck.yaw);
    const at=(u,h,v)=>{
      const [fx,fz]=layout.harborToFoot(deck.x+u*c+(v-p.center)*s,deck.z-u*s+(v-p.center)*c);
      return [fx,deck.y+h,fz];
    };
    sites.push({id:'launch-'+p.site,x,z,r:7,build(b){
      for(const d of sides){
        // Wrap the two square timber columns, below the cable bracket.
        let last;
        for(let i=0;i<=24;i++){
          const a=i*Math.PI/4;
          const next=at(d*p.post+.28*Math.sin(a),.38+i*.061,.28*Math.cos(a));
          if(last)b.rod(last,next,.021,0xc89037);
          if(i%2===0)b.bulb(next,i%4?0xffcf59:0x73eaff,.059);
          last=next;
        }
        const a=at(d*p.post,1.41,-.24), q=at(d*p.post+1,1.41,-.24);
        b.bow(a,[q[0]-a[0],0,q[2]-a[2]],.285);
      }
    }});
  }
  return sites;
}
