import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {createHash} from 'node:crypto';
const file=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('cached startup includes dock follower footing and checks its digest before activation',()=>{
 const sw=file('sw.js');
 assert.match(file('js/onfoot/followers.js'),/from ['"]\.\/dockFollowerFooting\.js['"]/);
 const source=file('js/onfoot/dockFollowerFooting.js');
 const shell=sw.slice(0,sw.indexOf('// BEGIN GENERATED RELEASE INTEGRITY'));
 assert.match(shell,/"\.\/js\/onfoot\/dockFollowerFooting\.js"/);
 assert.ok(sw.includes('"./js/onfoot/dockFollowerFooting.js": "'+createHash('sha256').update(source).digest('hex')+'"'));
});
