// One survey in foot metres. These are the six existing device preference keys.
// The atlas has no DOM, world, or player-state dependencies and can also render offline.
export const CHART_BOUNDS={x0:-940,x1:700,z0:-820,z1:780};
const clamp=t=>Math.min(1,Math.max(0,t));
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const tau=2*Math.PI;
function inks(sea,shelf,surf,shoal,water,beach,plain,wood,stone,ridge,edge,leaf,sun,pave,red,gold,tile,ivory,accent,ink,halo){
  return {sea,shelf,surf,shoal,water,beach,plain,wood,stone,ridge,edge,leaf,sun,pave,red,gold,tile,ivory,accent,ink,halo,
    colors:[sea,shelf,surf,shoal,water,beach,plain,wood,stone,ridge,edge].map(hex)};
}
export const ATLAS_INK={
  colored:inks('#174f70','#137e98','#35c6c0','#b3f5da','#208ea6','#f4d797','#98b764','#4b8756','#948871','#ddd1b1','#173f42','#285f42','#a2c55e','#ffdfa2','#d63d27','#ffbe23','#bb5431','#ffedbd','#ec9c38','#fff3ce','#102e31'),
  paper:inks('#cdbf96','#a4aaa0','#9eb6ac','#efe2b8','#789690','#f6e4b9','#e2cc9e','#bdac81','#a89676','#f5e3b6','#594534','#796644','#dbc48f','#f8ebcb','#9c4131','#b47a27','#a66d41','#fff4d4','#c58934','#472a19','#fbebc5'),
  night:inks('#050b1f','#0c2850','#1c6292','#80d8f5','#0a547e','#5279a3','#2b4568','#192c51','#37446a','#829ecb','#06152f','#111e3b','#416683','#a7cee3','#ff795c','#ffdb6a','#51658e','#fff1bd','#ffb747','#dff6ff','#061329'),
  gold:inks('#5b3f14','#82541c','#c48c32','#ffdb73','#8a551c','#ffe69d','#d5a644','#a36d27','#b48c45','#ffdf86','#492907','#69400f','#efc360','#ffe59c','#aa3717','#ffef67','#aa651b','#fff5bb','#eb9930','#ffe9a2','#41200a'),
  blueprint:inks('#0b3772','#0d4a8c','#1f609a','#b1f5ff','#1b5289','#5295bc','#276ba9','#205995','#397ab4','#73aed6','#082d5b','#194c81','#70c4ec','#ade5ff','#ff9d8e','#ffdf76','#347cab','#e0f5ff','#74dddd','#e0f6ff','#082b5c'),
  treasure:inks('#cfc79d','#99ad9b','#8db6a2','#f6e5b4','#5b9993','#f8de99','#e7c17c','#bfaa63','#b68a51','#f6d497','#492b1c','#65652e','#b9b358','#ffe1a5','#b52f1b','#d99617','#99442b','#fff1c8','#e09f3c','#472315','#fae4ac')
};
export const chartStyle=th=>th?.sheet?'treasure':th?.badge==='line'?'blueprint':ATLAS_INK[th?.badge]?th.badge:'colored';

export function newSurvey(B=CHART_BOUNDS,step=4){
  const w=1+Math.ceil((B.x1-B.x0)/step),h=1+Math.ceil((B.z1-B.z0)/step);
  return {B,w,h,step,heights:new Float32Array(w*h),tint:new Uint8Array(w*h*4),
    x0:Infinity,x1:-Infinity,z0:Infinity,z1:-Infinity};
}
// Sample only at native ground vertices. 411 x 401 instead of one expensive
// terrain/material query per screen texel. H and mapPixel include owner edits.
export function sampleSurvey(s,FM,color,from=0,to=s.h){
  const {B,step,w,heights,tint}=s;
  for(let j=from;j<Math.min(s.h,to);j++){
    const z=B.z0+j*step;
    for(let i=0;i<w;i++){
      const q=j*w+i,o=q*4,x=B.x0+i*step;
      let y=FM.H(x,z);if(!Number.isFinite(y))y=-30;
      heights[q]=y;
      const code=FM.mapPixel&&color?FM.mapPixel(x,z,color):(y<.3?2:0);
      const wet=code===2||!color?FM.mapFreshWaterAt?.(x,z)||0:0;
      tint[o+3]=wet?2+wet:code;
      if(y>=.3){
        if(x<s.x0)s.x0=x;if(x>s.x1)s.x1=x;if(z<s.z0)s.z0=z;if(z>s.z1)s.z1=z;
        if(FM.mapPixel&&color){
          color.convertLinearToSRGB();
          tint[o]=color.r*255;tint[o+1]=color.g*255;tint[o+2]=color.b*255;
        }else{tint[o]=130;tint[o+1]=151;tint[o+2]=76;}
      }
    }
  }
  return s;
}

