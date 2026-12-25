import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {setOwnerFootSkin,ownerFootSkin,currentFootSkin,footSkinAccess} from '../js/onfoot/skinChoice.js';
import {cleanPersonalAdmin,readPersonalAdmin,writePersonalAdmin} from '../js/adminState.js';
test('owner skin preview requires current proof and never adds a player entitlement',()=>{
 setOwnerFootSkin(null);assert.equal(currentFootSkin(),'pirate');assert.equal(setOwnerFootSkin('pilly',()=>false),false);assert.equal(setOwnerFootSkin('bad',()=>true),false);
 let owner=true;assert.equal(setOwnerFootSkin('pilly',()=>owner),true);assert.equal(ownerFootSkin(),'pilly');assert.equal(currentFootSkin(),'pilly');assert.equal(footSkinAccess({ok:true,enabled:true,prestige:0}).pilly,false);
 assert.equal(setOwnerFootSkin('skeleton',()=>owner),true);assert.equal(currentFootSkin(),'skeleton');assert.equal(footSkinAccess({ok:true,enabled:true}).skeleton,false);
 owner=false;assert.equal(ownerFootSkin(),null);assert.equal(currentFootSkin(),'pirate');setOwnerFootSkin('profile');assert.equal(ownerFootSkin(),null);
});
test('skin intent persists only for the verified scope, profile override clears and invalid strings fail closed',()=>{
 const map=new Map();globalThis.localStorage={getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)};
 writePersonalAdmin('a',{skin:'pilly'});assert.equal(readPersonalAdmin('a').skin,'pilly');assert.equal(readPersonalAdmin('b').skin,undefined);
 assert.equal(cleanPersonalAdmin({skin:'hacked'}).skin,undefined);writePersonalAdmin('a',{skin:'profile'});assert.equal(readPersonalAdmin('a').skin,undefined);delete globalThis.localStorage;
});
test('my captain real owner check and identity invalidation, no economy mutation',()=>{
 const s=readFileSync(new URL('../js/adminMenu.js',import.meta.url),'utf8'),part=s.slice(s.indexOf('async function selectOwnerSkin'),s.indexOf('function paintLocalAura'));
 assert.match(part,/invApi\('admin_status'\)/);assert.match(part,/!verifiedPersonalStatus\(reply\)/);assert.match(s,/verifiedPersonalStatus=r=>r\?\.ok===true&&r.owner===true&&r.mock!==true/);assert.match(part,/same\(\)/);assert.match(part,/setOwnerFootSkin\(id,personalAllowed\)/);assert.doesNotMatch(part,/admin_pocket|shop_buy|inv_give/);
 assert.match(s,/skinReq\+\+;setOwnerFootSkin\(null\)/);assert.match(s,/setOwnerFootSkin\(personalPrefs.skin\|\|'profile',personalAllowed\)/);
});
