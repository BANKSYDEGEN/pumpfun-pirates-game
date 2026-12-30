import {mobileTableView,closeTableCamera} from '../casino/mobileTableView.js';
import * as T from 'three';
import {POKER,RISE} from './casinoClub.js';

// Anchors on the actual felt and bartops, in the loaded hall's local space.
// The preview and the harbor share this renderer and the same camera rig.
const rooms=new Map();
const TAU=2*Math.PI;
let active=null;
const surfaces={
 club_draw_1:[POKER[0][0],RISE+1.087,POKER[0][1],0,3.5,'draw'],
 club_draw_2:[POKER[1][0],RISE+1.087,POKER[1][1],0,3.5,'draw'],
 club_bess:[-25.55,3.841,-5.456,0,2.48,'bar'],
 club_tap:[0,1.174,-31.55,0,2.41,'bar'],
 casino_blackjack_2:[-5.4,.899,-11,Math.PI/2,2.52,'blackjack'],
 casino_dice_2:[-5.2,.684,-16.8,Math.PI/2,2.42,'dice']
};
const tileCache=new Map(),geos=new Map();
function geom(id,fn){if(!geos.has(id))geos.set(id,fn());return geos.get(id);}
function tile(key,w,h,fn){
 if(tileCache.has(key))return tileCache.get(key);
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const g=c.getContext('2d');fn(g,w,h);
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 const m=new T.MeshBasicMaterial({map,alphaTest:.28,side:T.DoubleSide});
 if(key)tileCache.set(key,m);return m;
}