const mix=(a,b,t)=>a+(b-a)*t;
const hash=(x,z)=>{let a=Math.imul(x,1597334677)^Math.imul(z,3812015801);
  a=Math.imul(a^(a>>>16),2246822519);return ((a^(a>>>13))>>>0)/4294967296;};
const bilerp=(a,b,c,d,u,v)=>mix(mix(a,b,u),mix(c,d,u),v);
// Lit relief, graded shallows, wet inland basins and engraved slope lines.
// Dimensions are always derived from a single metres-per-pixel on both axes.
export function paintRows(im,s,id,from=0,to=im.height){
  const {B,w,h,step,heights:H,tint:C}=s,{width:N,data:D}=im;
  const P=ATLAS_INK[id].colors,m=(B.x1-B.x0)/N,inc=m/step;
  const photo=id==='colored',plan=id==='blueprint',vellum=id==='treasure',paper=id==='paper',night=id==='night',gold=id==='gold';
  const shade=plan?.19:paper?.28:night?.52:.41,interval=plan?10:vellum?24:16;
  for(let j=from;j<to;j++){
    const fz=Math.min(h-1.00001,(j+.5)*inc),z=fz|0,v=fz-z;
    for(let i=0;i<N;i++){
      const fx=Math.min(w-1.00001,(i+.5)*inc),x=fx|0,u=fx-x,q=z*w+x,o=(j*N+i)*4;
      const a=H[q],b=H[q+1],c=H[q+w],d=H[q+w+1],y=bilerp(a,b,c,d,u,v);
      const dx=mix(b-a,d-c,v)/step,dz=mix(c-a,d-b,u)/step;
      const slope=Math.sqrt(dx*dx+dz*dz);
      const t=(q+(u>.5?1:0)+(v>.5?w:0))*4;
      const type=C[t+3],grain=hash(i,j)-.5,alt=hash(i>>2,j>>2)-.5;
      // Smooth the freshwater contour between native wet samples. Avoid
      // stair steps where a channel runs obliquely through the four-metre grid.
      const fresh=bilerp(+(C[q*4+3]>2),+(C[(q+1)*4+3]>2),+(C[(q+w)*4+3]>2),+(C[(q+w+1)*4+3]>2),u,v);
      const wet=fresh>=.5;
      let A,Bc,F=0,light=1,detail=0,local=0;
      if(y<.3||wet){
        const depth=.3-y;
        if(wet){
          detail+=.66*clamp((.69-fresh)*6);
          A=P[4];Bc=P[2];F=type===4?.62:.28;
          light+=.05*grain+.04*alt;
        }else{
          A=depth<5?P[2]:P[1];Bc=depth<5?P[1]:P[0];F=depth<5?depth/5:clamp((depth-5)/14);
          F=F*F*(3-2*F);
          const delta=Math.max(.05,slope*m);
          if(depth<17){
            const gap=Math.min(Math.abs(depth-1.5),Math.abs(depth-4.8),Math.abs(depth-10));
            detail+=clamp(1-gap/(.92*delta))*(plan?.35:paper||vellum?-.36:.21);
            detail+=.84*clamp(1-depth/(delta*1.75));
            light+=(grain*.045+alt*.035)*(1-depth/17);
          }
        }
      }else{
        const forest=clamp((C[t+1]-C[t]-4)/42)*clamp((166-C[t+1])/52);
        const rock=clamp((slope-.45)*1.6+Math.max(0,(y-76)/48));
        if(y<5){A=P[5];Bc=P[6];F=clamp((y-2.4)/2.6);}
        else if(rock>.16){A=P[8];Bc=P[9];F=clamp((y-42)/82+(.35-rock)*.2);}
        else {A=P[6];Bc=P[7];F=clamp(.13+forest*.74+alt*.12);}
        local=photo&&type<2?clamp((y-1)*.4)*.34:0;
        light+=shade*(dx*.65+dz*.76)/Math.sqrt(.14+slope*slope)+grain*(paper||vellum?.075:.047)+alt*.033;
        const dist=Math.abs(y-Math.round(y/interval)*interval)/Math.max(.02,slope*m);
        if(y>6&&slope>.065&&dist<.9)
          detail+=(1-dist/.9)*(plan?.62:gold?.34:night?.22:photo?-.15:-.25);
        if(type===1||slope>1.25)light*=((i+2*j)%6<2?.76:.92);
        if(y-.3<Math.max(.08,slope*m)*1.16)detail=plan||night?.86:-.83;
        if(vellum||paper)light+=.022*Math.sin(j*.42+i*.055);
      }
      const hi=detail<0?P[10]:P[3],k=Math.abs(detail);
      for(let n=0;n<3;n++){
        const base=mix(A[n],Bc[n],F);
        D[o+n]=mix(mix(base,C[t+n],local)*light,hi[n],k);
      }
      D[o+3]=255;
    }
  }
}

