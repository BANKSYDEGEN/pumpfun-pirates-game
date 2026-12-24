import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnCatalog,nextKeyOf,maxKeyOf,mapExclusive} from '../js/adminSpawn.js';
test('regular muskets advance one exact level, swords one rarity, and legendary map weapons stay excluded',()=>{
 for(const {key} of spawnCatalog()){
  const next=nextKeyOf(key),max=maxKeyOf(key);
  if(mapExclusive(key)){assert.equal(next,null);assert.equal(max,null);}
  if(next){assert.ok(spawnCatalog().some(i=>i.key===next));assert.notEqual(key,next);}
 }
 assert.equal(nextKeyOf('wpn:musket:navy:common:5'),'wpn:musket:navy:rare');
 assert.equal(nextKeyOf('wpn:sword:cutlass:rare'),'wpn:sword:cutlass:epic');
 assert.equal(nextKeyOf('wpn:sword:cutlass:epic'),null);
});
test('old-server upgrade uses fresh authenticated own identity and never assigns a roster peer',()=>{
 const s=readFileSync(new URL('../js/adminMenu.js',import.meta.url),'utf8');
 const f=s.slice(s.indexOf('async function upgradeWeapons('),s.indexOf('function paintBirds('));
 assert.match(f,/call\('admin_status'\)/);
 assert.match(f,/status\.owner!==true/);
 assert.match(f,/call\('admin_players'\)/);
 assert.match(f,/ownerPid=roster\.me/);
 assert.match(f,/call\('admin_pocket_get',\{target_pid:ownerPid\}\)/);
 assert.match(f,/call\('admin_pocket_give',\{target_pid:ownerPid,item:k,qty:1\}\)/);
 assert.match(f,/epoch!==upgradeEpoch\|\|!same\(\)/);
 assert.doesNotMatch(f,/myPid\(\)|st\.pocketFor/);
});
test('parrot and Booty controls fail closed absent verified server capability and Booty receipt is persisted before submit',()=>{
 const s=readFileSync(new URL('../js/adminMenu.js',import.meta.url),'utf8');
 assert.match(s,/parrots:verified&&status\.parrotUpgradeV1===true/);
 assert.match(s,/booty:verified&&status\.selfBootyV1===true/);
 const f=s.slice(s.indexOf('async function giveSelfBooty('),s.indexOf('function onInput('));
 assert.match(f,/if\(!setPendingBooty\(pending\)\)/);
 assert.match(f,/call\('admin_self_booty',pending\)/);
 assert.doesNotMatch(f,/game\.gold|noteServerGold|\.serverGold\(/);
 assert.match(s,/mode,expectedXp:p\.xp/);
});
