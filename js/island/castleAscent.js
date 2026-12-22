// Fountain Plaza to the west gate. The two flights read the registered
// walking profiles directly, so the dressed stone follows the same hill.
// All distances are in metres. Local axes are uphill, vertical and across.
import * as THREE from 'three';
import { masonry, marker, flowers, pirateSkull, castlePaving, castleStone as tint } from './crownStair.js';

const limestone=11, pale=0xe5d6b8, gold=0xd4a355, brass=0xb8843f;
const teal=0x154851, deep=0x183c48, ivory=0xf6e5bd, iron=0x283a41;
const border=.905;
const north=-Math.PI/2;
function frame(k,x,z,yaw,low){
  return masonry(k,new THREE.Matrix4().makeRotationY(yaw).setPosition(x,0,z),low);
}

// Bordered tiles. Straight pieces finish under the round compass bezel.
// Nothing protrudes above the runner at the turn.
function ribbon(art,s,t,h,cross=null){
  const stripe=(u,v,c)=>{
    if(cross!==null)art.top(cross+u,cross+v,s,t,h,c,0);
    else art.top(s,t,u,v,h,c,0);
  };
  const w=border;
  stripe(-w,-.865,deep);stripe(-.865,-.815,gold);
  stripe(-.815,.815,teal);stripe(.815,.865,gold);stripe(.865,w,deep);
}
function compass(art,s,o,h,r,low) {
  const n=low?32:64;
  const point=(j,f)=>[s+Math.cos(j*2*Math.PI/n)*r*f,h,o+Math.sin(j*2*Math.PI/n)*r*f];
  for(let j=0;j<n;j++){
    art.tri([s,h,o],point(j+1,.927),point(j,.927),deep);
    art.quad(point(j,.927),point(j+1,.927),point(j+1,.965),point(j,.965),gold);
    art.quad(point(j,.965),point(j+1,.965),point(j+1,1),point(j,1),teal);
  }
  art.rose(s,o,h+.006,r*.936);
  if(low)return;
  for(let j=0;j<n;j+=2){
    const a=j*Math.PI*2/n;
    const p=(d,w)=>[s+r*(d*Math.cos(a)-w*Math.sin(a)),h+.008,o+r*(d*Math.sin(a)+w*Math.cos(a))];
    art.tri(p(j%8?.744:.69,0),p(.832,.018),p(.832,-.018),ivory);
  }
}
export function buildCastleApron(k,low,rect,y){
  const art=frame(k,-434,rect.z1,north,low);
  const l=rect.z0-rect.z1+.1, a=-434-rect.x1,b=-434-rect.x0;
  const h=y+.016; // clear the plaza lip and meet the adjacent Crown Stair
  art.band(l,0,a,b,h-1.4,h-1.4,1.38,0x948670);
  // Tiled panels stop exactly at the runner. Its two branches share
  // one edge beneath the compass instead of overlapping at the turn.
  const s=-1.43,w=border;
  castlePaving(art.top,l,0,a,b,h,10,5,[[l,0,a,-w],[l,s-w,w,b],[s+w,0,w,b]]);
  ribbon(art,l,0,h);
  ribbon(art,w,b,h,s);
  compass(art,s,0,h+.012,1.274,low);
  for(let i=0;i<4;i++){
    const x=l+.82+i*1.35;
    art.quad([x-.12,h+.012,0],[x,h+.012,.105],[x+.12,h+.012,0],[x,h+.012,-.105],gold);
  }
  art.flush();
}