function path(g,pts,closed=false){
  g.beginPath();for(let i=0;i<pts.length;i++)g[i?'lineTo':'moveTo'](pts[i][0],pts[i][1]);
  if(closed)g.closePath();
}
function stroke(g,col,w,dash=[]){g.lineWidth=w;g.strokeStyle=col;g.setLineDash(dash);g.stroke();if(dash.length)g.setLineDash([]);}
function fill(g,col){g.fillStyle=col;g.fill();}
function dot(g,x,z,r,col){g.beginPath();g.arc(x,z,r,0,tau);fill(g,col);}
function line(g,a,b,c,d,col,w){g.beginPath();g.moveTo(a,b);g.lineTo(c,d);stroke(g,col,w);}
// Keep the existing engraved water stroke exactly the same on the atlas
// and the repeatable open-ocean backing.
function oceanDash(g,x,z,f,id,p,w){
  const span=3+f*8,lit=id==='night',gold=id==='gold';
  g.globalAlpha=(.055+.19*f)*(lit?.66:1);
  const color=lit?p.sun:id==='colored'?p.shoal:gold?p.ivory:p.edge;
  for(let i=0;i<(f>.72?2:1);i++){
    g.beginPath();g.moveTo(x-span+i*3,z+i*3.6);
    g.quadraticCurveTo(x-span*.47+i*3,z+2+i*3.6,x+i*3,z+i*3.6);
    g.quadraticCurveTo(x+span*.47+i*3,z+2+i*3.6,x+span+i*3,z+i*3.6);
    stroke(g,color,.92*w);
  }
}
// Draw a small transparent tile in atlas world metres, with the same mark
// density and line treatment as the original ocean. Wrap the few strokes
// that cross a tile edge so repeating it has no visible grid/seam.
export function drawOceanTile(g,k,width,height){
  const p=ATLAS_INK.colored,w=1/k,n=Math.round(2400*width*height/(1640*1600));
  g.save();g.lineCap='round';
  for(let j=0;j<n;j++){
    const x=hash(j,712)*width,z=hash(829,j)*height,f=hash(j,977);
    const xs=[0],zs=[0],span=3+f*8,pad=w;
    if(x-span-pad<0)xs.push(width);
    if(x+span+3+pad>width)xs.push(-width);
    if(z-pad<0)zs.push(height);
    if(z+5.6+pad>height)zs.push(-height);
    for(const dx of xs)for(const dz of zs)oceanDash(g,x+dx,z+dz,f,'colored',p,w);
  }
  g.restore();
}
function woodcut(g,trees,id,p,k){
  const plan=id==='blueprint',ink=id==='treasure'||id==='paper';
  const cells=new Set();
  for(const [x,z,palm] of trees){
    const block=ink?15:plan?16:k<.4?11:8,key=Math.floor(x/block)*4096+Math.floor(z/block);
    if(cells.has(key))continue;cells.add(key);
    const n=hash(x*7,z*7),r=(ink?4.6:3.85)*(.64+n*.8);
    if(palm&&k>.43){
      line(g,x,z+r,x+.5,z-r*.4,p.edge,1);
      g.beginPath();
      for(const s of [-1,1])for(const f of [0,1]){
        g.moveTo(x+.5,z-r*.4);g.quadraticCurveTo(x+s*r*.75,z-r*(1+f*.6),x+s*r*(1.2-.4*f),z-r*(f-.15));
      }
      stroke(g,ink?p.edge:p.leaf,1.3);
    }else if(plan){
      dot(g,x,z,2.4,p.leaf);stroke(g,p.sun,.7);
    }else{
      if(ink)line(g,x,z,x,z+r,p.edge,.96);
      dot(g,x+.75,z+.6,r,p.leaf);
      if(ink)stroke(g,p.edge,.74);
      g.globalAlpha=.4+n*.35;dot(g,x-.37*r,z-.38*r,r*.71,p.sun);
      if(k>.45){dot(g,x+.26*r,z-.59*r,r*.49,p.sun);dot(g,x-.68*r,z+.19*r,r*.43,p.sun);}
      g.globalAlpha=1;
    }
  }
}

