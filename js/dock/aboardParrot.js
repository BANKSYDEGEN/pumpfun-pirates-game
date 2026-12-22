// Local cage bird only. The cage is part of the real walkable hull.
import * as T from 'three';
import {colorParrot,createFlightParrot,isFlyingParrot,perchParrot} from '../parrotFlight.js';
import {CAPTAIN_PARROT_PERCH as ROOST} from '../shipAccess.js';
const BIRD_SCALE=.28, TOE_DROP=.188;

export function createAboardParrot({load=createFlightParrot,pose=perchParrot,paint=colorParrot}={}){
  let ship=null, walker=null, frame=null, bird=null, color='', ticket=0, loading=false, retryAt=0;
  const point=new T.Vector3();
  const mark=(o,v)=>{if(o?.userData)o.userData.parrotStowed=v;};
  function clear(){
    mark(ship,false);mark(walker,false);++ticket;
    bird?.userData.dispose?.();ship=walker=frame=bird=null;color='';loading=false;retryAt=0;
  }
  function step({ship:next,walker:actor,slot,aboard,t,camera}){
    const meta=next?.userData,p=meta?.captainRoute?.plan;
    const target=p&&(meta.body?.getObjectByName('pvpLift')||meta.body);
    if(!aboard||!target||!isFlyingParrot(slot)){
      if(ship)clear();
      return;
    }
    if(next!==ship||target!==frame){
      clear();ship=next;frame=target;mark(ship,true);
    }
    if(walker!==actor){mark(walker,false);walker=actor;mark(walker,true);}
    if(slot!==color){
      color=slot;
      if(bird)paint(bird,color);
    }
    // Match the built-in cage in fitOut. The rig is never attached to the
    // captain's actor or to someone else's vessel.
    if(!bird&&!loading&&(!retryAt||t>=retryAt)){
      const id=++ticket;loading=true;
      Promise.resolve(load(color)).then(model=>{
        if(id!==ticket){model.userData.dispose?.();return;}
        loading=false;bird=model;bird.name='captain-caged-parrot';
        bird.scale.setScalar(BIRD_SCALE);
        // Let the claws curl into the top by 2 mm, not through the whole bar.
        const feet=ROOST.y+ROOST.thickness/2-.002;
        bird.position.set(p.closetX+ROOST.x,p.floor+feet+BIRD_SCALE*TOE_DROP,p.closetZ+ROOST.z);
        paint(bird,color);pose(bird,0,1.73);frame.add(bird);
      }).catch(()=>{if(id===ticket){loading=false;retryAt=t+8;}});
    }
    if(bird&&(!camera||bird.getWorldPosition(point).distanceToSquared(camera.position)<144)){
      pose(bird,t,1.73);
      // Cage is narrower than the legacy bird room's open roost.
      bird.position.z=p.closetZ+ROOST.z+(bird.userData.perchShuffle||0)*.35;
    }
  }
  return {step,clear};
}