function steps(art,d,low){
  const {prof,hw}=d, count=prof.length, run=2*d.hl/count;
  let last=d.ya;
  for(let i=0;i<count;i++){
    const a=i*run, b=(i+1)*run;
    const y=prof[i]+(prof[i]>=36-1e-5?.025:0);
    const cap=Math.min(.041,Math.max(0,(y-last)*.6)), lip=low?0:cap*.66;
    if(cap>.00001){
      const face=(l,r,c,m=limestone)=>art.quad([a,last,l],[a,last,r],[a,y-cap,r],[a,y-cap,l],c,m);
      face(-hw,-.905,0xa89a80);face(-.905,.905,deep,0);face(.905,hw,0xb1a287);
      art.quad([a,y-cap,-hw],[a,y-cap,hw],[a+lip,y,hw],[a+lip,y,-hw],pale,limestone);
    }
    const u=a+lip;
    for(const sign of [-1,1]){
      const l=sign<0?-hw:.905, r=sign<0?-.905:hw;
      if(low)art.top(u,b,l,r,y,tint(i+2));
      else {
        const seam=sign*(i%2?1.26:1.6);
        art.top(u,b,l,seam-.008,y,tint(i+2));
        art.top(u,b,seam-.008,seam+.008,y,0x998973);
        art.top(u,b,seam+.008,r,y,tint(i+4));
      }
    }
    if(low)art.top(u,b,-.905,.905,y,teal,0);
    else ribbon(art,u,b,y);
    if(i%4===1){
      const s=(u+b)/2;
      art.quad([s-.111,y+.008,0],[s,y+.008,.136],[s+.111,y+.008,0],[s,y+.008,-.136],gold);
    }
    last=y;
  }
}

// The exposed downhill wall has blind arches, staggered voussoirs and
// a lighter keystone. The wall itself continues below the sloping ground.
function arcade(art,s,o,y,r,base,sign){
  const p=(x,h,d)=>[s+x,y+h,o+d*sign];
  const q=(a,b,c,d,color)=>sign>0?art.quad(a,b,c,d,color,limestone):art.quad(d,c,b,a,color,limestone);
  const h=base-y, dark=0x675e51, mid=0x897c6d;
  q(p(-r,h,.014),p(r,h,.014),p(r,0,.014),p(-r,0,.014),mid);
  // Mortar joints follow the plumb wall. The largest arches carry the
  // crew crest, visible from the Coliseum below.
  for(let j=1;j<=14 && -j*.72>h;j++){
    const v=-j*.72;
    q(p(-r,v,.032),p(r,v,.032),p(r,v+.033,.032),p(-r,v+.033,.032),0x766953);
  }
  if(r>1.4){
    const point=(i,radius,depth)=>p(Math.cos(i*Math.PI/16)*radius,Math.sin(i*Math.PI/16)*radius-.58,depth);
    const tri=(a,b,c,color)=>sign>0?art.tri(a,b,c,color):art.tri(a,c,b,color);
    for(let j=0;j<32;j++){
      q(point(j,1.04,.063),point(j,1.19,.063),point(j+1,1.19,.063),point(j+1,1.04,.063),j%2?pale:gold);
      tri(point(0,0,.064),point(j,1.04,.064),point(j+1,1.04,.064),deep);
    }
    pirateSkull(art,(u,v)=>p(u*1.57*sign,v*1.57-.58,.089),ivory);
  }
  for(const side of [-1,1]){
    const a=side*r,b=a+side*.195,l=Math.min(a,b),t=Math.max(a,b);
    q(p(l,h,.035),p(t,h,.035),p(t,0,.035),p(l,0,.035),0xccbd9d);
    q(p(l-.06,-.105,.055),p(t+.06,-.105,.055),p(t+.06,.04,.055),p(l-.06,.04,.055),pale);
  }
  const arc=(j,u,d)=>p(Math.cos(Math.PI*j/11)*u,Math.sin(Math.PI*j/11)*u,d);
  for(let i=0;i<11;i++){
    const a=arc(i,r,.014),b=arc(i+1,r,.014),width=i===5?.32:.202;
    if(sign>0)art.tri(p(0,0,.014),a,b,dark,limestone);
    else art.tri(p(0,0,.014),b,a,dark,limestone);
    q(arc(i+.017,r,.045),arc(i+.017,r+width,.045),
      arc(i+.983,r+width,.045),arc(i+.983,r,.045),i===5?pale:tint(i));
  }
}