// Draw in world space. Deck half-extents and yaw come straight from the
// registered walk surfaces, not the visual size of their map symbols.
export function drawPlan(g,map,id,k,{detail=false,survey=null}={}){
  const p=ATLAS_INK[id],plan=id==='blueprint',lit=id==='night',gold=id==='gold',antique=id==='treasure';
  const w=1/k;
  g.save();g.lineJoin=g.lineCap='round';
  if(!detail){
    if(!plan){
      g.save();g.lineCap='round';
      for(let j=0;j<2400;j++){
        const x=hash(j,712)*1640-940,z=hash(829,j)*1600-820;
        if(!survey)break;
        const q=Math.round((x-survey.B.x0)/survey.step)+Math.round((z-survey.B.z0)/survey.step)*survey.w;
        if(survey.heights[q]>-9||Math.min(x+940,700-x,z+820,780-z)<18)continue;
        oceanDash(g,x,z,hash(j,977),id,p,w);
      }g.restore();
    }
    if(plan){
      g.save();g.globalAlpha=.24;
      for(let x=-900;x<=700;x+=50)line(g,x,-820,x,780,p.ivory,x%100?.38*w:.95*w);
      for(let z=-800;z<=750;z+=50)line(g,-940,z,700,z,p.ivory,z%100?.38*w:.95*w);
      g.globalAlpha=.62;
      for(let x=-900;x<=700;x+=100)for(let z=-800;z<=750;z+=100){
        line(g,x-4,z,x+4,z,p.ivory,w);line(g,x,z-4,x,z+4,p.ivory,w);
      }g.restore();
    }
    if(antique||gold||id==='paper'){
      g.save();g.globalAlpha=antique?.16:.11;
      for(const [x,z] of [[-720,488],[496,-604]])for(let n=0;n<24;n++){
        const a=n*tau/24;line(g,x,z,x+2200*Math.cos(a),z+2200*Math.sin(a),gold?p.ivory:p.edge,.75*w);
      }
      g.restore();
    }
    woodcut(g,map.trees,id,p,k);
    if(antique){
      for(const [x,z,r] of map.peaks){
        path(g,[[x-r,z+r*.46],[x-r*.22,z-r*.61],[x,z-r*.88],[x+r*.31,z-r*.31],[x+r,z+r*.46]]);
        fill(g,'#e4bd80');stroke(g,p.edge,1.3*w);
        for(let j=0;j<7;j++){const t=j/8;line(g,x+r*t*.94,z+r*(t*1.25-.77),x+r*t*.52,z+r*(t*1.3-.53),p.edge,.8*w);}
      }
    }
  }
  for(const poly of map.squares){path(g,poly,true);fill(g,p.pave);stroke(g,p.edge,.9*w);}
  const roads=map.roads;
  for(let layer=0;layer<3;layer++){
    for(const [pts,width,kind] of roads){
      if(pts.length<2||layer===2&&kind!=='red'&&kind!=='gold')continue;
      const size=Math.max(width,kind==='path'?1.4*w:kind==='red'||kind==='gold'?3.15*w:2.45*w);
      path(g,pts);
      if(layer===0)stroke(g,p.edge,size+Math.max(1,1.55*w));
      if(layer===1)stroke(g,kind==='path'&&id!=='night'?p.ivory:p.pave,size);
      if(layer===2)stroke(g,p[kind],Math.max(size*.40,1.28*w),[Math.max(7,5*w),Math.max(4,3*w)]);
    }
  }
  // Registered plank decks, stairs, and raised crossings go above all paths.
  for(const d of map.decks){
    g.save();g.translate(d.x,d.z);g.rotate(-d.yaw);
    const a=d.hw,b=d.hl;
    if(d.section){
      // Waterfront splices can taper and have no half-width property.
      // Local +x is town -lz on these north/south planks.
      const {minA,minB,maxA,maxB}=d.section;
      path(g,[[-maxA,-b],[-minA,-b],[-minB,b],[-maxB,b]],true);
      fill(g,p.tile);stroke(g,p.edge,Math.max(.55,w));
      const n=Math.max(1,Math.floor(2*b/Math.max(2.4,2.35*w)));
      g.globalAlpha=.68;
      for(let j=1;j<n;j++){const t=j/n,z=-b+2*b*t;line(g,-mix(maxA,maxB,t),z,-mix(minA,minB,t),z,p.ivory,.78*w);}
      g.restore();continue;
    }
    // Draw the same platforms the walker uses. Each long curtain has a
    // passage beneath it, while the four broad squares are the gun towers.
    if(d.id?.startsWith('pilly_fort_')&&!d.steps){
      const tower=d.id.startsWith('pilly_fort_bastion_');
      g.beginPath();g.rect(-a,-b,2*a,2*b);fill(g,p.pave);stroke(g,p.edge,Math.max(.52,1.26*w));
      if(tower){
        if(k>.48){
          g.beginPath();g.rect(1.8-a,1.8-b,2*a-3.6,2*b-3.6);stroke(g,p.edge,Math.max(.43,w));
          dot(g,0,0,2.2,p.edge);
          if(k>=1.25)for(const v of [-1,1])for(const u of [-1,1])
            dot(g,(a-1.8)*u,(b-1.8)*v,1.25,p.edge);
        }
      }else{
        const wide=a>b,l=wide?a:b,h=wide?b:a;
        if(!wide)g.rotate(Math.PI/2);
        if(k>1.1)for(let j=-l+2;j<l-1;j+=4){
          if(Math.abs(j)<6)continue;
          for(const u of [-1,1])line(g,j-1,u*(h-.62),j+1,u*(h-.62),p.edge,Math.max(.64,.86*w));
        }
        g.beginPath();g.rect(-4.5,-h,9,h*2);fill(g,p.ivory);stroke(g,p.edge,Math.max(.46,w));
      }
      g.restore();continue;
    }
    const slab=d.id==='plaza_slab';
    g.beginPath();g.rect(-a,-b,2*a,2*b);fill(g,d.steps||slab?p.pave:p.tile);stroke(g,p.edge,Math.max(.55,1.35*w));
    if(slab){
      g.globalAlpha=.25;for(let t=-b+4;t<b;t+=5)line(g,-a,t,a,t,p.edge,.55*w);
      for(let t=-a+4;t<a;t+=5)line(g,t,-b,t,b,p.edge,.55*w);g.globalAlpha=1;
    }else if(d.bridge||Math.min(a,b)*k>2){
      const n=Math.max(1,Math.floor(2*b/Math.max(2.4,2.35*w)));
      g.globalAlpha=.68;
      for(let j=1;j<n;j++){const z=-b+2*b*j/n;line(g,-a,z,a,z,d.steps?p.edge:p.ivory,.78*w);}
      g.globalAlpha=1;
      for(const sign of [-1,1])line(g,sign*a,-b,sign*a,b,plan||lit?p.sun:p.edge,.78*w);
      if(d.bridge)for(const x of [-a,a])for(const z of [-b,b])dot(g,x,z,Math.max(1.2,w),p.edge);
    }
    g.restore();
  }
  for(const [x,z,r] of map.stones){dot(g,x,z,r,p.pave);stroke(g,p.edge,.5*w);}
  if(map.falls){
    const {x,z,lipX,lipZ,lipWidth}=map.falls;
    for(let i=-3;i<=3;i++){
      const dx=lipWidth*i/7;
      line(g,lipX+dx,lipZ,x+dx,z+3,p.water,2.6);
      line(g,lipX+dx-.5,lipZ,x+dx-.5,z+3,p.shoal,.87);
      dot(g,x+dx,z+2+Math.sin(i*2.4)*1.2,1.85,p.shoal);
    }
  }
  if(id==='night'){
    g.save();g.globalAlpha=.9;
    for(const b of map.harborLights)dot(g,b[0],b[1],Math.max(1.2,w),p.accent);
    g.restore();
  }
  g.restore();
}

