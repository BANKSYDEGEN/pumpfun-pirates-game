import {createHall} from './hall.js';
import {createGames} from './games.js';
import {createMusic} from './music.js';
import {createSocial} from './social.js';
import {createSports} from './sports.js';
import {inside,toLocal,tables,seats,dart,pool} from './layout.js';
const dist=(x,z,q)=>Math.hypot(q[0]-x,q[1]-z);
const TUNES=['Play music','Pause music'];
export function createPub({parent,low=false,myId,deliver,place,pose,camera,canvas,walker,pirate,albedos=null,skullUrl='assets/skull_transparent.png'}){
 const hall=createHall(parent,low,skullUrl,albedos),music=createMusic();
 let kind='off',seat=-1,x=0,z=0,t=0,deadline=0,modal=false;
 const social=createSocial({myId,nearby:(hx,hz)=>inside(...toLocal(hx,hz)),
   validSeat(i,hx,hz){const s=seats[i];return !!s&&!s.guest&&dist(s.x,s.z,toLocal(hx,hz))<.96},
   onLoseSeat(){stand()},
   onGame(id,p){
    if(kind==='off')return;
    if(sports.active){if(p.act==='invite')social.send(id,{...p,act:'refuse',n:66});return}
    games.receive(id,p);
   }});
 function change(k,index=seat){
  if(!social.pose(k,index))return false;
  if(kind!==k||index!==seat){kind=k;seat=index;pose?.(k)}
  return true;
 }
 function onOpen(_type,worldView=false){
  modal=true;const data=document.documentElement.dataset;
  data.krakenGame='open';
  if(_type==='pool'||_type==='darts')data.krakenSports='1';
  if(worldView)data.krakenWorldView='1';
  change('play');
 }
 function onClose(){modal=false;const data=document.documentElement.dataset;delete data.krakenGame;delete data.krakenWorldView;delete data.krakenSports;change(seat>=0?'sit':'idle')}
 const handlers={cue:music.cue,onOpen,onClose};
 const sports=createSports({...handlers,parent,low,camera,canvas,walker,pirate});
 const games=createGames({...handlers,myId:social.myId,peers:social.peers,send:social.send});
 function stand(){
  if(kind==='off')return;
  if(modal){games.close();sports.close()}
  const s=seats[seat];
  change('idle',-1);
  if(s){[x,z]=s.exit;place?.(x,z,s.yaw)}
 }
 function sit(i){
  const s=seats[i];if(!s||s.guest||!change('sit',i))return;
  x=s.x;z=s.z;place?.(x,z,s.yaw);music.cue('step');
 }
 function dance(){if(!music.playing)music.play();change('dance')}
 function song(){if(music.playing)music.pause();else music.play()}
 function drink(){deadline=t+4;change('drink');music.cue('drink')}
 function prompt(){
  if(kind==='off'||modal)return [];
  const out=[],add=(label,fn)=>out.push({label,fn}),tune=()=>add(TUNES[+music.playing],song);
  if(kind==='dance'){add('Stop dancing',stand);add('Next song',music.next);tune();return out}
  if(kind==='drink'){add('Finish drink',()=>{change(seat>=0?'sit':'idle')});return out}
  const play=i=>{
    const game=tables[i][2];
    add(game==='echo'?'Tankard Echo':'Corsair Dice',()=>games.open(game));
  };
  if(seat>=0){
   const i=seats[seat].table;
   add('Stand up',stand);add('Raise a tankard',drink);
   if(i>=0)play(i);else add('Deliver rum',deliver);
   return out;
  }
  let best=-1,range=1.97;
  for(const s of seats){
   if(s.guest||social.taken(s.index))continue;
   const d=Math.hypot(x-s.x,z-s.z);if(d<range){best=s.index;range=d}
  }
  const bar=x>=8.1&&x<11.1&&z>=-6.15&&z<=5.21;
  const sitHere=()=>{if(best>=0)add('Take a seat',()=>sit(best))};
  if(bar){add('Deliver rum',deliver);add('House drink',drink);sitHere()}
  else if(dist(x,z,dart)<3.75)add('Play darts',()=>sports.open('darts'));
  else if(Math.abs(x-pool[0])<3.35&&Math.abs(z-pool[1])<2.42)add('Play pool',()=>sports.open('pool'));
  else if(Math.abs(x)<6.59&&z< -5.63){
    tune();add('Next song',music.next);add('Dance',dance)
  }
  else if(Math.hypot(x,z+1.34)<5.62){add('Dance',dance);tune();add('Next song',music.next)}
  else{
   const i=tables.findIndex(q=>dist(x,z,q)<2.72);
   if(i>=0){play(i);sitHere();add('Raise a tankard',drink)}
   else{sitHere();tune()}
  }
  return out;
 }
 function reset(hide=true){
  if(hide){hall.hide();sports.updateVisibility(Infinity);}
  if(kind!=='off'){
   games.close();sports.close();change('off',-1);social.reset();
  }
 }
 function tick(dt,u,v,available=true,muted=false,volume=1,present=available){
  t+=dt;x=u;z=v;
  const d=Math.hypot(x,z);
  music.update(d,muted,volume);
  if(!available||!inside(x,z)){reset(!present)}
  else{
   if(kind==='off')change('idle');
   if(kind==='drink'&&t>=deadline)change(seat>=0?'sit':'idle');
   sports.checkDistance(x,z);social.tick();
  }
  sports.updateVisibility(present?d:Infinity);
  hall.update(t,music.playing?music.beat:t*1.77,music,d,x,z,present);
 }
 return {tick,stand,reset,prompt,cast:hall.cast,music,social,
  use(i=0){const a=prompt()[i];if(a){a.fn?.();return true}return false},
  moveSportsWalker:sports.moveWalker,
  get modal(){return modal},get kind(){return kind},get seat(){return seat},
  get worldSports(){return sports.worldMode},
  get poolShotEye(){return sports.poolShotEye},
  get posed(){return kind!=='off'&&kind!=='idle'&&!sports.worldMode},
  dispose(){reset();games.dispose();sports.dispose();music.dispose();hall.dispose()}};
}
