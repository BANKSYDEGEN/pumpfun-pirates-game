// Keep live contracts and the Fight Master cue even when neither room has
// streamed in yet. The money-maker UI still owns every board request.
import * as T from 'three';
import { formatGoldAmount } from '../goldFormat.js';
import { makeFightGong } from './guildRooms.js';
import { wantedSockets } from './prizeRooms.js';
import { onGuildMark, drawGuildMark } from './guildMark.js';

const defaults=[['RAIDERS',150],['STALKERS',120],['CAPTAINS',250]];
let notices=[null,null,null];
const noop=()=>{};
export const guildEvents={
  gong:{rotation:{z:0}},
  revision:0,
  setPosters(rows){
    // Snapshot only the display values. The server may reuse row objects
    // and the same list is also used by the menu and the bounty claim code.
    const next=wantedSockets.map((_,i)=>{
      const row=rows?.[i];
      if(!row)return null;
      const name=String(row.name??'').replace(/\s+/g,' ').trim().toUpperCase();
      return {name:Array.from(name).slice(0,12).join('')||'UNKNOWN',pot:formatGoldAmount(row.pot)};
    });
    if(next.every((n,i)=>n?.name===notices[i]?.name&&n?.pot===notices[i]?.pot))return;
    notices=next;
    guildEvents.revision++;
  }
};

function warrant(c,index,logo){
  const live=notices[index];
  const [name,value]=defaults[index];
  const ink='#462719',red='#7e201b';
  const vellum=c.createLinearGradient(0,0,60,520);
  for(const [at,col] of [[0,'#bd8854'],[.07,'#f0d79b'],[.51,'#fbe8b7'],[.89,'#eac68b'],[1,'#bd8854']])
    vellum.addColorStop(at,col);
  c.fillStyle=vellum;c.fillRect(0,0,400,520);
  // Irregular fibres and ink stipple are stable across bounty changes.
  c.fillStyle='rgba(108,50,21,.105)';
  for(let i=0;i<560;i++)c.fillRect((i*317+23*index)%400,(i*i+19*i+131*index)%520,1+i%7,.6+i%3*.3);
  c.strokeStyle=ink;c.lineWidth=3;c.strokeRect(12,10,376,499);
  c.lineWidth=1.7;c.strokeRect(20,18,360,483);
  for(const x of [20,380])for(const y of [18,501]){
    c.save();c.translate(x,y);c.rotate(Math.PI/4);
    c.fillStyle=red;c.fillRect(-7,-7,14,14);c.restore();
  }
  function label(str,y,size,col,width){
    c.fillStyle=col;c.font='bold '+size+'px Georgia,"Times New Roman",serif';
    c.textAlign='center';c.textBaseline='middle';c.fillText(str,200,y,width);
  }
  label(live?'WANTED':'CONTRACT',68,65,red,334);
  c.fillStyle=ink;
  for(const y of [106,320,402]){
    c.fillRect(38,y,324,3);c.fillRect(56,y+6,288,1);
  }
  // The seal is printed into the parchment itself, using the same insignia
  // as the doors. The two rings remain while the local mark decodes.
  for(const radius of [92,99]){
    c.strokeStyle=red;c.lineWidth=radius===92?2:4;
    c.beginPath();c.arc(200,215,radius,0,Math.PI*2);c.stroke();
  }
  for(const x of [66,334])for(const dy of [-24,0,24]){
    const w=dy?9:17;
    c.fillStyle=ink;c.fillRect(x-w,214+dy,w*2,3);
  }
  if(logo)drawGuildMark(c,logo,120,135,160,160,ink);
  else label('✦',219,114,ink,150);
  label(live?live.name:name,367,51,ink,326);
  label((live?live.pot:value)+' Booty',451,45,red,324);
}

function postWarrants(parent,s,low){
  if(typeof document==='undefined'||!document.createElement)return noop;
  const canvas=document.createElement('canvas');
  const scale=low?.5:1;
  canvas.width=400*scale*wantedSockets.length;canvas.height=520*scale;
  const ctx=canvas.getContext?.('2d');
  if(!ctx)return noop;

  // One indexed draw for all notices. Apply the same shear as the wood
  // beneath them, including the fall across each individual sheet.
  const xyz=[],uv=[],idx=[],n=wantedSockets.length;
  wantedSockets.forEach(({x,y,z,w,h},i)=>{
    for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
      const u=x+(a-.5)*w;
      xyz.push(u,y+(b-.5)*h+(s.grade||0)*u,z);
      uv.push((i+.004+.992*a)/n,.004+.992*b);
    }
    const j=i*4;idx.push(j,j+1,j+2,j,j+2,j+3);
  });
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=low?1:4;
  const face=new T.Mesh(geo,new T.MeshBasicMaterial({map,toneMapped:false}));
  face.name='live_wanted_posters';parent.add(face);

  let logo=null,revision=-1;
  function sync(){
    if(revision===guildEvents.revision)return;
    for(let i=0;i<n;i++){
      ctx.save();ctx.scale(scale,scale);ctx.translate(i*400,0);
      ctx.beginPath();ctx.rect(0,0,400,520);ctx.clip();
      warrant(ctx,i,logo);
      ctx.restore();
    }
    map.needsUpdate=true;revision=guildEvents.revision;
  }
  onGuildMark(image=>{logo=image;revision=-1;sync();});
  sync();return sync;
}

export function guildFixtures(parent,s,low=false){
  if(s.id==='rent_2')return postWarrants(parent,s,low);
  if(s.id!=='rent_16')return noop;
  const pivot=makeFightGong(T,s);parent.add(pivot);
  let last=0,started=-10;
  function sync(time=0){
    const z=guildEvents.gong.rotation.z;
    if(z!==last){last=z;started=time;}
    const age=time-started;
    pivot.rotation.z=z&&age>=0&&age<3 ? z*Math.cos(8*age)*Math.exp(-1.48*age) : 0;
  }
  sync();return sync;
}
