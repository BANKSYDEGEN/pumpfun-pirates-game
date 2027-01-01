import assert from 'node:assert/strict';
import test from 'node:test';
import {MILESTONE_SKINS} from '../js/milestoneSkins.js';
import {milestoneProfileHtml,mountMilestoneGoals} from '../js/shopGoals.js';
const projection=(xp,owned=[])=>({ok:true,enabled:true,milestoneSkins:{version:1,xp,rows:MILESTONE_SKINS.map(s=>({skin:s.id,price:s.price,xp:s.xp,level:s.level,owned:owned.includes(s.id)}))}});
test('profile shows all seven exact live milestones, next XP thresholds, and price without any purchase control',()=>{
 let html=milestoneProfileHtml(projection(23475));
 for(const s of MILESTONE_SKINS) {assert.ok(html.includes(s.name.replaceAll("'",'&#39;')));assert.ok(html.includes('LEVEL '+s.level+' · '));assert.ok(html.includes(s.price.toLocaleString('en-US')+' Booty'));}
 assert.equal((html.match(/Unlocked ·/g)||[]).length,1);
 assert.equal((html.match(/pg-item/g)||[]).length,7);
 assert.doesNotMatch(html,/<button|<a |onclick/i);
});
test('existing owner below a new level keeps an owned, not locked, row; disabled or invalid quote shows no false progress',()=>{
 const html=milestoneProfileHtml(projection(0,['golden']));
 assert.match(html,/GOLDEN GALLEON<\/span><b class="pg-own">OWNED<\/b>/);
 assert.doesNotMatch(html,/LEVEL 25 ·/);
 assert.match(html,/Equip at your berth/);
 for(const r of [null,{...projection(0),enabled:false}, {...projection(0),ok:false}])assert.match(milestoneProfileHtml(r),/unavailable/);
 const altered=projection(0);altered.milestoneSkins.rows[0].price=1;
 assert.match(milestoneProfileHtml(altered),/unavailable/);
});
test('disclosure reads only on open, rejects stale close and account switch, and reads fresh on reopen',async()=>{
 const bus=new EventTarget();
 const save=[globalThis.addEventListener,globalThis.removeEventListener];
 globalThis.addEventListener=bus.addEventListener.bind(bus);
 globalThis.removeEventListener=bus.removeEventListener.bind(bus);
 const details=new EventTarget();details.open=false;const body={textContent:'',innerHTML:''};
 let identity='a';const requests=[];
 const off=mountMilestoneGoals(details,body,{load:()=>new Promise(r=>requests.push(r)),capture:()=>{const cur=identity;return ()=>cur===identity;}});
 try {
  assert.equal(requests.length,0);
  details.open=true;details.dispatchEvent(new Event('toggle'));assert.equal(requests.length,1);
  identity='b';bus.dispatchEvent(new Event('pfp-xp-identity'));assert.equal(requests.length,2);
  requests[0](projection(865300));await Promise.resolve();assert.doesNotMatch(body.innerHTML,/Unlocked/);
  requests[1](projection(0));await Promise.resolve();assert.match(body.innerHTML,/LEVEL 100/);assert.doesNotMatch(body.innerHTML,/Unlocked/);
  details.open=false;details.dispatchEvent(new Event('toggle'));
  details.open=true;details.dispatchEvent(new Event('toggle'));assert.equal(requests.length,3);
  off();requests[2](projection(865300));await Promise.resolve();assert.doesNotMatch(body.innerHTML,/Unlocked/);
 } finally {off();[globalThis.addEventListener,globalThis.removeEventListener]=save;}
});
