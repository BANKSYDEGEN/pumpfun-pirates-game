import {treasureRing,treasureNecklace} from './treasureJewelryArt.js';
// Dress pieces share the coat's skeleton, draw call and two levels of detail.
// Zero hem distance keeps small fittings out of the body occlusion mask.
const { sin, cos, PI, abs, max } = Math;
const turn = 2*PI;
const gold = '#f6bc50', gilt = '#ffe697', bronze = '#a0571e';
const ink = '#141626', pearl = '#fff6df';

export function privateerTrim({addon,cut,female,low,detail=false,waist,neck,chest,torsoSkin,panel,cord,stud,bones,hand="R"}) {
  if(addon===4||addon===5)return treasureRing({addon,female,low,hand,bones,panel});
  if(addon===6||addon===7)return treasureNecklace({addon,female,low,chest,waist,torsoSkin,panel,cord,stud});
  const count = low ? 12 : 24;
  const scale = female ? .93 : 1;
  const red = cut === 2 ? '#cd2136' : '#bb1632';
  const ruffles = cut === 1 || cut === 3;
  function point(p,skin,dye,shade=1) { return {p,skin,dye,shade,edge:0}; }

  // Local XY frame for the metalwork. One skin weight for the entire setting
  // prevents the bezel distorting or the needle sinking into its enamel face.
  function mount(y,z,slope=0) {
    const skin = torsoSkin(y);
    const at = (x,v,d) => [x*scale,y+(v-slope*d)*scale,z+(v*slope+d)*scale];
    const mark = (x,v,d,dye,shade) => point(at(x,v,d),skin,dye,shade);
    function lathe(rows,segments=count,shape=()=>1) {
      panel(segments,rows.length-1,(u,t,j,i)=>{
        const a=u*turn,[rx,ry,d,dye,shade=1]=rows[j], k=shape(a,i,j);
        return mark(rx*k*sin(a),ry*k*cos(a),d,dye,shade*(.87+.14*cos(a-.55)));
      },true,true);
    }
    return {skin,at,mark,lathe};
  }

  if (addon === 1) {
    // Continuous shoulder-to-hip baldric, piped on both edges. The high
    // point tucks under the epaulette and the low end wraps around the coat.
    function band(a,v,d=0) {
      const k=(1-sin(a))*.5;
      const y=waist+.011+(neck-waist-.044)*k**1.3+v*.030;
      const lift=ruffles && cos(a)>0 ? .016*max(0,Math.min(1,(y-neck+.16)*16)) : 0;
      const pad=.036-(.016-lift)*cos(a)**16+.008*(1-v*v)-.012*sin(a)**6+d;
      const p=chest(a,max(waist+.005,y),pad);
      p[1]=y;
      return point(p,torsoSkin(y),'#72371f',.68+.35*(1-v*v));
    }
    const n=low ? 26 : 48;
    panel(n,low ? 3 : 5,(u,t)=>band(turn*u,2*t-1));
    for (const sign of [-1,1]) {
      panel(n,1,(u,t)=>({...band(turn*u,sign*(.76+t*.10),.001),dye:'#edb46b'}));
      const a=sign*.64, p=band(a,0,.003);
      stud(p.p,p.skin,.009,gold);
      if (!low) {
        const q=band(a+sign*.15,0,.003);
        stud(q.p,q.skin,.005,gilt);
      }
    }
    const y=waist+.011+(neck-waist-.044)*.5**1.3;
    const {lathe,mark,skin,at}=mount(y,chest(0,y)[2]+.035,female ? .24 : -.08);
    lathe([[.044,.044,-.013,bronze],[.052,.052,-.004,bronze],[.052,.052,.003,gold],
      [.049,.049,.007,gilt],[.044,.044,.007,gold],[.041,.041,.002,bronze]]);
    lathe([[.042,.042,.003,'#1f4461'],[.001,.001,.003,'#0e1c32']]);
    // Four cardinal needles with opposed light and dark facets. The four
    // shorter intercardinal points are retained only on the larger LOD.
    const arms=low ? 4 : 8;
    for (let i=0;i<arms;i++) {
      const a=i*turn/arms, short=!low && i%2;
      for (const side of [-1,1]) {
        const dye=i===0 ? (side>0 ? '#ff6253' : red) : side>0 ? pearl : gold;
        panel(1,1,(u,t)=>{
          const r=t ? (short ? .023 : .038) : .003;
          const w=side*u*(t ? .00035 : short ? .006 : .010);
          return mark(r*sin(a)+w*cos(a),r*cos(a)-w*sin(a),.006+.006*(1-u)*(1-t),dye);
        },false,side<0);
      }
    }
    stud(at(0,0,.013),skin,.0075,gilt);
  }

  if (addon === 2) {
    // A high gold chain and a longer graduated string of nacre beads.
    // Both meet the same pair of lapel fasteners.
    const link = (t,high=false) => {
      const k=2*t-1, a=.77*k;
      const y=waist+scale*(.095+.063*k*k+(high ? .038*(1-k*k) : 0));
      const inset=ruffles ? (high ? -.005 : .008) : .017;
      const p=chest(a,y,.040-inset*cos(a)**20);
      return point(p,torsoSkin(y),gold);
    };
    cord(low?10:20,t=>link(t,true),.004,gold);
    cord(low?10:20,t=>link(t),.003,bronze);
    const beads=low ? 12 : 18;
    for(let i=0;i<=beads;i++) {
      const {p,skin}=link(i/beads);
      const end=i===0 || i===beads;
      const r=end ? .016 : .012-.003*abs(2*i/beads-1);
      const rows=low ? 2 : 4;
      panel(low ? 5 : 7,rows,(u,t)=>{
        const a=turn*u,b=3.09*(t-.5),s=cos(b)*r;
        const shade=.72+.34*sin(b)+.16*cos(a-.5);
        return point([p[0]+s*sin(a),p[1]+r*sin(b),p[2]+s*cos(a)],skin,end ? gold : pearl,shade);
      });
      if (end && !low) stud([p[0],p[1],p[2]+.013],skin,.008,pearl);
    }
    const y=waist+.052*scale;
    const {lathe,mark,at,skin}=mount(y,chest(0,y)[2]+.032,female ? .26 : -.1);
    const shape=a=>1-.24*cos(a);
    lathe([[.037,.046,-.012,bronze],[.041,.050,0,gold],[.039,.048,.004,gilt],
      [.034,.041,.005,gold],[.031,.038,.002,bronze]],low ? 10 : 18,shape);
    const jade=cut===1 || cut===2;
    const facets=jade ? ['#03574f','#08ac92','#79ffe0','#00d5b4'] : ['#14246d','#2362d8','#a2edff','#4fc0ff'];
    for (let i=0;i<8;i++) {
      panel(1,2,(u,t,j)=>{
        const a=(i+u)*PI*.25, r=[1,.58,.015][j]*shape(a);
        const dye=facets[j===0 ? i%2 : (i<3 ? 2 : 3-i%2)];
        return mark(.032*r*sin(a),.039*r*cos(a),[.004,.019,.021][j],dye,j===2 ? .57 : 1);
      },false,true);
    }
    if(!low) stud(at(.009,.013,.020),skin,.0045,pearl);
  }

  if (addon === 3) {
    // Layered silk belt. The ends follow the left thigh down the flared
    // skirt, picking up more leg motion toward each split tip.
    const n=low ? 24 : 42;
    function wrap(a,v,d=0) {
      // Tuck the two sides inside the elbow line when the arms drop.
      const side=sin(a)**4;
      const y=waist+.015+.012*sin(a+.3)+.005*cos(3*a)+.033*v+side*(.014-.008*v);
      const pad=.039+(.006*sin(7*v+sin(3*a))+.008*(1-v*v))*(1-.9*side)-.019*side+d;
      const p=chest(a,max(y,waist+.005),pad);
      p[1]=y;
      return point(p,torsoSkin(y),red,.79+.23*sin(7*v+sin(3*a))+.10*sin(5*a));
    }
    panel(n,low ? 5 : 10,(u,t)=>wrap(turn*u,2*t-1));
    for(const sign of [-1,1]) {
      panel(n,1,(u,t)=>({...wrap(turn*u,sign*(.77+.095*t),.0035),dye:gold}));
      const end=(female ? .189 : .162)+(sign<0 ? .027 : -.022);
      const length=low?6:10;
      function tie(u,t) {
        const a=.60+.23*u+sign*(.025+.18*t)+.024*sin(8*t);
        const p=chest(a,waist+.005,.047+.008*sin(2*PI*u+4*t)+.006*sign);
        p[0]+=t*.058+.011*sin(9*t);
        p[1]=waist+.034-t*(end+.027*abs(2*u-1));
        p[2]+=.007+.016*t+.010*cos(10*t);
        return point(p,[bones.spine,bones.thighL,1-.68*t*t],red,.79+.28*sin(turn*u+4*t));
      }
      panel(low ? 3 : 6,length,tie,false,true);
      panel(low ? 3 : 6,1,(u,t)=>{
        const v=tie(u,.87+t*.045);v.p[2]+=.002;
        return {...v,dye:gold};
      },false,true);
    }
    const knot=wrap(.71,0,.020);
    stud(knot.p,knot.skin,.032,red);
    // Antiqued medallion with a raised skull. Separate eye sockets, nasal
    // cavity and teeth keep the silhouette readable on the unlit mobile LOD.
    const y=waist+.021;
    const {lathe,mark}=mount(y,.209);
    lathe([[.048,.043,-.024,bronze],[.052,.047,-.003,gold],[.049,.044,.001,gilt],
      [.045,.040,.001,bronze]]);
    lathe([[.046,.041,0,ink],[.001,.001,.001,ink]]);
    if(detail&&!low)return; // the Ultra material inks the real symbol on the enamel face
    panel(8,5,(u,t,j)=>{
      const a=u*turn,[rx,v]=[[.016,-.017],[.029,-.011],[.027,.004],[.030,.015],[.021,.026],[.001,.031]][j];
      return mark(rx*sin(a),v,.003+(.52*rx)*cos(a),pearl,.68+.30*t);
    });
    for(const sign of [-1,1]) {
      panel(low ? 6 : 9,1,(u,t)=>{
        const a=turn*u, r=1-.97*t;
        return mark(sign*(.013+.010*r*sin(a)),.003+r*(.008*cos(a)+.004*sin(a)),.019-.004*r*sin(a),ink);
      },true,sign>0);
    }
    panel(1,1,(u,t)=>mark((u-.5)*(.010-.009*t),-.012+.012*t,.019,ink),false);
    for(let i=-1;i<=1;i++) {
      panel(1,1,(u,t)=>mark(.011*i+(u-.5)*.009,-.027+.013*t+.002*abs(i),.009+.002*t,pearl,.6+.4*t),false);
    }
  }
}
