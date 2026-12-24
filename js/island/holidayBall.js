import * as T from 'three';
import {newYearTarget,ballState,formatNewYearRemaining} from '../holidayCalendar.js';
import {createTrimmings} from './winterCraft.js';
import {charm} from './holidayCraft.js';

const tau=Math.PI*2, brass=0xc99342, gold=0xffce67, midnight=0x141737;
const point=(i,n,y,r)=>[r*Math.sin(tau*i/n),y,r*Math.cos(tau*i/n)];
function tower(b,low){
  b.rod([0,.8,0],[0,4.42,0],1.61,midnight,1.07,24);
  for(let i=0;i<12;i++){
    b.rod(point(i,12,.83,1.67),point(i,12,4.32,1.11),.064,brass);
    b.rod(point(i,12,.83,1.64),point(i+1,12,4.32,1.12),.034,0x568ca8);
    b.rod(point(i,12,4.32,1.2),point(i,12,4.94,2.15),.067,gold);
  }
  for(const [h,r] of [[1.04,1.7],[4.15,1.24],[4.95,2.19],[18.48,.68]]){
    b.rod([0,h-.12,0],[0,h,0],r,brass,r,32);
    b.rod([0,h,0],[0,h+.03,0],r,midnight,.005,32);
    const n=r<1?10:20;
    for(let i=0;i<n;i++)b.bulb(point(i,n,h-.05,r+.032),i%2?gold:0xcafaff,.062,.72);
  }
  for(let k=0;k<3;k++){
    b.rod(point(k,3,4.95,.33),point(k,3,19.14,.33),.064,brass);
    for(let i=0;i<16;i++){
      const p=point(k,3,4.95+i*.85,.33);
      b.rod(p,point(k+1,3,5.8+i*.85,.33),.024,0xc7ad82);
      b.bulb(p,i%2?0x5be2ff:gold,.064);
    }
  }
  b.rod([0,18.48,0],[0,19.6,0],.13,gold);
  charm(b,'newyear',[0,19.59,0],[1,0,0],1.25,0,true);
}
function crystal(materials,low){
  const b=createTrimmings(low), n=low?16:24, rows=low?10:16;
  const colors=[0x6886f0,0x83e7ff,0xffe993,0xf3ffff,0x36cdda,0xb092ef,0xffb847];
  const at=(i,j,r=1.87)=>{
    const a=Math.PI*(j/rows-.5);
    return point(i+(j%2)*.5,n,Math.sin(a)*r,r*Math.cos(a));
  };
  for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
    const p=at(i,j), q=at(i+1,j), d=at(i,j+1), e=at(i+1,j+1);
    const shade=.76+.22*Math.cos(7*i+3*j);
    const a=colors[(i+3*j)%colors.length],c=colors[(3*i+j+1)%colors.length];
    if(j)b.triangle(p,q,j%2?e:d,a,shade);
    if(j<rows-1)b.triangle(j%2?p:q,d,e,c,shade);
    if(j){
      b.rod(p,q,.016,brass);
      if(!low)b.rod(p,d,.012,midnight);
      if((i+j)%2===0 && j>1 && j<rows-1)
        b.bulb(at(i,j,1.91),i%2?0xffdb74:0xe0ffff,.046,.76,i*.41+j*.82);
    }
  }
  const group=b.finish('crystal',materials);
  group.name='newyear_ball';
  return group;
}

function board(){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');
  canvas.width=768;canvas.height=320;
  const ctx=canvas.getContext('2d');
  if(!ctx)return null;
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;
  tex.generateMipmaps=false;tex.minFilter=T.LinearFilter;
  const mat=new T.SpriteMaterial({map:tex,toneMapped:false,depthWrite:false});
  const sprite=new T.Sprite(mat);
  sprite.name='newyear_clock';sprite.scale.set(5.65,2.35,1);sprite.renderOrder=4;
  let previous='';
  function update(state){
    const n=state.remaining;
    const title=n>0?'LOCAL MIDNIGHT   •   '+state.year:'HAPPY NEW YEAR';
    const value=n>0?formatNewYearRemaining(n):String(state.year);
    if(previous===title+value)return;
    previous=title+value;
    ctx.fillStyle='#081429';ctx.fillRect(0,0,768,320);
    ctx.strokeStyle='#ffbf53';ctx.lineWidth=7;ctx.strokeRect(7,7,754,306);
    ctx.strokeStyle='#886642';ctx.lineWidth=2;ctx.strokeRect(19,19,730,282);
    ctx.textAlign='center';ctx.fillStyle='#ffda81';ctx.font='bold 41px Arial';
    ctx.fillText(title,384,81);
    ctx.fillStyle='#e7fcff';ctx.shadowColor='#42cde8';ctx.shadowBlur=19;
    ctx.font='900 '+(value.length>6?134:164)+'px Arial';
    ctx.fillText(value,384,n>0?224:245,690);ctx.shadowBlur=0;
    if(n>0){ctx.fillStyle='#ffda81';ctx.font='bold 24px Arial';ctx.fillText('HOURS   :   MINUTES   :   SECONDS',384,282,690);}
    tex.needsUpdate=true;
  }
  return {sprite,update,dispose(){mat.dispose();tex.dispose();}};
}

export function createBallDrop(b,materials,low){
  tower(b,low);
  const group=new T.Group(), ball=crystal(materials,low), sign=board();
  group.add(ball);if(sign)group.add(sign.sprite);

  return {group,update(now,rehearsal,camera,localNow=now){
    const target=newYearTarget(localNow);
    const state=ballState(rehearsal?target+(now-rehearsal):localNow,target);
    ball.position.y=16.46-9.60*state.drop;
    ball.rotation.y=(now%60000)*tau/30000;
    if(sign){
      const yaw=Math.atan2(camera.x,camera.z);
      sign.sprite.position.set(Math.sin(yaw)*1.86,2.74,Math.cos(yaw)*1.86);
      sign.update(state);
    }

  },dispose(){sign?.dispose();}};
}