// Small pen-and-ink elevations. Each is drawn upright at the structure centre
// even when a walking radar rotates. Path units are independent of map scale.
function vignette(g,kind,x,y,r,id){
  const p=ATLAS_INK[id],blue=id==='blueprint',night=id==='night',gold=id==='gold';
  g.save();g.translate(x,y);g.scale(r/16,r/16);g.lineJoin='round';g.lineCap='round';
  const e=blue?'#c2f2ff':night?'#061427':p.edge,f=blue?'#0c4682':p.ivory,a=p.tile,b=p.accent;
  const pen=Math.max(1.15,14/r),roof=blue?p.sun:a,shade=blue?'#1d5c94':night?'#89a9cd':gold?'#da9c2e':'#d3a36b';
  const poly=(points,col=f,w=pen)=>{path(g,points,true);fill(g,col);stroke(g,e,w);};
  const rect=(l,t,w,h,col)=>poly([[l,t],[l+w,t],[l+w,t+h],[l,t+h],[l,t+h]],col);
  const l=(x,z,u,v,c=e,w=pen)=>line(g,x,z,u,v,c,w);
  const ring=(x,z,r,col)=>{dot(g,x,z,r,col);stroke(g,e,pen);};
  const flag=(x,y,col)=>{l(x,y,x,y-9);poly([[x,y-9],[x+8,y-8],[x+6,y-6],[x+8,y-4],[x,y-5]],col,1.1);};
  const window=(x,y)=>{rect(x-1.2,y-1,2.4,3,night?b:e);};
  const house=(x,y,w,h)=>{rect(x-w/2,y-h,w,h,f);poly([[x-w*.64,y-h],[x-w*.34,y-h-5],[x+w*.29,y-h-6],[x+w*.64,y-h]],roof);window(x,y-3);};
  g.globalAlpha=.3;g.beginPath();g.ellipse(1,10,14,3,0,0,tau);fill(g,p.edge);g.globalAlpha=1;
  if(kind==='light'){
    const gl=night?'#fff3b0':blue?'#e8fdff':'#ffe57e';
    for(const d of [-1,1]){
      g.globalAlpha=night?.65:.46;
      path(g,[[d*2,-9],[d*20,-13],[d*20,-6]],true);fill(g,gl);g.globalAlpha=1;
      l(d*6,-9,d*14,-9,blue?e:'#ffeac0',1.4);
    }
    poly([[-7,10],[-3,-6],[3,-6],[7,10]],f);
    poly([[-4.5,-2],[4.5,-2],[5.4,2],[-5.4,2]],blue||gold?b:p.red,1);
    rect(-4,-12,8,6,gl);l(-6,-6,6,-6);poly([[-6,-12],[0,-16],[6,-12]],roof);window(0,7);
    l(-10,10,10,10);l(-6,13,7,13,e,1);
  }else if(kind==='ember'){
    l(0,8,0,-15,e,2.7);flag(0,-8,p.red);
    l(-10,-8,10,-8,e,2);l(-9,-7,-5,-2);l(9,-7,5,-2);
    poly([[-14,10],[-11,5],[11,5],[14,10]],shade);rect(-12,-3,24,9,roof);
    for(let i=0;i<4;i++)ring(-8.7+i*5.8,1.5,2.26,blue?f:['#ff6947','#ffcf46','#3ddfb0','#60aeff'][i]);
  }else if(kind==='salvage'){
    rect(-13,7,26,3,shade);
    for(const i of [-1,1]){rect(i*10-1.6,-9,3.2,16,shade);l(i*10,1,i*3,-8);}
    rect(-14,-11,28,3,roof);l(0,-8,0,-4);
    poly([[-6,4],[-4,1],[-3,-3],[0,-4],[3,-3],[4,1],[6,4]],b);
    ring(0,5,1.4,b);
  }else if(kind.endsWith('_rook')){
    for(const [u,v,t] of [[-7,-4,6],[5,-6,8],[-2,-10,6]])ring(u,v,t,blue?f:p.leaf);
    rect(-3,0,6,11,shade);l(-9,2,-2,9);l(9,2,2,9);house(0,3,15,7);rect(-12,3,24,2,shade);
    flag(6,-6,kind==='blue_rook'?'#398bec':kind==='yellow_rook'?'#ffd21c':'#e64035');
  }else if(kind==='bastion'||kind==='citadel'){
    rect(-12,-3,24,13,shade);
    for(const i of [-1,1]){const q=i*9;rect(q-4,-7,8,17,f);for(let j=-1;j<=1;j++)rect(q+j*3-1.1,-10,2.2,3,shade);window(q,-2);}
    flag(-2,-6,p.red);rect(-5,-6,10,16,f);
    g.beginPath();g.arc(0,5,2.6,Math.PI,tau);g.lineTo(2.6,10);g.lineTo(-2.6,10);fill(g,e);
  }else if(kind==='rum'){
    rect(-10,-12,4.5,16,shade);house(-3,9,19,10);rect(6,-5,6,14,shade);ring(9,-3,3.5,f);
    for(let j=0;j<4;j++){const t=j*tau/4+.55;l(9,-3,9+9*Math.cos(t),-3+9*Math.sin(t),e,2.8);l(9,-3,9+8.5*Math.cos(t),-3+8.5*Math.sin(t),b,1.1);}
    ring(-10,6,4,b);l(-13,6,-7,6);
  }else if(kind==='ruins'){
    for(let j=0;j<4;j++)rect(-14+j*2,7-j*4,28-j*4,4,j%2?f:shade);
    rect(-6,-11,12,6,f);rect(-8,-13,16,3,shade);window(0,-9);
    for(let j=0;j<4;j++)l(-3-j*.6,-4+j*4,3+j*.6,-4+j*4,e,1);
  }else if(kind==='skull'){
    poly([[-13,-5],[-10,-11],[-5,-14],[4,-14],[11,-11],[14,-4],[12,3],[7,5],[6,11],[-6,11],[-7,5],[-12,3]],f,pen*1.25);
    for(const d of [-1,1]){
      g.beginPath();g.ellipse(d*5.7,-3,4.1,3.35,-d*.35,0,tau);fill(g,e);
      l(d*4,7,d*3.8,11);
    }
    poly([[-2,4],[0,0],[2,4]],e,1);l(0,7,0,11);
  }else if(kind==='quay'){
    ring(0,-9,3.7,f);l(0,-5,0,10,e,5);l(-7,-3,7,-3,e,4);
    g.beginPath();g.moveTo(-12,2);g.quadraticCurveTo(0,20,12,2);stroke(g,e,5);
    l(0,-5,0,10,f,2);l(-7,-3,7,-3,f,1.6);
    g.beginPath();g.moveTo(-12,2);g.quadraticCurveTo(0,20,12,2);stroke(g,f,2);
    for(const s of [-1,1])poly([[s*13,-2],[s*7,2],[s*13,6]],b,1.3);
  }else if(kind==='fish'){
    house(3,6,16,9);l(-11,-8,-11,10);l(-11,-7,-3,-7);l(-7,-6,-7,-2);
    poly([[-13,6],[14,6],[11,10],[-11,10]],shade);ring(-7,0,2.7,b);l(-12,13,7,13,blue?e:p.shoal,2);
  }else if(kind==='camp'){
    poly([[-14,8],[-2,-9],[5,8]],f);poly([[-2,-9],[7,-7],[14,8],[5,8]],shade);
    poly([[-8,8],[-3,-3],[0,8]],e);flag(5,-6,p.red);
  }else if(kind==='arena'){
    g.beginPath();g.ellipse(0,2,15,9,0,0,tau);fill(g,shade);stroke(g,e,pen);
    g.beginPath();g.ellipse(0,-3,15,8,0,0,tau);fill(g,f);stroke(g,e,pen);
    g.beginPath();g.ellipse(0,-3,10,4.7,0,0,tau);fill(g,roof);stroke(g,e,pen);
    for(let i=-2;i<=2;i++)l(i*5,6-Math.abs(i)*1.3,i*5,10-Math.abs(i)*1.3);
  }else if(kind==='cannon'){
    ring(-5,6,5,shade);ring(6,6,4,shade);poly([[-12,-4],[11,2],[12,-4],[-12,-10]],f);l(-11,-11,-13,-3,e,3);
  }else if(kind==='houses'){
    house(-6,7,11,9);house(5,10,13,10);flag(-4,-8,p.red);
  }else if(kind==='cascade'){
    poly([[-14,8],[-8,-10],[9,-12],[14,9]],shade);
    poly([[-5,-8],[3,-9],[8,9],[-7,9]],p.water);
    for(let j=-1;j<=1;j++)l(3*j-1,-7,4*j,9,p.shoal,1.6);
    for(let i=-2;i<=2;i++)dot(g,4*i,9,2.8,p.shoal);
  }
  g.restore();
}

