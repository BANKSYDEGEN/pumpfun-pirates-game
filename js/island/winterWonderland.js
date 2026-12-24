// Entirely lazy snow-event art. The world supplies the camera in Foot space.
// No game roles, colliders, event listeners, independent timers or light pool.
import { createTrimmings, winterMaterials } from './winterCraft.js';
import { winterHill } from './winterHill.js';
import { winterDistricts } from './winterDistricts.js';
import { winterSailors } from './winterSailors.js';
import {coastalSites} from './holidayCoasts.js';
import {createSantaFlight} from './holidaySanta.js';
import { holidayRoutes } from './holidayRoutes.js';

export function winterSites(options) {
  return [...winterHill(options),winterSailors(options),...winterDistricts(options),...holidayRoutes(options)];
}

// Record the builder's individual strands so even a long shopping street can
// yield between spans. Upload a single pair of finished buffers per district.
function begin(site,low,makeBatch) {
  const batch=(site.makeBatch||makeBatch)(low), tasks=[], recorder={};
  for(const key of Object.keys(batch))recorder[key]=(...args)=>tasks.push([key,args]);
  site.build(recorder);
  return {batch,tasks,cursor:0};
}
function removeSite(site) {
  site.job=null;
  if(!site.group)return;
  site.group.removeFromParent();
  for(const mesh of site.group.children)mesh.geometry.dispose();
  site.group=null;
}

export function createWinterWonderland(options) {
  const streets=streamDistricts(options,[...winterSites(options),...coastalSites(options,'christmas')],createTrimmings);
  const flight=createSantaFlight(options.parent,options.low);
  let disposed=false;
  return {
    update(camera,t,allowArt){
      if(disposed)return;
      // The shared holiday display API also accepts a numeric event clock here.
      streets.update(camera,t,typeof allowArt==='function'?allowArt:null);
      if(options.now)flight.update(camera,options.now());
    },
    dispose(){disposed=true;streets.dispose();flight.dispose();}
  };
}

// Every season gets the same distance, CPU, memory and tavern-fog limits.
export function streamDistricts({parent,low},sites,makeBatch) {
  const clock={value:0},materials=winterMaterials(clock,low);
  const reach=low?155:248, trimReach=low?74:112;
  // Tavern winter strings belong to the building silhouette, not to the distant
  // harbor navigation lights. Share the trim; only its glass needs a second variant.
  const tavernReach=low?66:114;
  let tavernMaterials=null, disposed=false;
  function materialsFor(site){
    if(!site.tavernLights)return materials;
    if(!tavernMaterials){
      const glass=materials.glass.clone();
      glass.fog=true;
      glass.uniforms.uClock=clock;
      glass.uniforms.uReach.value=tavernReach;
      tavernMaterials={trim:materials.trim,glass};
    }
    return tavernMaterials;
  }
  function update(camera,time,allowArt){
    if(disposed)return;
    clock.value=time;
    let next=null, priority=Infinity;
    for(const site of sites){
      const d=Math.hypot(camera.x-site.x,camera.z-site.z);
      const edge=d-site.r;
      // Keep the captain's lantern with his hand at the detail boundary.
      const range=site.tavernLights?tavernReach:site.detailOnly?trimReach:reach;
      if(edge>range+36){
        if(site.group||site.job)removeSite(site);
        continue;
      }
      if(site.group){
        site.group.visible=edge<range+(site.detailOnly&&site.group.visible?8:0)&&(allowArt?.(site.group,materialsFor(site))??true);
        const trim=site.group.children[0];
        if(trim?.material===materials.trim)trim.visible=edge<trimReach+(trim.visible?8:0);
        continue;
      }
      // Finish the nearest unfinished batch first. A teleport or respawn
      // immediately prioritises the destination over a distant old street.
      const cost=d-.35*site.r-(site.job?18:0);
      if(edge<range && cost<priority){next=site;priority=cost;}
    }
    if(!next)return;
    const until=performance.now()+(low?2:3);
    const job=next.job ||= begin(next,low,makeBatch);
    while(job.cursor<job.tasks.length){
      const [key,args]=job.tasks[job.cursor++];
      job.batch[key](...args);
      if(performance.now()>=until)return;
    }
    const group=job.batch.finish(next.id,materialsFor(next));
    next.job=null;
    next.group=group;
    if(group.children[0]?.material===materials.trim)
      group.children[0].visible=Math.hypot(camera.x-next.x,camera.z-next.z)-next.r<trimReach;
    parent.add(group);
    group.visible=allowArt?.(group,materialsFor(next))??true;
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    for(const site of sites)removeSite(site);
    materials.trim.dispose();
    materials.glass.dispose();
    tavernMaterials?.glass.dispose();
  }
  return {update,dispose};
}
