// Coastal coconut palms. Emit straight into the island foliage collector so
// trunks, crown sheaths and individual leaflets share the area's batches.
const {sin,cos,PI}=Math;
const turn=2*PI, spiral=PI*(3-Math.sqrt(5));
function noise(seed){
  let n=seed>>>0;
  return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
}
function tint(hex,s){
  return (Math.min(255,Math.round((hex>>16)*s))<<16) |
    (Math.min(255,Math.round(((hex>>8)&255)*s))<<8) |
    Math.min(255,Math.round((hex&255)*s));
}
const oldLeaf=[0x65772b,0x566a25,0x81772d,0x536529];
const liveLeaf=[0x347338,0x4f8535,0x467e2b,0x587f28,0x33642b,0x51782f];
const youngLeaf=[0x729a2a,0x7ba436,0x619032,0x76a23e];

export function addPalm(g,x,y,z,height,seed,low=false){
  if(!(height>0))return;
  // A separate stream per frond keeps the crown and lean stable across LODs.
  const key=Math.imul((seed*65537)|0,0x45d9f3b)^0x9e3779b9;
  const rand=noise(key),dir=turn*rand(),spin=turn*rand();
  const lean=height*(.045+.134*rand()),sweep=height*(rand()-.5)*.082;
  const dx=cos(dir),dz=sin(dir),scale=Math.sqrt(height/8);
  const radius=(.138+.043*rand())*scale;
  const cx=x+dx*lean,cy=y+height,cz=z+dz*lean;
  const sides=low?6:9;
  const rings=low?[-.066,0,.102,.36,.64,.88,1]:
    [-.066,0,.036,.094,.146,.211,.271,.339,.409,.483,.555,.646,.727,.81,.89,.954,1];
  const grain=rand(),bark=rand()<.48?0x9e8361:0x988771;
  let last;
  for(let i=0;i<rings.length;i++){
    const t=rings[i],d=lean*t*(1.78-.78*t),w=sweep*sin(PI*t);
    const X=x+dx*d-dz*w,Z=z+dz*d+dx*w;
    const r=radius*(1.08-.281*t+.049*sin(t*7)+.72*Math.max(0,1-8.5*Math.abs(t))+.23*Math.max(0,1-(1-t)*12));
    const row=[];
    for(let j=0;j<=sides;j++){
      const u=j/sides,a=spin+turn*u,rr=r*(1+.035*sin(3*a+4*t));
      const h=height*t+.014*scale*sin(a*2+4*t);
      row.push([X+cos(a)*rr,y+h,Z+sin(a)*rr,u,grain+h/(1.16*scale)]);
      if(i&&j){
        const light=.965+.048*cos(a+1)+.016*sin(i*5.1+j)-.21*(t<.04)-.19*(t>.92);
        g.quad(last[j-1],row[j-1],row[j],last[j],tint(bark,light),'bark');
      }
    }
    last=row;
  }
  for(let i=0;i<sides;i++)g.tri(last[i+1],last[i],[cx,cy+.08*scale,cz,.5,.5],0x687332,'bark');

  // The crown is a growing spiral. Older rachises bend below horizontal
  // while newer leaves sweep above it and fold toward the spear.
  for(let j=0;j<13;j++){
    if(low&&(j===0||j===4||j===7||j===10))continue;
    const random=noise(key^Math.imul(j+1,0x6d2b79f5)),age=j/12;
    const a=spin+spiral*j+.27*(random()-.5),ux=cos(a),uz=sin(a);
    const L=Math.min(height*.57,4.26*scale)*(.87+.15*random())*(1-.22*age**6);
    const root=.29*age-.24, lift=.108+1.35*age+.178*random();
    const bend=1.57+.39*sin(PI*age)+.23*random()-.94*age**5;
    const sideways=.16*(random()-.5),bank=(random()-.5)*.47;
    const twist=.5*(random()-.5);
    const colors=j<2?oldLeaf:j<10?liveLeaf:youngLeaf;
    const green=colors[(random()*colors.length)|0], stem=j<2?0x998039:0x91952f;
    function point(r,h,s,u,v){
      return [cx+ux*r-uz*s,cy+root*scale+h,cz+uz*r+ux*s,u,v];
    }
    // Integrate the rotating tangent, then interpolate root stations on
    // the emitted spine. Each leaflet stays seated at either resolution.
    const steps=low?5:9,axis=[];
    let left,right;
    for(let i=0;i<=steps;i++){
      const f=i/steps,ang=lift-bend*f;
      const r=L*(sin(lift)-sin(ang))/bend,h=L*(cos(ang)-cos(lift))/bend;
      const s=L*sideways*f*f,w=(.0148-.0122*f)*L;
      const l=point(r,h,s-w,0,f),q=point(r,h,s+w,1,f);
      if(i)g.quad(left,right,q,l,tint(stem,.72+.27*f),'leaf');
      axis.push([r,h,s]);
      left=l;right=q;
    }
    // Keep the upper pair of leaves visible in profile on phones.
    const span=low?(j<6?9:j>10?7:10):21;
    for(const side of [-1,1])for(let i=0;i<span;i++){
      const f=.107+.872*(i+.47+side*.106+.27*(random()-.5))/span;
      const t=f*steps,k=t|0,b=t-k;
      const [r,h,s]=axis[k].map((p,n)=>p+(axis[k+1][n]-p)*b);
      const ang=lift-bend*f,dr=cos(ang),dh=sin(ang);
      const blade=L*(.025+.182*sin(PI*f)**.85)*(.84+.30*random())*(1-.29*age**5);
      const forward=.13+.41*f+.24*random();
      const drop=blade*(.49+.325*random()+side*bank-.19*age);
      const tilt=blade*(.045+.092*random())*(.82+age);
      const width=((low?.511:.397)+.156*random())*L*.86/span;
      const curl=blade*side*twist*sin(f*6.2+age);
      const edge=(u,v,off,spanwise,stalk,sag)=>{
        const q=stalk*blade*forward+off*width;
        return point(r+q*dr,h+q*dh+sag+spanwise*curl,s+side*spanwise*blade,u,v);
      };
      const p=edge(0,0,-1,0,0,0),q=edge(1,0,1,0,0,0);
      const m=edge(.063,.54,-.86,.54,.49,tilt-.17*drop);
      const tip=edge(.5,1,.05,.87-.115*f,1,-drop+tilt);
      const c=tint(green,.77+.18*f+.18*random());
      if(low){
        if(side>0)g.quad(p,m,tip,q,c,'palm');
        else g.quad(q,tip,m,p,c,'palm');
      }else{
        const n=edge(.937,.54,.86,.54,.49,tilt-.198*drop);
        if(side>0)g.quad(p,m,n,q,c,'palm');
        else g.quad(q,n,m,p,c,'palm');
        const end=tint(c,1.04+.076*random());
        if(side>0)g.tri(m,tip,n,end,'palm');
        else g.tri(n,tip,m,end,'palm');
      }
    }
  }
  // Rough, overlapping scars from the cut petiole bases.
  for(let i=0;i<(low?9:17);i++){
    const a=spin+i*spiral,t=i/(low?9:17),l=radius*(1.6+.85*rand());
    const p=(u,v,r,h)=>[cx+r*cos(a)-radius*u*sin(a),cy+scale*(.55*t+h-.55),cz+r*sin(a)+radius*u*cos(a),.5+.6*u,v];
    const A=p(-.64,0,.68*radius,-.06),B=p(.64,0,.68*radius,-.06);
    const D=p(-.55,.57,1.29*radius,.148),C=p(.55,.57,1.29*radius,.148);
    const tip=p((rand()-.5)*.57,1,l,.06+.23*rand());
    const base=t<.6?0x705239:0x62612a;
    g.quad(A,D,C,B,base,'bark');g.tri(D,tip,C,tint(base,1.2),'bark');
  }
  // Nut clusters catch a narrow crescent of light under the crown.
  for(let j=0;j<(low?2:5);j++){
    const a=dir+2.39*j+.37,h=cy-scale*(.262+.19*rand()),r=scale*(.083+.047*rand());
    const X=cx+cos(a)*(radius+.65*r),Z=cz+sin(a)*(radius+.65*r);
    const n=low?4:5,c=rand()<.55?0x81802e:0xa0893c;
    const top=[X,h+1.44*r,Z,.5,1],base=[X,h-1.3*r,Z,.5,0];
    const ring=(i,f)=>[X+r*cos(turn*i/n),h+r*f,Z+r*sin(turn*i/n),i/n,.5+.4*f];
    for(let i=0;i<n;i++){
      const A=ring(i,.33),B=ring(i+1,.33),C=ring(i+1,-.45),D=ring(i,-.45);
      g.tri(A,top,B,c,'leaf');
      g.quad(A,B,C,D,tint(c,.87),'leaf');
      g.tri(C,base,D,tint(c,.66),'leaf');
    }
  }
}
