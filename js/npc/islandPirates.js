import * as T from 'three';
import { pirateFigure } from '../pirates.js';
import { setBodyLook } from '../pirateGear.js';
import {attachBlade} from '../onfoot/shoreCrewBlade.js';
import { pointInPoly } from '../island/safeZones.js';
import {populationDensity,populationBudget} from '../worldPopulation.js';
import { FREEBOOTERS, journal } from './people.js';
import { createEncounter, DUEL } from './encounter.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

const wrap=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));

// Both clients start from the same clock position. Fights and
// collision corrections stay local, like the game's land Pilly encounters.
export function routePose(i,ms){
  const len=Math.hypot(FREEBOOTERS[i].start[0]-FREEBOOTERS[i].end[0],FREEBOOTERS[i].start[1]-FREEBOOTERS[i].end[1]);
  const duration=len/1.38, half=duration+2.4;
  const t=(ms/1000+i*7.31)%(half*2),back=t>=half,s=back?t-half:t;
  return {back,f:back?Math.max(0,1-s/duration):Math.min(1,s/duration),wait:Math.max(0,s-duration)};
}


export function createIslandPirates({world,layout,low,actor,hurt,say,scope,weather,
  now=Date.now,makeFigure=pirateFigure,crewDefender=null,crewHurt=null}){
  const root=new T.Group();root.name='freebooters';root.userData.live=true;world.root.add(root);
  const material=new T.MeshLambertMaterial({vertexColors:true});
  const safe=(x,z)=>pointInPoly(...layout.harborToFoot(x,z));
  let stormActive=null,lastLife=null,log=null,owner='',lastHitAt=-Infinity,nextScan=0;
  function book(){
    const k='pfp.npc.1.'+scope();
    if(!log||owner!==k){
      owner=k;let store;try{store=globalThis.localStorage;}catch{}
      log=journal(store,k);
    }
    return log;
  }
  function remember(id,ev){
    return book().record(id,ev);
  }
  const fights=createEncounter({world,safe,player:actor,hurt,remember,crewDefender,crewHurt,
    notice(a,kind){
      const name=a.def.name.toUpperCase();
      if(kind==='down')say(name+' · DEFEATED',1500);
      else if(kind==='retaliate')say(name+' DRAWS STEEL',1300);
      else if(now()-lastHitAt>2600){lastHitAt=now();say(name+' · DODGE THE CUTLASS',710);}
    }});
  const sites=FREEBOOTERS.map((def,i)=>{
    const convert=q=>{const [x,z]=layout.footToHarbor(...q);return {x,z};};
    const start=convert(def.start),end=convert(def.end);
    return {i,def,start,end,centre:{x:(start.x+end.x)/2,z:(start.z+end.z)/2},respawnAt:0,a:null};
  });
  const active=new Set();
  function load(s){
    const {def,start,end,i}=s, pose=routePose(i,now());
    const a=fights.spawn(def,start,end);
    a.x=start.x+(end.x-start.x)*pose.f;a.z=start.z+(end.z-start.z)*pose.f;
    a.y=world.ground(a.x,a.z);a.goal=pose.back?start:end;
    a.wait=pose.wait;a.yaw=Math.atan2(end.x-start.x,end.z-start.z)+(pose.back?Math.PI:0);
    s.a=a;active.add(s);
    const fig=makeFigure({worldLitWardrobe:true,low:true,v8Display:!low,female:def.female,height:1.74+(i%3)*.04,clip:'idle',
      gear:{outfit:['coat','shirt','tshirt','tank'][i%4],hat:['tricorn','bandana','none','bicorne'][i%4],
        pants:'classic_pants',boots:'boots_classic',outfitColor:1+(i*7)%12},
      onReady(p,dressed){
        if(s.a!==a)return;
        setBodyLook(p,{skinColor:2+i%7,hairColor:1+i%5,eyeColor:1+i%4});
        attachBlade(a,p,fig,material);
        Promise.resolve(dressed).catch(()=>{}).then(()=>{if(s.a===a)a.dressed=true;});
      }});
    fig.name='freebooter_'+def.id;fig.visible=false;a.fig=fig;root.add(fig);
  }
  function release(s){
    const a=s.a;
    if(a.down)s.respawnAt=now()+a.down*1000;
    a.ready=false;a.fig.userData.dispose?.();a.fig.removeFromParent();
    active.delete(s);fights.actors.delete(a);s.a=null;
  }
  function scan(p,ms){
    const r=low?39:59;
    for(const s of active)if(distance(s.centre,p)>r+28&&!s.a.anger)release(s);
    const cap=populationBudget(low?2:4,low?2:6,populationDensity('residents'));
    // Lowering density never deletes an ongoing hostile encounter.
    if(active.size>cap)for(const s of [...active].filter(s=>!s.a.anger&&!s.a.down).sort((a,b)=>distance(b.centre,p)-distance(a.centre,p))){
      if(active.size<=cap)break;release(s);
    }
    if(active.size>=cap)return;
    let best=null,d=r+10;
    for(const s of sites){
      if(s.a||s.respawnAt>ms)continue;
      const range=distance(s.centre,p);if(range<d){d=range;best=s;}
    }
    if(best)load(best);
  }
  function place(a,dt){
    const f=a.fig;
    const valid=a.dressed&&Number.isFinite(a.y)&&!world.blocked(a.x,a.z)&&world.water(a.x,a.z)==null&&!safe(a.x,a.z);
    a.ready=!!valid&&!a.down;
    f.visible=!!valid&&(!a.down||a.down>DUEL.respawn-1.25);
    if(!f.visible)return;
    const fall=a.down?Math.min(1,(DUEL.respawn-a.down)/.54):0;
    f.position.set(a.x,a.y+.01+.22*fall,a.z);
    f.rotation.order='YXZ';f.rotation.x=-1.5*fall;
    f.rotation.y+=wrap(a.yaw,f.rotation.y)*Math.min(1,dt*13);
    f.userData.v4?.play(a.moving?(a.anger?'run':'walk'):'idle',{fade:.12});
    f.userData.disposition=a.down?'down':a.anger?'hostile':'neutral';
  }
  function tick(dt,on){
    const p=on&&actor(),ms=now();
    const life=world.harborLife,storm=!!weather().storm;
    if(life&&(life!==lastLife||storm!==stormActive)){
      lastLife=life;stormActive=storm;
      for(const a of life.residents)a.shelter=storm;
    }
    if(!p?.alive){for(const s of active)release(s);nextScan=0;return;}
    if(ms>=nextScan||ms<nextScan-350){scan(p,ms);nextScan=ms+320;}
    for(const s of active){
      const a=s.a;
      fights.step(a,dt);place(a,dt);
    }
  }
  function reset(){
    for(const s of active){s.respawnAt=0;s.a.down=0;release(s);}
    for(const s of sites)s.respawnAt=0;
    log=null;owner='';nextScan=0;
  }
  return {fights,tick,reset,sites,
    dispose(){reset();material.dispose();root.removeFromParent();}};
}