function pier(art,s,o,y,sign,flag,low){
  const course=(width,h,t,c,m=limestone)=>art.band(s-width/2,s+width/2,o-width/2,o+width/2,y+h,y+h,t,c,m);
  course(.705,-.66,.99,0x93826a);
  course(.746,.33,.106,0xd5c6a6);
  course(.64,.436,.79,0xb4a489);
  course(.72,1.226,.104,iron,0);
  course(.74,1.33,.037,gold,0);
  course(.78,1.367,.148,pale);
  marker(art,s,o,y+1.515,sign,flag,low);
}

function guard(art,l,r,o,start,end,low){
  const band=(w,h,t,c,m=limestone)=>art.band(l,r,o-w,o+w,start+h,end+h,t,c,m);
  band(.266,-.32,.585,0x8a7a68);
  band(.305,.156,.133,0xc1af96);
  band(.243,.289,.517,0xab9d82);
  band(.287,.806,.071,iron,0);
  band(.303,.877,.038,gold,0);
  band(.329,.915,.154,pale);
  if(low)return;
  const y=x=>start+(end-start)*(x-l)/(r-l);
  const n=Math.ceil((r-l)/1.22);
  for(let j=1;j<n;j++){
    const x=l+(r-l)*j/n;
    for(const face of [-1,1]){
      const z=o-face*.246,a=x-face*.011,b=x+face*.011;
      art.quad([a,y(a)+.289,z],[a,y(a)+.801,z],[b,y(b)+.801,z],[b,y(b)+.289,z],0x796d60,limestone);
    }
  }
}

function flight(k,H,low,d,first){
  const L=d.hl*2, step=L/d.prof.length;
  const x0=first?d.x:d.x-d.hl,z0=first?d.z-d.hl:d.z;
  const art=frame(k,x0,z0,first?north:0,low);
  const terrain=(s,o)=>first?H(x0-o,z0+s):H(x0+s,z0+o);
  const grade=s=>d.ya+(d.yb-d.ya)*Math.min(1,s/(first?L:10.5));
  const l=first?2.5*step-.025:0;
  const end=first?L:7.1; // the gatehouse towers take over as the sides
  const stations=first?[l+.39,6.18,11.45,L-.41]:[.65,6.15];
  steps(art,d,low);
  for(const sign of [-1,1]){
    const o=sign*(d.hw+.3);
    const outer=sign*(d.hw+.545);
    const spans=first?5:3;
    for(let i=0;i<spans;i++){
      const a=l+(end-l)*i/spans,b=l+(end-l)*(i+1)/spans;
      const bottom=Math.min(grade(a)-2,terrain(a,outer),terrain(b,outer),terrain((a+b)/2,outer))-2.8;
      const base=grade(a)-.64, top=grade(b)-.64;
      const A=[a,bottom,outer],B=[b,bottom,outer],C=[b,top,outer],D=[a,base,outer];
      if(sign>0)art.quad(A,B,C,D,0x948773,limestone);
      else art.quad(D,C,B,A,0x948773,limestone);
      // Close the returning end and the narrow ledge under the coping.
      const inner=sign*(d.hw-.02);
      art.band(a,b,Math.min(inner,outer),Math.max(inner,outer),grade(a)-.64,grade(b)-.64,.39,0x8f826f,limestone,false);
      const side=(s,y,t)=>{
        const a=[s,bottom,inner],b=[s,bottom,outer],c=[s,y,outer],e=[s,y,inner];
        if(sign*t>0)art.quad(a,b,c,e,0x968773,limestone);
        else art.quad(e,c,b,a,0x968773,limestone);
      };
      if(!i)side(a,base,1);
      if(i===spans-1)side(b,top,-1);
      if(!low && first && sign>0 && i>0){
        arcade(art,(a+b)/2,outer,base-1.01,1.11,bottom,sign);
        art.band(a-.125,a+.125,outer-.05,outer+.178,bottom,bottom,base-bottom,0xbba98d);
      }
    }
    for(let i=0;i<d.prof.length;i++){
      const a=i*step,b=a+step;
      // Seat every outer tread into a solid cheek, even beside the
      // open first steps and beneath the gate arch.
      const z=sign*d.hw, y=d.prof[i]+(d.prof[i]>=36-1e-5?.025:0);
      const base=Math.min(y-1,terrain(a,z)-.7,terrain(b,z)-.7);
      const A=[a,base,z],B=[b,base,z],C=[b,y,z],D=[a,y,z];
      if(sign>0) art.quad(A,B,C,D,0x897b68,limestone);
      else art.quad(D,C,B,A,0x897b68,limestone);
    }
    guard(art,l,end,o,grade(l),grade(end),low);
    for(const [i,s] of stations.entries()){
      const flag=first && (i===1 || i===2);
      pier(art,s,o,grade(s),sign,flag,low);
    }
    if(first){
      // Flower boxes cantilever outside the parapet, clear of the lane.
      for(const s of [3.6,14.02]){
        const y=grade(s)+.27;
        const z=o+sign*.422;
        art.band(s-.772,s+.772,z-.229,z+.229,y-.358,y-.358,.35,0x917c5d);
        art.band(s-.826,s+.826,z-.25,z+.25,y-.085,y-.085,.12,0xe2cda6);
        art.band(s-.726,s+.726,z-.18,z+.18,y+.035,y+.035,.016,0x3d4d31,0);
        flowers(art,s,z+sign*.13,y+.064,-sign,low,Math.round(143+s*4+sign*19));
      }
    }
  }
  art.flush();
}