// Select symbols before placing names. Registration and label extents stay
// independent, so a long name cannot push a physical symbol off its site.
export function drawAtlasPlaces(g,places,project,id,{k,dpr=1,mode='page',boxes=[],width=g.canvas?.width||2000,height=g.canvas?.height||2000}){
  const p=ATLAS_INK[id],hud=mode==='hud',local=mode==='local',sheet=mode==='sheet',density=k/dpr;
  const drawn=[],keep=new Set(), labels=new Set(),gap=2*dpr;
  const hits=r=>boxes.some(b=>r[0]<b[2]&&r[2]>b[0]&&r[1]<b[3]&&r[3]>b[1]);
  const inside=r=>r[0]>gap&&r[1]>gap&&r[2]<width-gap&&r[3]<height-gap;
  const iconSize=hud?Math.max(5,Math.min(11,width/23)):local?Math.min(16,width/13):
    Math.min(23,Math.max(8,7+density*11))*dpr;
  const centre=width/2;
  g.save();
  for(const q of places){
    if((hud&&q.rank>1)||(q.rank===2&&!local&&density<.52))continue;
    const [x,y]=project(q.x,q.z);
    if(!Number.isFinite(x+y)||x<0||x>width||y<0||y>height)continue;
    if((local||hud)&&Math.hypot(x-centre,y-centre)>centre-3)continue;
    const r=q.kind?iconSize*(q.rank===2?.8:1):0;
    const b=[x-r-gap,y-r-gap,x+r+gap,y+r+gap];
    if(hits(b))continue;
    if(q.kind){vignette(g,q.kind,x,y,r,id);boxes.push(b);}
    keep.add(q.id);drawn.push({q,x,y,r});
  }
  if(!hud&&!local){
    g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
    for(const {q,x,y,r} of drawn){
      if(q.rank>0&&density<.28)continue;
      const fs=dpr*Math.min(sheet?19:16,Math.max(10,(q.rank===2?9:10)+density*5));
      const formal=id==='treasure'||id==='gold'||id==='paper';
      g.font='bold '+Math.round(fs)+'px '+(formal?'Georgia,serif':id==='blueprint'?'Consolas,monospace':'"Segoe UI",sans-serif');
      const title=q.rank===2&&!sheet?q.name:q.name.toUpperCase();
      const hw=(g.measureText(title)?.width||fs*title.length*.64)/2+gap,hh=fs*.6+gap;
      for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0],[1,1],[-1,1],[1,-1],[-1,-1]]){
        const a=dx?x+dx*(r+hw+gap+dpr):Math.max(hw+gap+1,Math.min(width-hw-gap-1,x)),b=y+dy*(r+hh+gap+dpr);
        const box=[a-hw,b-hh,a+hw,b+hh];
        if(!inside(box)||hits(box))continue;
        boxes.push(box);labels.add(q.id);
        g.strokeStyle=p.halo;g.lineWidth=Math.max(2.6*dpr,fs*.26);g.strokeText(title,a,b);
        g.fillStyle=p.ink;g.fillText(title,a,b);break;
      }
    }
  }
  g.restore();
  return {keep,labels,hits};
}
