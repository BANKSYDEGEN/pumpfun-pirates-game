import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../js/'+f,import.meta.url),'utf8');
test('local/remote followers mirror visuals only, suppress on safe terrain, and keep the existing combat visuals exclusive',()=>{
 const dock=read('dock/index.js'), battle=read('onfoot/battle.js'), net=read('onfoot/net.js'), follow=read('onfoot/followers.js');
 assert.match(dock,/crewSafe:insideSafeZoneH, mirror:/);
 assert.match(net,/if\('ba' in m\)p.crewStance=/);
 assert.match(follow,/c\.body\.swim\|\|c\.p\.object\.userData\.canoeSeat\|\|crewSafe/);
 const functionText=battle.slice(battle.indexOf('const followerRigs='),battle.indexOf('  function muzzleWorld'));
 assert.match(functionText,/new WeakMap/);
 assert.match(functionText,/r.st.zone=external\?0:zone/);
 assert.match(functionText,/if\(external\)carryArmed/);
 assert.doesNotMatch(functionText,/peerR\.set|attack\(|takeHit|setStance\(/);
});
