import { garden } from '../courtGarden.js';
import { addPalm } from '../courtPalms.js';
import { addPlant } from '../courtUnderstory.js';
import { createRumWorks, registerRumWorks } from './rumWorks.js';

// Canopy outside the cart lanes. Always register trunks, even while
// compact graphics use the distant silhouette.
const palms=[[92,-320.1,9.3],[93.7,-302.5,8.3],[129.8,-307.8,9.4],
  [130,-317,6.8],[100,-326,7.3],[128,-335.5,8.6]];
const rows=[[83,-318,8,7],[132,-314,6,7],[125,-342,8,5],[84,-331,8,5]];
function growers({H,low},root) {
  const g=garden();
  // The building already translates to the local terrain once.
  const ground=(x,z)=>H(x,z)-root.position.y;
  let state=937;
  const rand=()=>((state=Math.imul(1664525,state)+1013904223|0)>>>0)/4294967296;
  for (const [i,[x,z,h]] of palms.entries()){
    addPalm(g,x,ground(x,z)-.12,z,h,511+i,true);
    for(let j=0;j<(low?2:5);j++){
      const u=x+Math.sin(j*2.4)*1.05, v=z+Math.cos(j*2.4)*1.05;
      addPlant(g,['banana','ginger','fern','grass','ti'][j],u,ground(u,v)-.08,v,[1.83,1.08,.78,.6,.97][j],i*23+j,true);
    }
  }
  // The cane is scenic. Cottage plots remain the source of inventory cane.
  // Each folded blade runs from a dark sheath to a wind-sensitive tip.
  for(const [sx,sz,n,m] of rows) for(let i=0;i<n;i++) for(let j=0;j<m;j++){
    const x=sx+i*1.02+rand()*.33,z=sz+j*1.48+rand()*.36;
    const y=ground(x,z)-.07,h=1.44+rand()*.82;
    const shade=i%3===1?0x977847:0x967c53;
    g.quad([x-.054,y,z],[x+.059,y,z],[x+.053,y+h,z],[x-.033,y+h,z],shade,'wood');
    g.quad([x,y,z-.046],[x,y,z+.061],[x,y+h,z+.052],[x,y+h,z-.046],0x9d9348,'wood');
    const phase=rand()*6;
    for(let k=0;k<(low?4:8);k++){
      const a=phase+k*2.39996,u=Math.cos(a),v=Math.sin(a),w=.092+rand()*.043;
      const head=h*(.61+.38*rand()), length=.62+rand()*.44;
      const col=[0x779434,0x587733,0x93aa41,0x6b8835,0xa6b44a][(i+k+j)%5];
      const pt=(r,b,s,t)=>[x+u*r*length-v*s*w,y+head+b,z+v*r*length+u*s*w,.5+.5*s,t];
      const p=pt(.51,.57,-1,.54),q=pt(.51,.55,1,.54);
      g.tri(pt(0,0,0,0),p,q,col,'leaf');
      g.tri(q,p,pt(1,.15+.59*rand(),0,1),col,'leaf');
    }
  }
  // A broken grassy verge along the outside of the receiving yard.
  for (const side of [-1,1]) for(let i=0;i<(low?12:25);i++){
    const x=110+side*(5.55+rand()*10.7),z=-322.1+rand()*2.8;
    if(side>0 && x>121.2)continue;
    addPlant(g,i%7===2?'bromeliad':i%3?'grass':'fern',x,ground(x,z)-.045,z,.28+.37*rand(),i+side*57,true);
  }
  g.finish(root,'cane_fields',low);
}
export default {
  id:'rum_valley',name:'Gallows Rum Works',rect:[82,140,-344,-296],
  loadRadius:[116,210],nearRadius:[60,111],
  register(h) {
    registerRumWorks(h);
    for (const [x,z] of palms) h.addCirc(x,z,.24);
    h.poi('valley_yard','Still house',110,-310,{clear:21});
  },
  *buildSteps(ctx) {
    const works=createRumWorks(ctx);
    yield;
    growers(ctx,works.near);
    return works;
  },
  build(ctx) {
    const steps=this.buildSteps(ctx);
    steps.next();
    return steps.next().value;
  }
};
