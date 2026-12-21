// Local waterline y=0, stem to -Z. Both painters tie to the same brass
// horns on all detail settings while the hull rocks beneath the landing.
export const gillyCleats=[[.736,.672,-1.45],[.88,.636,1.45]];
const half=2.9, sides=[-1,1], {sin,cos,PI}=Math;
const oak=0x965329,heart=0x673a25,ash=0xd69c54,tar=0x38251d,
  brass=0xc68237,gilt=0xffda88,paint=0x145c61,sea=0x08777c,coral=0xbd442d,
  flax=0xbba079,bone=0xffe6ad,weave=0x7e744c,iron=0x424342;
const width=u=>.966-(u<0?.922:.344)*u*u;
const sheer=u=>.515+(u<0?.294:.15)*u*u;
// Sections run keel to gunwale. The forefoot rakes aft under the stem.
function section(u,side,h,b,off=0){
  const keel=-.475+.282*u*u;
  return [side*(width(u)*b+off),keel+h*(sheer(u)-keel),
          half*u+(u<0?.39*u*u*(1-h):0)];
}
export function gillySkiff(P,{low=false,far=false}={}){
  const q=P.quad,t=P.tri,b=P.box,r=P.rod,detail=!low&&!far;
  const n=far?8:low?12:20;
  const bands=far?[[0,0,tar],[.33,.72,tar],[.63,.925,oak],[.84,.983,paint],[1,1,coral]]:
    [[0,0,tar],[.10,.428,tar],[.255,.66,0x583624],[.40,.795,0x744329],
     [.526,.875,0x8a4526],[.647,.936,0xb96d38],[.68,.945,bone],
     [.82,.979,paint],[.851,.985,ash],[1,1,sea]];
  const strip=(m,c,a,d,e,f,s)=>s>0?q(m,c,a,d,e,f):q(m,c,f,e,d,a);
  for(const s of sides){
    for(let i=0;i<n;i++){
      const u=2*i/n-1,v=2*(i+1)/n-1;
      const at=(u,j,off=0)=>section(u,s,bands[j][0],bands[j][1],off);
      const lip=(u,x,y)=>[s*(width(u)+x),sheer(u)+y,half*u];
      for(let j=1;j<bands.length;j++){
        const [h,,c]=bands[j];
        strip(h>.64?'paint':'wood',c,at(u,j-1),at(u,j),at(v,j),at(v,j-1),s);
        // The liner stops at the sole. Warm wood remains visible inside.
        if(!far&&j>=4){
          strip('wood',j%2?0xac6c3e:0xb67b45,at(u,j-1,-.032),at(u,j,-.032),
                at(v,j,-.032),at(v,j-1,-.032),-s);
        }
      }
      const rim=(m,c,x,y,xx,yy)=>strip(m,c,lip(u,x,y),lip(u,xx,yy),lip(v,xx,yy),lip(v,x,y),s);
      rim('wood',ash,.039,.024,-.063,.024);
      rim('paint',coral,.039,-.042,.039,.024);
      if(!far){
        rim('wood',heart,-.063,.024,-.063,-.043);
        rim('wood',heart,-.063,-.043,.039,-.042);
        if(detail){
          rim('brass',gilt,.041,-.018,.041,-.006);
          rim('wood',tar,-.042,.026,-.029,.026);
        }
      }
    }
    // Steam-bent ribs stand proud of the inner planks.
    if(!far)for(let k=-3;k<=3;k++){
      const u=k*.25;
      for(const [a,f] of [[3,5],[5,7],[7,9]]){
        const rib=(j,d,o)=>section(u+d,s,bands[j][0],bands[j][1],o);
        const A=rib(a,-.009,-.068),D=rib(f,-.009,-.068);
        const E=rib(f,.009,-.068),F=rib(a,.009,-.068);
        strip('wood',oak,A,D,E,F,-s);
        if(detail){
          q('wood',heart,A,rib(a,-.009,-.026),rib(f,-.009,-.026),D);
          q('wood',heart,E,rib(f,.009,-.026),rib(a,.009,-.026),F);
        }
      }
    }
  }
  for(const u of sides){
    const point=(s,i)=>section(u,s,bands[i][0],bands[i][1]);
    const a=point(1,1),d=point(-1,1),e=point(1,0);
    t('wood',tar,e,...(u>0?[a,d]:[d,a]));
    for(let j=1;j<bands.length-1;j++){
      const c=bands[j+1][0]>.64?paint:bands[j+1][2];
      strip('wood',c,point(-1,j),point(1,j),point(1,j+1),point(-1,j+1),u);
    }
    b('wood',oak,0,sheer(u)-.012,u*half,2*width(u)+.057,.069,.073);
  }
  // Laid floorboards and the small raised decks at stem and transom.
  const floor=(u,f)=>[f*width(u)*.755,.061,half*u];
  const boards=far?1:low?4:8;
  for(let j=0;j<boards;j++){
    const a=2*j/boards-1,d=2*(j+1)/boards-1;
    for(let i=-3;i<4;i++){
      const u=i*.225,v=(i+1)*.225;
      q('wood',j%2?0x99633d:0x895531,floor(u,a),floor(v,a),floor(v,d),floor(u,d));
    }
  }
  for(const s of sides){
    const z=s<0?-.75:.79;
    const deck=(u,f)=>[f*(width(u)-.035),sheer(u)-.049,half*u];
    const m=far?1:low?2:4;
    for(let i=0;i<m;i++){
      const u=z+(s-z)*i/m,v=z+(s-z)*(i+1)/m;
      strip('wood',i%2?0xa86132:0xb5743e,deck(u,-1),deck(v,-1),deck(v,1),deck(u,1),s);
    }
    if(!far)b('wood',heart,0,sheer(z)-.092,z*half,width(z)*1.86,.092,.046);
  }
  for(const u of [-.5,0,.5]){
    const w=width(u)*.946,z=half*u;
    b('wood',ash,0,.373,z,w*2,.077,.344);
    if(far)continue;
    b('wood',heart,0,.325,z,w*1.93,.074,.156);
    for(const s of sides){
      b('wood',oak,s*w*.69,.187,z,.071,.275,.118);
      if(detail)for(const h of sides){
        const x=s*w*.825,v=z+h*.105;
        r('iron',iron,[x,.406,v],[x,.416,v],.019,5);
      }
    }
  }
  if(far)return;
  // Bright stem guard, painted stern escutcheon and brass coaming.
  const bow=[0,.815,-2.91];
  r('copper',brass,[0,-.146,-2.535],bow,.042,5);
  b('brass',brass,0,.576,2.905,1.142,.03,.031);
  b('brass',brass,0,.293,2.916,.677,.497,.047);
  b('paint',paint,0,.293,2.942,.64,.462,.016);
  P.crest(0,.293,2.957,.426,gilt,paint);
  for(const s of sides)for(const [x,y,z] of gillyCleats){
    b('brass',brass,s*x,y-.046,z,.073,.04,.151);
    b('brass',brass,s*x,y-.017,z,.051,.061,.063);
    r('brass',gilt,[x*s,y,z-.105],[x*s,y,z+.105],.022,5);
  }
  // Stow both oars across the thwarts. Each has a leather collar, a shaped
  // blade with a proud central spine, and two visible tip stripes.
  for(const s of sides){
    const x=.439+.117*s,y=.445;
    r('wood',ash,[x,y,-.938],[x,y,1.63],.034,low?5:8);
    r('wood',oak,[x,y,1.48],[x,y,1.71],.046,6,.024);
    r('wood',heart,[x,y,.56],[x,y,.86],.045,6);
    if(detail)for(const z of [.562,.86])r('brass',brass,[x,y,z-.011],[x,y,z+.011],.048,6);
    const blade=[[-.905,.023],[-1.097,.079],[-1.36,.098],[-1.44,.095],[-1.54,.089],[-1.6,.074]];
    for(let i=1;i<blade.length;i++)for(const k of sides){
      const [z,w]=blade[i-1],[v,f]=blade[i],col=[0,ash,ash,paint,coral,ash][i];
      strip('wood',col,[x,y+.023,z],[x+k*w,y,z],[x+k*f,y,v],[x,y+.023,v],k);
      strip('wood',oak,[x,y-.023,z],[x+k*w,y,z],[x+k*f,y,v],[x,y-.023,v],-k);
    }
  }
  // A wet gill net droops over the port rail. Adjacent strands share the
  // same sag profile, so the mesh follows the curve of the topsides.
  const pt=(u,v)=>{const z=.22+1.075*u;
    return [-width(z/half)-.068-.058*sin(v*PI),
      sheer(z/half)+.045-v*(.282+.134*sin(PI*u)+.04*sin(5*PI*u)),z];};
  const cols=low?6:12,rows=low?3:6;
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const v=j/rows,d=(j+1)/rows,a=i/cols,f=(i+1)/cols;
    for(const [u,w] of [[a,f],[f,a]]){
      q('rope',weave,pt(u-.006,v),pt(w-.006,d),pt(w+.006,d),pt(u+.006,v));
    }
  }
  for(let i=0;i<cols;i++){
    const a=i/cols,f=(i+1)/cols;
    if(i%(low?2:3)===0){
      const p=pt(a,0),p1=pt(a+.08,0);
      r('wood',i%3===0?coral:bone,p,p1,.046,5);
    }
    for(const v of [0,1])q('rope',flax,pt(a,v-.028),pt(f,v-.028),pt(f,v+.028),pt(a,v+.028));
    if(detail&&i%3===0){
      const [x,y,z]=pt(a,0);
      r('rope',flax,[x,y,z],[x+.183,y-.009,z],.012,4);
    }
  }
  // Slatted fish box below the aft deck lip, iron corner straps and corks.
  const cz=1.978;
  b('wood',tar,0,.091,cz,.977,.06,.48);
  for(const s of sides){
    b('wood',oak,s*.477,.232,cz,.038,.302,.48);
    for(let j=0;j<3;j++)b('wood',j===1?ash:oak,0,.142+j*.096,cz+s*.223,.944,.081,.03);
    if(detail)for(const h of sides)b('iron',iron,s*.389,.246,cz+h*.244,.042,.303,.015);
  }
  const count=low?3:5;
  for(let j=0;j<count;j++){
    const x=(j-2)*.185,y=.306+.041*sin(j*1.5),z=cz+.05*cos(j*2.1);
    r('paint',j%2?paint:coral,[x,.115,z],[x,y+.001,z],.055,6,.089);
    r('paint',bone,[x,y,z],[x,y+.115,z],.089,6,.048);
    if(detail)r('rope',flax,[x,y+.114,z],[x,y+.152,z],.014,4);
  }
  // Bronze oarlocks pivot on the wale. Leave each fork open at its top.
  for(const side of sides){
    const x=side*width(-.12),z=-.12*half,y=sheer(-.12);
    b('brass',brass,x,y+.03,z,.075,.032,.158);
    r('brass',brass,[x,y+.026,z],[x,y+.116,z],.027,5);
    r('brass',gilt,[x,y+.118,z-.046],[x,y+.118,z+.046],.018,4);
    for(const k of sides){
      r('brass',brass,[x,y+.113,z+k*.036],[x,y+.192,z+k*.063],.017,5);
    }
  }
  // A single laid rope spirals across the central thwart, then trails
  // over its forward lip. Adjacent segments share an open tube section.
  const turns=low?2:4,div=low?10:16,nodes=turns*div;
  const coil=(i,k)=>{
    const a=2*PI*i/div+PI,v=k*PI*.5;
    const rad=.036+(i/nodes)*.101+.012*cos(v);
    return [-.44+rad*cos(a),.424+.012*sin(v),rad*sin(a)];
  };
  for(let i=0;i<nodes;i++)for(let k=0;k<4;k++){
    q('rope',flax,coil(i,k),coil(i,k+1),coil(i+1,k+1),coil(i+1,k));
  }
  const tail=[[-.577,.424,0],[-.57,.424,-.084],[-.54,.425,-.175],
    [-.535,.365,-.205],[-.534,.209,-.243],[-.49,.074,-.321]];
  for(let i=1;i<tail.length;i++)r('rope',flax,tail[i-1],tail[i],.012,4);
  if(!detail)return;
  // Bronze star points on the quarters and a flush aft hatch.
  for(const s of sides){
    const x=.441*s,y=.319;
    for(let i=0;i<8;i++){
      const a=i*PI*.25,d=i%2?.047:.078;
      t('brass',gilt,[x+d*cos(a),y+d*sin(a),2.921],
        [x+.025*cos(a+.39),y+.025*sin(a+.39),2.921],
        [x+.025*cos(a-.39),y+.025*sin(a-.39),2.921]);
    }
    r('brass',brass,[x,y,2.899],[x,y,2.925],.03,8);
  }
  b('wood',heart,0,.586,2.62,.68,.052,.438,0,-.093);
  b('wood',ash,0,.613,2.62,.628,.011,.391,0,-.093);
  for(const s of sides){
    b('brass',brass,s*.2,.627,2.758,.074,.013,.116,0,-.093);
    b('iron',iron,s*.085,.626,2.523,.022,.045,.031);
  }
  r('iron',iron,[-.1,.645,2.523],[.1,.645,2.523],.013,5);
}
