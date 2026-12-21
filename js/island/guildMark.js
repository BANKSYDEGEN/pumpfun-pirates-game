// One decode of the game's own skull for the cast medallions and printed notices.
let url='assets/skull_transparent.png', source,ready=false;
const queue=[];
export function setGuildMark(path){if(!source)url=path;}
export function onGuildMark(cb){
  if(typeof Image==='undefined')return;
  if(ready){cb(source);return;}
  queue.push(cb);
  if(source)return;
  source=new Image();
  source.onload=()=>{ready=true;for(const fn of queue.splice(0))fn(source);};
  source.onerror=()=>{queue.length=0;source=null;};
  source.src=url;
}
const masks=new Map();
export function drawGuildMark(ctx,img,x,y,w,h,color){
  if(!masks.has(color)){
    const stamp=document.createElement('canvas');stamp.width=stamp.height=256;
    const c=stamp.getContext('2d');c.drawImage(img,0,0,256,256);
    c.globalCompositeOperation='source-in';c.fillStyle=color;c.fillRect(0,0,256,256);
    masks.set(color,stamp);
  }
  ctx.drawImage(masks.get(color),x,y,w,h);
}
