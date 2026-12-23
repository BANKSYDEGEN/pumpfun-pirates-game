import test from 'node:test';
import assert from 'node:assert/strict';
import * as PV from '../js/island/plazaTown.js';
import {ladderCatalog, berthRecoveryLadders, mapLadders} from '../js/dock/ladders.js';
import { harborParts } from '../js/island/plazaTown.js';
import { eastPort } from '../js/dock/eastPort.js';
import { berthSignPost } from '../js/dock/berthSigns.js';
import { berthPaintStand, paintStandBlocked, paintStandReach } from '../js/dock/paintStand.js';

const local=(x,z)=>[x,z], h=harborParts(local,a=>a), e=eastPort(local);
const onRect=(d,p,pad=0)=>{
  const c=Math.cos(d.yaw),s=Math.sin(d.yaw),x=p.x-d.x,z=p.z-d.z;
  return Math.abs(x*c-z*s)<d.hw-pad&&Math.abs(x*s+z*c)<d.hl-pad;
};
for(const b of [...h.berths,...e.berths]){
  test(b.id+' paint stand has a dry open approach, off the existing boarding/ladder route',()=>{
    const s=berthPaintStand(b), post=berthSignPost(b);
    const front=(d,side=0)=>({x:s.x+d*s.nx+side*s.nz,z:s.z+d*s.nz-side*s.nx,y:s.y});
    const deck=[...h.decks,...e.decks].find(d=>(d.id.startsWith('jetty_')||d.id.startsWith('east_pier'))&&
      [front(-.36,.75),front(-.36,-.75),front(.46,.75),front(.46,-.75),front(2.8)].every(p=>onRect(d,p,.35)));
    assert.ok(deck);
    assert.ok(Math.abs(s.y-deck.y)<1e-6);
    assert.ok(Math.hypot(post.x-s.x,post.z-s.z)<.01);
    assert.ok(Math.hypot(b.ashore.x-s.x,b.ashore.z-s.z)>13);
    assert.ok(Math.hypot(b.ashore.x-s.x,b.ashore.z-s.z)>2.45);
    const blocked=(p,y=s.y)=>paintStandBlocked(s,p.x,p.z,y);
    assert.ok(blocked(front(0)));
    assert.ok(!blocked(front(1)));
    assert.ok(!blocked(front(0),s.y-3));
    const own=(p,berth=b,mode='docked')=>paintStandReach(s,p,berth,mode);
    assert.ok(own(front(1)));
    assert.ok(!own(front(-1)));
    assert.ok(!own(front(1,2)));
    assert.ok(!own(front(2.8)));
    assert.ok(!own({...front(1),y:s.y-3}));
    assert.ok(!own({...front(1),swim:true}));
    assert.ok(!own({...front(1),ride:{}}));
    assert.ok(!own(front(1),{id:'OTHER'}));
    assert.ok(!own(front(1),b,'sea'));
    assert.ok(!own(front(1),b,'sail'));
  });
}

test('all authored jetty ladder mouths and walk to the centreline clear the relocated stations',()=>{
 const all=[...h.berths,...e.berths],stands=all.map(berthPaintStand);
 const L=mapLadders([...ladderCatalog({PV}),...e.ladders,...berthRecoveryLadders(all)],{town:local,foot:local});
 let paths=0,closest=Infinity;
 for(const l of L.filter(l=>['jetty_end','jetty_side','berth_recovery'].includes(l.kind))){
  const nearest=all.find(b=>b.id===l.berth)||all.reduce((a,b)=>Math.hypot(a.ashore.x-l.landX,a.ashore.z-l.landZ)<Math.hypot(b.ashore.x-l.landX,b.ashore.z-l.landZ)?a:b);
  const s=berthPaintStand(nearest), off=(l.landX-s.x)*s.nx+(l.landZ-s.z)*s.nz;
  const center=nearest.remote?5.6:4.6;
  const delta=center-off;
  for(let i=0;i<=30;i++){
   const x=l.landX+s.nx*delta*i/30,z=l.landZ+s.nz*delta*i/30;
   for(const p of stands){
    assert.ok(!paintStandBlocked(p,x,z,l.yTop),JSON.stringify({ladder:l.id,stand:p.id,x,z}));
    closest=Math.min(closest,Math.hypot(x-p.x,z-p.z));
   }
  }
  paths++;
 }
 assert.equal(paths,40);console.log('Minimum ladder-to-station centre clearance',closest);
});