// The lookout is also the inside of a 90 degree turn. All furniture is
// on the two closed sides, leaving both four-metre doorways unobstructed.
function lookout(k,H,low,d){
  const art=frame(k,d.x,d.z,0,low), {hw,hl,y}=d;
  const bottom=Math.min(...[-hw,hw].flatMap(x=>[-hl,hl].map(z=>H(d.x+x,d.z+z))))-5;
  art.band(-hw,hw,-hl,hl,bottom,bottom,y-bottom-.035,0x958572);
  const w=border;
  castlePaving(art.top,-hw,hw,-hl,hl,y,6,5,[[-hw,-w,-hl,hl],[-w,hw,w,hl],[w,hw,-hl,-w]]);
  ribbon(art,-hl,w,y,0);
  ribbon(art,w,hw,y);
  compass(art,0,0,y+.014,1.824,low);
  for(const sign of [-1,1]){
    const x=sign*(hw-.42);
    for(const side of [-1,1]){
      const z=side*(hl-.42);
      art.quad([x-.172,y+.012,z],[x,y+.012,z+.172],[x+.172,y+.012,z],[x,y+.012,z-.172],brass);
    }
  }
  // One panel on each outer side. The second coordinate frame keeps the
  // two profiles identical while the outer corner has only one lantern.
  for(const rotate of [false,true]){
    const a=rotate?frame(k,d.x,d.z,north,low):art;
    const o=hl+.3;
    guard(a,rotate?-hw:-hw-.3,rotate?hw+.3:hw,o,y,y,low);
    a.band(-hw,hw,o-.276,o+.276,bottom,bottom,y-bottom-.30,0xa49379);
    a.band(-hw,hw,o-.29,o+.29,y-.785,y-.785,.157,0xd3c29f);
    if(!low)arcade(a,0,o+.276,y-2.84,1.72,bottom,1);
    const left=-hw+.39,right=hw-.39;
    for(const u of [left,right]){
      a.band(u-.22,u+.22,o-.14,o+.416,bottom,bottom,y-bottom-.316,0xc1af8e);
      a.band(u-.26,u+.26,o-.18,o+.454,y-1.16,y-1.16,.228,0xdac9ac);
    }
    // The return meets the crest post of the first flight at its own end.
    if(!rotate)pier(a,right,o,y,1,false,low);
    a.band(-.92,.92,o-.16,o+.32,y+.946,y+.946,.179,pale);
    flowers(a,0,o-.27,y+1.13,1,low,rotate?83:102);
    if(rotate)a.flush();
  }
  // A reinforced corner buttress carries the overhanging lantern.
  art.band(-hw-.605,-hw+.044,hl-.044,hl+.605,bottom,bottom,y-bottom+.23,0xbcaa90);
  pier(art,-hw-.3,hl+.3,y,1,false,low);
  art.flush();
}

