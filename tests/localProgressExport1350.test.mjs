import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {localProgressCopy} from '../js/localProgressExport.js';
const schema={levels:['hull','sails'],skins:['classic','opal'],gearSlots:{hat:['none','tricorn'],outfit:['shirtless','coat']},build:'v1350'};
const current={v:1,gold:1234,levels:{hull:2,sails:3},skins:{equipped:'opal',owned:['opal']},gear:{hat:'tricorn',outfit:'coat',hatColor:2},gearOwned:['hat:tricorn','outfit:coat'],stats:{kills:8,deaths:1},rev:29,prestige:2,updated:1234567};
const storage=(profile=current)=>{
 const m=new Map([['pfp_pvp_save_v1',JSON.stringify({profiles:{device:profile,'wallet:OTHER':{gold:9000000,token:'must-not-export'}} ,journal:{token:'SECRET-JOURNAL'}})],['pfp_pvp_dk_v1','PRIVATE-DK'],['pfp_acct_v1',JSON.stringify({token:'PRIVATE-ACCOUNT'})],['pfp_pvp_session_v1','PRIVATE-WALLET']]);
 return {m,getItem:k=>m.get(k)??null,setItem:()=>{assert.fail('copy must not write')},removeItem:()=>assert.fail('copy must not delete')};
};
test('only the current local saved profile, no account token, guest or other profile and no writes',()=>{
 const db=storage(),before=[...db.m];const a=localProgressCopy(db,schema,()=> '2026-12-29T08:40:00Z');
 assert.deepEqual(a.profile,current);assert.equal(a.omittedFields,0);
 assert.equal(a.localSnapshotOnly,true);assert.equal(a.notForAutomaticImport,true);
 assert.deepEqual([...db.m],before);
 assert.doesNotMatch(JSON.stringify(a),/PRIVATE|SECRET|OTHER|9000000/);
});
test('unexpected nested fields and credential-like strings never enter the download',()=>{
 const p=JSON.parse(JSON.stringify(current));p.token='SECRET';p.levels.dk=123;p.skins.owned.push('PRIVATE-ACCOUNT');p.skins.token='SECRET';p.gear.hat='SECRET';p.gear.password='SECRET';p.gearOwned.push('acct:password','hat:secret');p.stats.credential=456;
 const a=localProgressCopy(storage(p),schema);
 assert.equal(a.omittedFields,9);assert.doesNotMatch(JSON.stringify(a),/SECRET|PRIVATE|password|credential|acct:/);
 assert.equal(a.profile.gold,1234);assert.ok(!('hat' in a.profile.gear));
});
test('missing corrupt local profile and incomplete logout fail closed without writes',()=>{
 for(const v of [null,'{',JSON.stringify({profiles:{device:{gold:'wrong',levels:{}}}})]){
  const db=storage();if(v===null)db.m.delete('pfp_pvp_save_v1');else db.m.set('pfp_pvp_save_v1',v);
  assert.throws(()=>localProgressCopy(db,schema),/local/i);
 }
 const db=storage();db.m.set('pfp_legacy_logout_v1','pending');assert.throws(()=>localProgressCopy(db,schema),/Account switch pending/);
});
test('account/guest scope or save changes mid-read refuse the download',()=>{
 for(const field of ['pfp_pvp_save_v1','pfp_acct_v1','pfp_pvp_dk_v1','pfp_pvp_session_v1','pfp_legacy_logout_v1']){
  const db=storage();let n=0;const read=db.getItem;db.getItem=k=>{n++;if(n===6)db.m.set(field,'CHANGED');return read(k);};
  assert.throws(()=>localProgressCopy(db,schema),/changed/);
 }
});
test('UI offers a private, user-triggered download; no import or server action',()=>{
 const ui=readFileSync(new URL('../js/accountUi.js',import.meta.url),'utf8');
 const save=readFileSync(new URL('../js/pvpSave.js',import.meta.url),'utf8');
 const body=save.split('export function exportLocalProgress(){')[1].split('window.PFP_ACCT')[0];
 assert.match(ui,/DOWNLOAD LOCAL COPY/);assert.match(ui,/not a server inventory backup or an automatic restore/);
 assert.match(body,/a.click\(\)/);assert.match(body,/URL.revokeObjectURL/);assert.doesNotMatch(body,/\bapi\(|setItem\(|removeItem\(|fetch\(/);
});
