import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {buildReleaseIntegrity} from '../tools/perf/update_release_integrity.mjs';
const root=new URL('../',import.meta.url),read=name=>readFileSync(new URL(name,root)),source=read('sw.js').toString();
const existing=JSON.parse(source.match(/const RELEASE_INTEGRITY = (\{[\s\S]*?\});\n\/\/ END GENERATED RELEASE INTEGRITY/)[1]);
test('default full-checkout generator preserves every prior critical pin, including shipped art and raid modules',()=>{
 assert.ok(Object.keys(existing.files).length>=347);
 const actual=buildReleaseIntegrity(source,read);assert.deepEqual(actual.manifest,existing);assert.deepEqual(actual.stale,[]);assert.equal(actual.source,source);
 for(const path of ['./js/dock/raidHud.js','./js/dock/raidRewards.js','./assets/ships/pvp/diamond.js','./js/tavern/timbers.js'])assert.ok(actual.manifest.files[path]);
});
test('one changed critical file refreshes just that hash and cannot drop older pins',()=>{
 const name='js/dock/raidHud.js',changed=Buffer.concat([read(name),Buffer.from('\n// synthetic changed source')]);
 const result=buildReleaseIntegrity(source,p=>p===name?changed:read(p));assert.deepEqual(result.stale,['./'+name]);
 assert.equal(result.manifest.files['./'+name],createHash('sha256').update(changed).digest('hex'));
 assert.deepEqual(Object.keys(result.manifest.files),Object.keys(existing.files));
 for(const [p,h] of Object.entries(existing.files))if(p!=='./'+name)assert.equal(result.manifest.files[p],h);
});
test('an explicitly selected cached script adds its real hash without removing prior pins',()=>{
 const name='js/languageUi.js',result=buildReleaseIntegrity(source,read,[name]);
 assert.equal(result.manifest.files['./'+name],createHash('sha256').update(read(name)).digest('hex'));
 for(const [p,h] of Object.entries(existing.files))assert.equal(result.manifest.files[p],h);
 assert.equal(Object.keys(result.manifest.files).length,Object.keys(existing.files).length+(existing.files['./'+name]?0:1));
});
test('reject mismatched build, missing old shell pin, invalid extra and omitted previous manifest',()=>{
 assert.throws(()=>buildReleaseIntegrity(source,p=>p==='index.html'?Buffer.from('<meta name="pfp-build" content="v9999">'):read(p)),/Index does not match/);
 assert.throws(()=>buildReleaseIntegrity(source,p=>p==='js/buildVersion.js'?Buffer.from("export const BUILD_VERSION = 'v9999';"):read(p)),/Build module does not match/);
 const start=source.indexOf('const SHELL = ['),end=source.indexOf('];',start);const shell=source.slice(start,end).replace(/['"]\.\/js\/dock\/raidHud\.js['"]/g,'"./js/dock/removed-example.js" /* retired "./js/dock/raidHud.js" */');assert.notEqual(shell,source.slice(start,end));
 assert.throws(()=>buildReleaseIntegrity(source.slice(0,start)+shell+source.slice(end),read),/not in worker shell: js\/dock\/raidHud\.js/);
 assert.throws(()=>buildReleaseIntegrity(source,read,['../private.txt']),/Invalid release-critical source/);
 assert.throws(()=>buildReleaseIntegrity(source.replace(/\/\/ BEGIN GENERATED RELEASE INTEGRITY[\s\S]*?\/\/ END GENERATED RELEASE INTEGRITY/,''),read),/Missing generated release block/);
});
test('--check verifies the actual checkout without changing worker bytes',()=>{
 const before=read('sw.js');const out=execFileSync(process.execPath,['tools/perf/update_release_integrity.mjs','--check'],{cwd:fileURLToPath(root),encoding:'utf8'});
 assert.match(out,/Verified v\d+ \d+ critical source hashes/);assert.deepEqual(read('sw.js'),before);
});
