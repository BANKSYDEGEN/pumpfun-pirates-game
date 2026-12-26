// Test via a local server at the game root in a browser with the game's import map.
import * as T from 'three';
import {createFollowers} from '../../js/onfoot/followers.js';
import {rig} from '../../js/onfoot/swimPose.js';
import {tickPirates} from '../../js/pirates.js';
import {deckhandSeed} from '../../js/shipCrewRoster.js';

export async function checkDeckhands({low=false,draw=()=>{}}={}){
  const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1.65,.05,100);
  camera.position.set(0,1.31,4.3);camera.lookAt(0,.95,0);camera.updateMatrixWorld();
  const w={x:0,z:2,y:0,yaw:0,speed:0,jumps:0,body:{}};
  let wet=false;
  const world={ground:()=>0,water:()=>wet?3:null,blocked:()=>false};
  const mirrored=[];
  const F=createFollowers({scene,world,walker:{w},low,stageLocal:true,
    shoreRoster:{health:()=>100},mirror:(o,dt,suppress)=>{if(suppress)mirrored.push(o);}});
  const poses=Array.from({length:3},(_,i)=>({
    position:new T.Vector3((i-1)*1.45,0,0),speed:0,yaw:0,size:1,
    seed:deckhandSeed(i),motion:{at:0}
  }));
  const dt=1/60;
  try{
    assert(!F.patrol(poses,dt),'cold rigs must stay hidden');
    const until=performance.now()+30000;
    while(F.list.length!==3||!F.list.every(c=>c.warmed)){
      assert(performance.now()<until,'crew wardrobe failed to load');
      F.prepareNext(()=>true);
      await new Promise(r=>setTimeout(r,12));
    }
    const roster=F.list;
    const point=new T.Vector3();
    const heights=c=>{
      const {B}=rig(c.p.readyRig);
      const y=n=>B[n].getWorldPosition(point).y;
      return ['L','R'].map(s=>y('upperarm.'+s)-y('forearm.'+s));
    };
    const check=label=>{
      for(const c of roster){
        assert(c.p.object.visible,label+' invisible crew');
        assert(heights(c).every(h=>h>.095),label+' arm still in bind pose '+c.shoreSlot);
      }
    };
    // If an incomplete skeleton loads, keep the ship batch visible.
    const pending=roster[1].p.readyRig,saved=pending._swRig;
    pending._swRig=null;
    assert(!F.patrol(poses,0),'incomplete rig must not replace the native crew');
    pending._swRig=saved;
    assert(F.patrol(poses,0),'ready rigs take over');
    check('before first mixer tick');
    const range=roster.map(()=>[Infinity,-Infinity]);
    for(let f=0;f<200;f++){
      for(const [i,p] of poses.entries()){
        p.speed=f>=90&&f<130?0:1.35;
        p.motion.at=f*dt+.31*i;
      }
      F.patrol(poses,dt);tickPirates(dt,camera);check('frame '+f);
      roster.forEach((c,i)=>{
        const B=rig(c.p.readyRig).B;
        const z=B['forearm.L'].getWorldPosition(point).z-B['forearm.R'].getWorldPosition(point).z;
        range[i][0]=Math.min(z,range[i][0]);range[i][1]=Math.max(z,range[i][1]);
      });
      if([0,32,33,34,120,188].includes(f))await draw(scene,camera,f);
    }
    assert(range.every(([a,b])=>a<-.05&&b>.05),'arms must swing in both directions');
    F.enter();
    assert(F.active&&!F.deckPatrolling&&!F.patrol(poses,dt),'shore owns these same slots');
    for(let i=0;i<240;i++){w.z+=.055;w.speed=3.3;F.update(dt,camera);tickPirates(dt,camera);}
    assert(roster.every(c=>c.z>5&&c.p.object.visible),'shore followers resume their trail');
    wet=true;w.swim=true;w.y=2.4;
    F.enter();
    for(let i=0;i<26;i++){F.update(dt,camera);tickPirates(dt,camera);}
    assert(roster.every(c=>c.body.swim),'wet approach exercised');
    F.exit();
    for(const c of roster){
      c.p.object.userData.air=true;
      c.shoreBladePose={anger:1,blade:{visible:true}};
    }
    mirrored.length=0;
    assert(F.patrol(poses,dt),'return to patrol');tickPirates(dt,camera);check('reboard');
    assert(mirrored.length===3,'stale stances released once for each crew member');
    for(const c of roster){
      assert(!c.p.object.userData.air&&!c.p.readyRig._sw.w,'swim and jump overlays released');
      assert(!c.shoreBladePose.blade.visible,'stale duel blade stowed');
      assert(c.p.readyRig.posts.filter(x=>x.key==='deckhandArms').length===1,'single post per rig');
    }
    await draw(scene,camera,210);
    return {low,range};
  }finally{F.dispose();}
}
