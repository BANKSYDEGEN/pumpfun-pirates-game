import { RAIDER_RECOVERY } from '../../raiderMotion.js';
import { label } from './props.js';

// Identical depth-tested, five-segment health strips. Only the fill color
// distinguishes an ally. Keep the health canvas entirely free of text.
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
const WIDTH=256,HEIGHT=26,PAD=4,INNER=WIDTH-2*PAD;

export function healthStrip(parent){
  const bar=label('',{w:WIDTH,h:HEIGHT,sx:1.68,occluded:true});
  bar.visible=false;
  bar.position.y=2.14;
  parent.add(bar);
  return bar;
}
function paintBar(e,fraction){
  const map=e.bar.material.map,g=map.image.getContext('2d');
  const v=clamp(e.hp/e.max,0,1);
  g.clearRect(0,0,WIDTH,HEIGHT);
  g.fillStyle='#07121bf5';g.fillRect(0,0,WIDTH,HEIGHT);
  g.fillStyle='#38404a';g.fillRect(PAD,PAD,INNER,HEIGHT-2*PAD);
  // The short ivory trail shows the last loss without a damage number.
  g.fillStyle='#ffefc5';g.fillRect(PAD,PAD,INNER*fraction,HEIGHT-2*PAD);
  g.fillStyle=e.ally?'#48d4ff':v>.5?'#48e7ad':v>.24?'#ffbc45':'#fc534c';
  g.fillRect(PAD,PAD,INNER*v,HEIGHT-2*PAD);
  g.fillStyle='#071422b8';
  for(let i=1;i<5;i++)g.fillRect(Math.round(PAD+INNER*i/5)-1,PAD,2,HEIGHT-2*PAD);
  map.needsUpdate=true;
}

export function updateHp(e,previous=e.hp){
  if(e.hp<=0&&e.callout)e.callout.visible=false;
  const show=!e.dead&&e.hp>0&&e.hp<e.max;
  e.bar.visible=e.bar.material.visible=show;
  e.trail=show&&previous>e.hp&&!reduced ? .46 : 0;
  e.trailFrom=previous;
  e.trailStep=6;
  if(show)paintBar(e,(e.trail?previous:e.hp)/e.max);
}

function advanceBar(e,dt,actor,me,scale){
  if(!e.bar.visible)return;
  if(e.trail>0){
    e.trail=Math.max(0,e.trail-dt);
    const step=Math.min(6,Math.ceil(e.trail*18));
    if(step!==e.trailStep){
      e.trailStep=step;paintBar(e,(e.hp+(e.trailFrom-e.hp)*step/6)/e.max);
    }
  }
  const d=me?Math.hypot(actor.x-me.x,actor.z-me.z):0;
  const width=clamp(d*.17,1.68,4.25)/scale,height=width*HEIGHT/WIDTH;
  e.bar.scale.set(width,height,1);
  e.bar.position.y=(e.ally?2.12:2.02)+height/2;
}

// Use only the local roster's real HP. Keep the sprite on the follower
// root, away from gear replacement, and allocate it on the first wound.
export function syncCrewHp(c,hp,max,previous=hp){
  if(!c.healthHud){
    if(!(hp>0&&hp<max))return;
    c.healthHud={ally:true,bar:healthStrip(c.p.object)};
  }
  const hud=c.healthHud;
  hud.hp=hp;hud.max=max;
  updateHp(hud,previous);
}
export function tickCrewHp(c,dt,me,seated=false){
  const hud=c.healthHud;
  if(!hud)return;
  hud.bar.visible=hud.bar.material.visible&&!c.shoreDead&&!seated&&!c.spectating&&
    !c.zip&&!c.body?.swim&&!c.body?.climb&&!c.p.object.userData.canoeSeat;
  advanceBar(hud,dt,c,me,c.p.object.scale.y||1);
}
export function releaseCrewHp(c){
  const bar=c.healthHud?.bar;
  if(!bar)return;
  bar.removeFromParent();bar.material.map.dispose();bar.material.dispose();
  c.healthHud=null;
}

function callout(e,text,color){
  if(!e.o.parent)return;
  if(!e.callout){
    const s=label('',{w:256,h:80,sx:1.6,occluded:true});
    s.name='Pilly combat cue';s.renderOrder=9;e.callout=s;e.o.parent.add(s);
  }
  const s=e.callout;
  if(s.userData.text!==text||s.userData.ink!==color){
    const map=s.material.map,g=map.image.getContext('2d');
    g.clearRect(0,0,256,80);
    g.font='900 33px system-ui';
    g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
    g.strokeStyle='#07121c';g.lineWidth=9;g.strokeText?.(text,128,39,241);
    g.fillStyle=color;g.fillText?.(text,128,39,241);
    map.needsUpdate=true;s.userData.text=text;s.userData.ink=color;
  }
  s.visible=s.material.visible=true;
}

// Windup and stagger cues are separate from the strip.
export function tickPillyHud(e,dt,me){
  const scale=e.K.scale||1;
  advanceBar(e,dt,e,me,scale);
  if(!e.dead&&e.aim)callout(e,e.aim.target?'AIMING':'DODGE','#ffbf44');
  else if(!e.dead&&e.swing>RAIDER_RECOVERY&&(e.pilly?.root||e.tag==='local_patrol'))callout(e,'SLASH','#ff8765');
  else{
    if(e.callout)e.callout.visible=false;
    return;
  }
  const s=e.callout;
  if(!s)return;
  const w=clamp((me?Math.hypot(e.x-me.x,e.z-me.z):0)*.17,1.68,4.25);
  s.scale.set(w,w*80/256,1);
  s.position.set(e.x,e.o.position.y+2*scale+w*(e.bar.visible ? .33 : .22),e.z);
}
export function releaseHud(e){
  if(e.callout){
    e.callout.removeFromParent();e.callout.material.map.dispose();e.callout.material.dispose();
    e.callout=null;
  }
}
