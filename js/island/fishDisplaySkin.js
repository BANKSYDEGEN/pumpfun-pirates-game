// High detail Fish Hall only: a compact hand-painted skin for the existing
// octagonal fish body. Each row runs from back (v=0) to belly (v=.5)
// and back around the opposite flank; there are no duplicate eye meshes.
import * as T from 'three';
const skins=[
  ['#194b61','#52939e','#82bcc1','#d3e5d9','#b7a15d'],
  ['#7c302b','#ba6653','#d99175','#f4dac2','#bd9557'],
  ['#315c4a','#6b9476','#c4b467','#e4ddbf','#c4b075'],
  ['#2c435d','#7192a6','#adc7d0','#e0e5de','#9ca79d']
];
const W=512,H=256,PAD=12;
const xOf=x=>PAD+(x+.34)/.82*(W-2*PAD);
const vOf=v=>PAD+v*(H-2*PAD);
let shared;
export function fishDisplaySkin(){
  if(shared||typeof document==='undefined')return shared;
  const canvas=document.createElement('canvas');canvas.width=W/2;canvas.height=H*skins.length/2;
  const ctx=canvas.getContext?.('2d');if(!ctx)return;
  // Paint in a stable 512-unit authoring grid, but allocate only a
  // 256×512 power-of-two atlas (512 KiB RGBA before mips).
  ctx.scale(.5,.5);
  for(const [i,[dorsal,flank,line,belly,iris]] of skins.entries()){
    ctx.save();ctx.translate(0,i*H);ctx.beginPath();ctx.rect(0,0,W,H);ctx.clip();
    const shade=ctx.createLinearGradient(0,PAD,0,H-PAD);
    for(const [at,c] of [[0,dorsal],[.145,flank],[.255,line],[.40,belly],[.5,belly],[.60,belly],[.745,line],[.855,flank],[1,dorsal]])shade.addColorStop(at,c);
    ctx.fillStyle=shade;ctx.fillRect(0,0,W,H);
    // Local pigment detail: overlapping scallops on trunk (never on the
    // bare head), subtle longitudinal highlights and an interrupted lateral line.
    const dx=12,dy=8;
    for(let group=0;group<3;group++)for(const light of [false,true]){
      ctx.beginPath();
      for(let row=0;row<=Math.floor((H-2*PAD)/dy);row++)for(let col=0;col<32;col++){
        const u=PAD+col*dx+(row%2)*dx*.5,v=PAD+row*dy;
        if(u>xOf(.235)||(row*37+col*113+i*71)%3!==group)continue;
        const xx=u-(light?.8:0),yy=v-(light?.7:0),rx=dx*(light?.59:.60),ry=dy*(light?.62:.67),a=light?.85:1.10;
        ctx.moveTo(xx+Math.cos(-a)*rx,yy+Math.sin(-a)*ry);
        ctx.ellipse(xx,yy,rx,ry,0,-a,a);
      }
      const contrast=.078+group*.032;
      ctx.strokeStyle=light?`rgba(237,247,236,${contrast*.72})`:`rgba(16,37,42,${contrast})`;
      ctx.lineWidth=light?.9:1.25;ctx.stroke();
    }
    // Head markings, mirrored about the ventral seam. Gill curve follows
    // the operculum; eyes sit on the upper shoulder of both flanks, not
    // the top of the skull or an extruded cylinder.
    for(const s of [1,-1]){
      ctx.save();ctx.translate(0,vOf(.5));ctx.scale(1,s);ctx.translate(0,-vOf(.5));
      const headX=xOf(.28),top=vOf(.095),middle=vOf(.24),bottom=vOf(.405);
      ctx.beginPath();ctx.moveTo(headX+8,top);ctx.bezierCurveTo(headX-9,vOf(.15),headX-14,middle,headX+9,bottom);
      ctx.strokeStyle='rgba(18,33,33,.24)';ctx.lineWidth=3.2;ctx.stroke();
      ctx.beginPath();ctx.moveTo(headX+10,top+1);ctx.bezierCurveTo(headX-6,vOf(.15),headX-11,middle,headX+12,bottom);
      ctx.strokeStyle='rgba(220,232,211,.30)';ctx.lineWidth=1.0;ctx.stroke();
      const lineV=vOf(.285);
      ctx.beginPath();ctx.moveTo(xOf(-.31),lineV+4);ctx.bezierCurveTo(xOf(-.14),lineV-6,xOf(.125),lineV-6,xOf(.245),lineV);
      ctx.strokeStyle='rgba(239,246,222,.15)';ctx.lineWidth=1.5;ctx.stroke();
      const cx=xOf(.354),cy=vOf(.195),ex=11,ey=9;
      ctx.beginPath();ctx.ellipse(cx,cy,ex+1.5,ey+1.5,0,0,2*Math.PI);ctx.fillStyle='rgba(22,29,27,.72)';ctx.fill();
      const eye=ctx.createRadialGradient(cx-1,cy-2,1,cx,cy,ex);
      eye.addColorStop(0,'#1b2827');eye.addColorStop(.48,'#202f30');eye.addColorStop(.52,iris);eye.addColorStop(.80,iris);eye.addColorStop(1,'#463d27');
      ctx.beginPath();ctx.ellipse(cx,cy,ex,ey,0,0,2*Math.PI);ctx.fillStyle=eye;ctx.fill();
      ctx.beginPath();ctx.ellipse(cx,cy,5.5,5.5,0,0,2*Math.PI);ctx.fillStyle='#122023';ctx.fill();
      ctx.beginPath();ctx.ellipse(cx-2.0,cy-2.4,1.7,1.6,0,0,2*Math.PI);ctx.fillStyle='rgba(233,244,236,.85)';ctx.fill();
      ctx.beginPath();ctx.moveTo(xOf(.48),vOf(.31));ctx.quadraticCurveTo(xOf(.447),vOf(.32),xOf(.421),vOf(.32));ctx.strokeStyle='rgba(57,50,42,.48)';ctx.lineWidth=1.5;ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;tex.userData.shared=true;tex.name='fish_hall_painted_skin_v1';
  shared=tex;return tex;
}
// Shader UV and canvas layout both keep a 12-pixel guard band at each edge.
// Angular coordinate is explicitly supplied at every body face vertex so the
// wrapped back seam does not interpolate through the belly on the last quad.
export function fishSkinUv(u,v,k){
  return [(PAD+u*(W-2*PAD))/W,1-(k*H+PAD+v*(H-2*PAD))/(H*skins.length)];
}