function slab(parent,geo,mat,x,y,z){
 const m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m;
}
const surface=()=>geom('face',()=>{const g=new T.PlaneGeometry(1,1);g.rotateX(-Math.PI/2);return g;});
function shadow(root,x,z,w,d){
 const shade=tile('shade',64,64,g=>{
   const rad=g.createRadialGradient(32,32,2,32,32,32);
   rad.addColorStop(0,'#0b0705be');rad.addColorStop(.56,'#09060264');rad.addColorStop(1,'#12090200');g.fillStyle=rad;g.fillRect(0,0,64,64);
 });
 shade.transparent=true;shade.depthWrite=false;shade.alphaTest=.004;
 const m=slab(root,surface(),shade,x+.023,.001,z+.022);m.scale.set(w,1,d);
}
function paper(c){
 return tile('ivory'+c,160,224,g=>{
   const red=c!==null&&[1,2].includes(Math.floor(c/13)),col=red?'#b52628':'#17212a';
   const suit='♠♥♦♣'[Math.floor(c/13)],rank=['2','3','4','5','6','7','8','9','10','J','Q','K','A'][c%13];
   g.beginPath();g.roundRect?.(1,1,158,222,10);if(!g.roundRect)g.rect(1,1,158,222);
   const grad=g.createLinearGradient(0,0,148,210);
   grad.addColorStop(0,'#fffcee');grad.addColorStop(1,'#d9c9a7');g.fillStyle=grad;g.fill();
   g.strokeStyle='#a08c65';g.lineWidth=2;g.stroke();g.textAlign='center';g.textBaseline='middle';
   if(c===null){
     g.fillStyle='#641426';g.fillRect(8,8,144,208);g.strokeStyle='#cb9863';g.strokeRect(14,14,132,196);
     g.translate(80,112);g.fillStyle='#c69663';
     for(let i=-4;i<=4;i++)for(let j=-6;j<=6;j++){
       g.beginPath();g.arc(i*14,j*15,1.8,0,TAU);g.fill();
     }
     for(let i=0;i<16;i++){g.rotate(TAU/16);g.beginPath();g.moveTo(-4,0);g.lineTo(0,i%4?35:53);g.lineTo(4,0);g.fill();}
     return;
   }
   g.fillStyle=col;
   for(let k=0;k<2;k++){
     g.font='900 56px Arial';g.fillText(rank,35,36,65);g.font='700 39px Arial';g.fillText(suit,30,81);
     g.translate(160,224);g.rotate(Math.PI);
   }
   g.font='900 65px Arial';g.fillText(rank,80,108,114);g.font='800 58px Arial';g.fillText(suit,80,158,102);
   g.strokeStyle='#b49054';g.strokeRect(48,35,64,2);g.strokeRect(48,185,64,2);
 });
}
function pipMat(n){
 return tile('pip'+n,96,96,g=>{
   const grad=g.createLinearGradient(0,0,72,96);grad.addColorStop(0,'#fffaea');grad.addColorStop(1,'#c9b694');
   g.fillStyle=grad;g.fillRect(0,0,96,96);g.strokeStyle='#847057';g.strokeRect(0,0,96,96);
   const points=n===1?[[0,0]]:[[-1,-1],[1,1]];
   if(n>=4)points.push([-1,1],[1,-1]);if(n===6)points.push([-1,0],[1,0]);if(n===3||n===5)points.push([0,0]);
   for(const [x,y] of points){g.fillStyle=n===1?'#b61d2f':'#1d1818';g.beginPath();g.arc(48+x*29,48+y*29,n===1?15:11,0,TAU);g.fill();}
 });
}
function die(t,v,x,z,size,seed,toss){
 const faces=[3,4,1,6,2,5].map(pipMat);
 const cube=geom('cube',()=>{
   const g=new T.BoxGeometry(1,1,1,6,6,6),a=g.attributes.position;
   for(let i=0;i<a.count;i++){
     const point=new T.Vector3().fromBufferAttribute(a,i),center=point.clone().clampScalar(-.41,.41);
     center.add(point.sub(center).normalize().multiplyScalar(.09));a.setXYZ(i,center.x,center.y,center.z);
   }
   return g;
 });
 const m=slab(t.group,cube,faces,x,size*.5,z);m.scale.setScalar(size);
 const e=({1:[0,0],2:[-1,0],3:[0,1],4:[0,-1],5:[1,0],6:[2,0]})[v];
 const rot=new T.Quaternion().setFromEuler(new T.Euler(e[0]*Math.PI/2,seed*.7,e[1]*Math.PI/2,'YXZ'));
 m.quaternion.copy(rot);shadow(t.group,x,z,size*2,size*1.65);
 if(toss)t.motion.push(ms=>{
   const p=Math.min(1,ms/860),q=1-p;
   m.position.set(x+q*q*.28,size/2+q*.21*Math.abs(Math.sin(p*11))+q*.095,z+.21*q*q);
   m.quaternion.copy(rot).multiply(new T.Quaternion().setFromEuler(new T.Euler(q*q*12,seed*q,q*q*17)));
 });
}
function pile(t,x,z,n){
 if(!n)return;
 const geo=geom('stack',()=>new T.CylinderGeometry(.054,.054,1,24));
 const height=.015*Math.min(10,Math.max(1,Math.ceil(n/2)));
 const mat=tile('stack'+(n>6),128,128,g=>{
   g.fillStyle=n>6?'#1c3972':'#962d26';g.fillRect(0,0,128,128);g.fillStyle='#e8d8b3';
   for(let i=0;i<8;i++)g.fillRect(i*16,0,5,128);
   g.fillStyle='#201607';for(let i=1;i<5;i++)g.fillRect(0,i*25,128,1.5);
 });
 const cap=tile('chip'+(n>6),128,128,g=>{
   g.fillStyle=n>6?'#183867':'#9d2724';g.fillRect(0,0,128,128);g.translate(64,64);
   g.fillStyle='#ffe8b7';g.strokeStyle='#dec083';g.lineWidth=4;
   for(let i=0;i<12;i++){g.rotate(TAU/12);g.fillRect(-6,-64,12,17);}
   g.beginPath();g.arc(0,0,37,0,TAU);g.stroke();g.font='42px Georgia';g.textAlign='center';g.fillText('♦',0,14);
 });
 const m=slab(t.group,geo,[mat,cap,mat],x,height/2+.001,z);m.scale.y=height;
 shadow(t.group,x,z,.225,.167);
}
function badge(t,text,x,z,w,highlight=false){
 const m=tile('',384,64,g=>{
    g.fillStyle=highlight?'#704220':'#161215';g.fillRect(0,0,384,64);
    g.strokeStyle=highlight?'#ffe292':'#a97c45';g.lineWidth=3;g.strokeRect(2,2,380,60);
    g.font='bold 32px Georgia';g.textAlign='center';g.fillStyle='#ffe9b6';g.fillText(text,192,43,358);
 });
 t.transient.push(m);const label=slab(t.group,surface(),m,x,.006,z);label.scale.set(w,1,w/6);
}
export function sharedBlackjackCardSpot(i,count,x,z,maxWidth,preferred){
 const cols=Math.min(6,count),rows=Math.ceil(count/cols);
 const w=Math.min(preferred,maxWidth/cols-.009,.23/(rows*1.4));
 const row=Math.floor(i/cols),inRow=Math.min(cols,count-row*cols);
 return {x:x+(i%cols-(inRow-1)/2)*(w+.009),
   z:z+(row-(rows-1)/2)*(w*1.4+.009),w};
}
function hand(t,cards,x,z,w,own,deal,selection=[],laneWidth=0){
 if(laneWidth)cards=cards.slice(0,21);
 const gap=cards.length<2?0:Math.min(w*.88,(own?.91:w<.11?.26:.48)/Math.max(1,cards.length-1));
 const middle=(cards.length-1)/2;
 if(!cards.length)return;
 shadow(t.group,x,z,laneWidth||gap*cards.length*1.45+w,laneWidth?.20:w*2);
 cards.forEach((c,i)=>{
   const k=i-middle,bend=laneWidth?0:.075*k;
   const at=laneWidth?sharedBlackjackCardSpot(i,cards.length,x,z,laneWidth,w):{x:x+k*gap,z:z+Math.min(.086,.017*k*k),w};
   const m=slab(t.group,surface(),paper(c),at.x,.013+.003*i,at.z);
   if(laneWidth)m.name='shared-blackjack-card';
   m.rotation.y=-bend;m.scale.set(at.w,1,at.w*1.4);
   if(own){m.userData.index=i;t.cards.push(m);}
   if(selection.includes(i)){m.position.z-=.088;m.position.y+=.025;}
   if(deal){
     const dest=m.position.clone();
     t.motion.push(ms=>{
       const a=1-Math.min(1,Math.max(0,(ms-i*80)/445)),q=a*a;
       m.position.copy(dest).lerp(new T.Vector3(.64,.06,-.25),q);
       m.position.y+=.076*Math.sin(Math.PI*q);
       m.rotation.y=-bend+q*.97;
     });
   }
 });
}
// A single local drink on the edge of the real counter. No inventory mutation.
function drink(t){
 const lime=t.drink==='lime',x=t.id==='club_tap'?-1.07:1.053,z=.025;
 const material=(tag,props)=>{
   if(!tileCache.has(tag))tileCache.set(tag,new T.MeshBasicMaterial(props));
   return tileCache.get(tag);
 };
 const disc=(r,h,y,mat)=>{
   const m=slab(t.group,geom('glass',()=>new T.CylinderGeometry(1,.875,1,24)),mat,x,y,z);
   m.scale.set(r,h,r);return m;
 };
 shadow(t.group,x,z,.33,.255);
 disc(.114,.012,.006,material('tray',{color:0xb88443}));
 disc(.081,.211,.12,material('glass',{color:0xfdf6d4,transparent:true,opacity:.28,depthWrite:false}));
 disc(.074,.139,.102,material(lime?'green':'amber',{color:lime?0x94b456:0x9f4816}));
 const rim=slab(t.group,geom('rim',()=>new T.TorusGeometry(.08,.0038,5,24)),material('lip',{color:0xffe8c2}),x,.229,z);rim.rotation.x=Math.PI/2;
 for(let i=0;i<3;i++){
   const m=slab(t.group,geom('ice',()=>new T.BoxGeometry(.052,.05,.052)),material('ice',{color:0xfffaf1,transparent:true,opacity:.61}),
     x+Math.cos(i*2)*.034,.18+i*.004,z+Math.sin(i*2)*.034);
   m.rotation.set(.25,i*2,.5);
 }
 const slice=disc(.055,.009,.21,material(lime?'slice':'orange',{color:lime?0xbed56a:0xffac43}));
 slice.rotation.x=1.17;slice.position.x+=.064;
}
function clear(t){
 t.group.clear();t.motion.length=0;t.cards.length=0;
 for(const m of t.transient){m.map.dispose();m.dispose();}t.transient.length=0;
}
export function presentRoom(room,selection=[]){
 const t=rooms.get(room.id);if(!t)return;

 const key=JSON.stringify([room.round,room.phase,room.seats,room.dealer,room.dice,selection,room.pot,t.drink]);
 if(key===t.key)return;
 const old=t.last;t.key=key;t.last=room;
 const deal=!old||old.round!==room.round||old.phase==='draw'&&room.phase!=='draw'||
   JSON.stringify(old?.seats.find(s=>s.me)?.cards)!==JSON.stringify(room.seats.find(s=>s.me)?.cards);
 clear(t);
 const seats=room.seats,own=seats.find(p=>p.me);
 const order=own?[own,...seats.filter(p=>p!==own)]:seats;
 if(t.game==='draw'){
   const pos=[[0,.505],[-.82,-.43],[.82,-.43],[-1.05,.23],[1.05,.23]];
   if(t.root.userData.cardSeats){
     const offset=room.id==='club_draw_1'?0:2;
     for(let i=0;i<2;i++)t.root.userData.cardSeats[offset+i]=!order[i+1]||order[i+1].bot;
   }
   order.forEach((p,i)=>{
     const [x,z]=pos[i],me=p.me;
     if(!p.fold)hand(t,p.cards,x,z,i===0?.204:.131,me,deal,selection);
     badge(t,(me?'You':p.name)+(p.bot?' · NPC':'')+'  '+(p.fold?'Fold':p.move),x,z+(i===0?.264:.191),i===0?.89:.652,p.won>0);
     if(p.wager)pile(t,x*.63,z*.47,p.wager);
   });
   if(room.pot||room.award)badge(t,'POT   '+(room.pot||room.award),0,0,.49,true);
 }else if(t.game==='blackjack'){
   // Keep the entire dealer pack forward of the raised chip tray (z=.32).
   hand(t,room.dealer,0,.52,.139,false,deal||room.phase==='show',[],.96);
   const spots=[[0,1.04],[-.54,.925],[.54,.925],[-.94,.594],[.94,.594]];
   order.forEach((p,i)=>{
     const [x,z]=spots[i],w=i===0?.137:.104;
     hand(t,p.cards,x,z,w,false,deal,[],i<3?.39:.28);
     badge(t,(p.me?'You':p.name)+' · '+p.move,x,z+.16,.43,p.won>0);
   });
 }else if(t.game==='bar'){
   if(t.drink)drink(t);
   order.forEach((p,i)=>{
     const x=(i-(order.length-1)/2)*.715;
     const dice=p.roll?[...p.roll.locked,...p.roll.dice]:[];
     for(let j=0;j<dice.length;j++)die(t,dice[j],x+.119*(j-2),j<p.roll.locked.length?-.075:.068,.092,j+.3,
       !old||old.round!==room.round||old.seats.find(s=>s.name===p.name)?.rolls!==p.rolls);
     badge(t,(p.me?'You':p.name)+' · '+(p.roll?.total||p.move),x,.249,.591,!!p.won);
   });
 }else if(t.game==='dice'){
   room.dice.forEach((v,j)=>die(t,v,(j-.5)*.39,-.083,.215,j+1,old?.phase!=='show'));
   order.forEach((p,i)=>{
     const x=(i-(order.length-1)/2)*.359;
     pile(t,x,.247,p.wager);badge(t,(p.me?'You':p.name)+' '+p.move,x,.415,.341,!!p.won);
   });
 }
 t.start=performance.now();t.group.updateMatrixWorld(true);
}
export function roomTick(t,now){
 if(!t.motion.length)return;
 const dt=now-t.start;
 for(const f of t.motion)f(dt);
 if(dt>1400)t.motion.length=0;
 t.group.updateMatrixWorld(true);
}
export function mountRooms(root,low=false,probe=null,preview=false,renderProbe=null){
 root.userData.cardSeats=[true,true,true,true];
 for(const [id,[x,y,z,angle,width,game]] of Object.entries(surfaces)){
   const group=new T.Group();group.name='shared_'+id;group.position.set(x,y,z);group.rotation.y=angle;
   group.userData.live=true;root.add(group);
   rooms.set(id,{id,root,group,game,width,low,transient:[],cards:[],motion:[],key:''});
 }
 if(preview||!probe||!globalThis.document)return;
 const gate=new T.LOD(),pos=new T.Vector3();root.add(gate);
 let due=0,prior=null,waiting=false;
 gate.update=cam=>{
   const now=performance.now();
   if(active)return;
   if(prior)roomTick(prior,now);
   if(now<due||waiting)return;
   due=now+1500;
   if(!probe()||document.hidden){
     // Keep cards/chips already presented during a jump. No new watch
     // request occurs without strict interior feet, and hidden tabs still clear.
     if(!document.hidden&&renderProbe?.()===true)return;
     if(prior){clear(prior);prior.key='';prior=null;}return;
   }
   let pick=null,min=low?4.6:7;
   for(const t of rooms.values()){
     const d=t.group.getWorldPosition(pos).distanceTo(cam.position);
     if(d<min){min=d;pick=t;}
   }
   if(prior&&prior!==pick){clear(prior);prior.key='';}
   prior=pick;
   if(!pick)return;
   waiting=true;
   import('../pvpSave.js').then(m=>m.invApi('casino_room',{station:pick.id,op:'watch'}))
    .then(r=>{if(!active&&r?.room&&pick===prior)presentRoom(r.room);else if(!r?.ok)due=performance.now()+12000;})
    .catch(()=>{due=performance.now()+12000;}).finally(()=>waiting=false);
 };
}
export const getRoom=id=>rooms.get(id);
export function seatCamera(t,cam){
 const aspect=cam.aspect,tan=Math.tan(cam.fov*Math.PI/360);
 const bar=t.game==='bar',bj=t.game==='blackjack';
 const width=t.width,angle=bar?1.012:aspect<.9?1.06:.886;
 const h=bar?1.32:bj?1.52:2.22;
 const dist=Math.max(width/(aspect*tan*1.83),h/(1.50*tan))+.34;
 // Keep the portrait camera below the hanging signs and behind the local hand.
 const d=Math.min(dist,bar?2.85:bj?3.56:3.81);
 const z=(bj?.705:0)+.09;
 const pos=t.group.localToWorld(new T.Vector3(0,d*Math.sin(angle),z+d*Math.cos(angle)));
 const target=t.group.localToWorld(new T.Vector3(0,0,z));
 cam.position.copy(pos);cam.lookAt(target);
 if(dist>d)cam.fov=Math.min(102,Math.atan(tan*dist/d)*360/Math.PI);
 cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
}
export function occupy(id,view,toggle){
 const t=rooms.get(id),cam=view?.camera,walker=view?.walker?.w,canvas=view?.canvas;
 if(!t||!cam||!walker||!canvas)return null;
 const orig=walker.camHook,body=walker.body,vis=body?.visible,old=cam.fov,close=mobileTableView()&&t.game!=='bar'?closeTableCamera(cam,canvas,t.group,
   ()=>t.game==='blackjack'?[-.73,.73,.025,.35,1.24]:t.game==='draw'?[-.71,.71,.04,.19,.84]:[-.72,.72,.13,-.45,.49],
   ()=>[document.querySelector('.dbl .cap'),document.querySelector('.dbl .moves')]):null,eye=!!view.worldEye&&!close;
 let raf=0,down=null,alive=true;
 active=t;view.lock?.(true);if(!eye&&body)body.visible=false;
 document.body.classList.add('pfp-seated');
 const ray=new T.Raycaster();
 function select(e){
   if(e.target!==canvas)return;
   if(eye){
     if(e.type==='pointerdown'){
       if(e.button===0&&e.isPrimary!==false&&!e.shiftKey&&document.pointerLockElement!==canvas)down={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:walker.camYaw,pitch:walker.pitch,time:performance.now()};
       return;
     }
     if(e.type!=='pointerup'||down?.id!==e.pointerId)return;
     const d=down;down=null;
     if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>9||Math.abs(walker.camYaw-d.yaw)+Math.abs(walker.pitch-d.pitch)>.025||performance.now()-d.time>650)return;
   }else{
     e.stopImmediatePropagation();
     if(e.type!=='pointerdown')return;
   }
   if(!t.cards.length)return;
   const b=canvas.getBoundingClientRect();
   ray.setFromCamera({x:(e.clientX-b.left)/b.width*2-1,y:1-(e.clientY-b.top)/b.height*2},cam);
   const hit=ray.intersectObjects(t.cards,false)[0];
   if(hit)toggle(hit.object.userData.index);
 }
 const events=eye?['pointerdown','pointerup']:['pointerdown','pointerup','click','touchstart','touchend'];
 const cancel=()=>{down=null;};
 for(const ev of events)addEventListener(ev,select,true);
 if(eye){addEventListener('pointercancel',cancel,true);addEventListener('blur',cancel,true);}
 const hook=()=>{cam.fov=old;if(close)close.tick();else seatCamera(t,cam);roomTick(t,performance.now());};
 if(eye){const tick=now=>{if(!alive)return;roomTick(t,now);raf=requestAnimationFrame(tick);};raf=requestAnimationFrame(tick);}
 else{walker.camHook=hook;hook();}
 return ()=>{
   if(!alive)return;alive=false;
   for(const ev of events)removeEventListener(ev,select,true);
   if(eye){cancelAnimationFrame(raf);removeEventListener('pointercancel',cancel,true);removeEventListener('blur',cancel,true);}
   else{
      if(walker.camHook===hook)walker.camHook=orig;
      if(body)body.visible=vis;
      cam.fov=old;close?.dispose();cam.updateProjectionMatrix();
   }
   active=null;view.lock?.(false);document.body.classList.remove('pfp-seated');
   clear(t);t.key='';t.last=null;t.drink='';
 };
}