export function buildCastleAscent(k,H,low,[first,turn,gate]){
  flight(k,H,low,first,true);
  lookout(k,H,low,turn);
  flight(k,H,low,gate,false);
}

// Both runs stay connected on the distant skyline. A single colour
// stream joins the existing far batch. Keep the stone coping silhouette,
// without the close-up posts, flowers, banners, or trim materials.
export function buildCastleSilhouette(k,first,turn,gate,base,gateX,yard){
  const {quad,flush}=masonry(k,new THREE.Matrix4(),true);
  function bridge(at,hw){
    for(const [l,r,c] of [[-hw,-.91,pale],[-.91,.91,teal],[.91,hw,pale]])
      quad(at(0,l),at(0,r),at(1,r),at(1,l),c);
    for(const sign of [-1,1]){
      const o=hw*sign,a=sign>0?0:1,b=1-a;
      const foot=t=>{const p=at(t,o);p[1]=base-8;return p;};
      quad(foot(a),foot(b),at(b,o),at(a,o),0x998872);
    }
  }
  function coping(a,b,joinStart=false,joinEnd=false){
    const dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz);
    const p=(v,o,h)=>{
      // Miter the single square corner; avoid overlapping painted top faces.
      const m=v===a?(joinStart?-o:0):(joinEnd?o:0);
      return [v[0]+(dx*m-dz*o)/length,v[1]+h,v[2]+(dz*m+dx*o)/length];
    };
    for(const [bottom,top,half,color] of [[-.025,.915,.255,0xab9d82],[.915,1.069,.329,pale]]){
      const A=p(a,-half,bottom),B=p(b,-half,bottom),C=p(b,half,bottom),D=p(a,half,bottom);
      const E=p(a,-half,top),F=p(b,-half,top),G=p(b,half,top),H=p(a,half,top);
      // Caps and faces face out; the foot is buried just below the deck.
      quad(A,E,F,B,color); quad(D,C,G,H,color);
      if(!joinStart)quad(A,D,H,E,color);
      if(!joinEnd)quad(B,F,G,C,color);
      quad(E,H,G,F,color);
    }
  }
  const y=first.y1;
  const firstRun=first.z1-first.z0, firstStart=(2.5*firstRun/Math.ceil((y-base)/.21)-.025)/firstRun;
  const gateRun=gateX-gate.x0;
  for(const sign of [-1,1]){
    const x=first.x+sign*(first.hw+.3),z=gate.z+sign*(gate.hw+.3);
    coping([x,base+(y-base)*firstStart,first.z0+firstRun*firstStart],[x,y,first.z1]);
    coping([gate.x0,y,z],[gate.x0+7.1,y+(yard-y)*7.1/gateRun,z]);
  }
  coping([turn.x-turn.hw-.3,y,turn.z-turn.hw],[turn.x-turn.hw-.3,y,turn.z+turn.hw+.3],false,true);
  coping([turn.x-turn.hw-.3,y,turn.z+turn.hw+.3],[turn.x+turn.hw,y,turn.z+turn.hw+.3],true);
  bridge((t,o)=>[first.x-o,base+(y-base)*t,first.z0+(first.z1-first.z0)*t],first.hw+.3);
  bridge((t,o)=>[gate.x0+(gateX-gate.x0)*t,y+(yard-y)*t,gate.z+o],gate.hw+.3);
  const {x,z,hw}=turn,w=hw+.3;
  const pts=[[-w,-hw],[-w,w],[hw,w],[hw,-hw]].map(([u,v])=>[x+u,y,z+v]);
  quad(...pts,pale);
  for(let i=0;i<4;i++){
    const a=pts[i],b=pts[(i+1)%4];
    quad(a,[a[0],base-12,a[2]],[b[0],base-12,b[2]],b,0xac9b80);
  }
  quad([x-.91,y+.04,z-.91],[x-.91,y+.04,z+.91],[x+hw,y+.04,z+.91],[x+hw,y+.04,z-.91],teal);
  flush();
}
