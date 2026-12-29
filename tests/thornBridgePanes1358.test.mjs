import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createHash} from 'node:crypto';
import {Kit} from '../js/island/kit.js';
import {buildThornBridge} from '../js/island/thornBridge.js';
const old={true:{pieces:480,triangles:5856,sha:'b6665e263d488e584882f636a0715a3178efa88c1a4d532cde4365a760118b6f'},false:{pieces:732,triangles:8880,sha:'a49b688a9db5734bf2aa12a1eaf16262b9ae384919e0e33e354bf16e48d61a50'}};
const anchors=[[261.32387384452824,22.78,-80.48656839190396],[266.67612615547176,22.78,-79.51343160809604],[253.32387384452824,22.78,-36.48656839190396],[258.67612615547176,22.78,-35.51343160809604]];
for(const low of [true,false])test('Thornwatch bridge four existing panes only; no geometry or editor ID drift, low='+low,()=>{
 const k=new Kit(),F=[];k.detail('thornwatch_bridge',()=>buildThornBridge(k,F,low));
 const hash=createHash('sha256');let triangles=0;
 for(const [key,gs] of k.b){hash.update(key);for(const g of gs){triangles+=g.attributes.position.count/3;for(const n of Object.keys(g.attributes).sort()){hash.update(n);const a=g.attributes[n].array;hash.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));}}}
 assert.equal(k.pieces.length,old[low].pieces);assert.equal(triangles,old[low].triangles);assert.equal(hash.digest('hex'),old[low].sha);
 assert.equal(F.length,4);assert.ok(F.every(f=>f.lamp===true&&f.flameGain===.52));
 for(let i=0;i<4;i++)for(const [axis,j]of [['x',0],['y',1],['z',2]])assert.ok(Math.abs(F[i][axis]-anchors[i][j])<1e-8);
});

test('matching authored panes drive only the bridge timber receiving field on High, with no new sampler',async()=>{
 const {readFile}=await import('node:fs/promises');
 const source=await readFile(new URL('../js/island/look.js',import.meta.url),'utf8');
 const bridge=source.slice(source.indexOf('  // The bridge uses the same four real panes'),source.indexOf('// Dual-layer animated sunlight caustics'));
 assert.match(bridge,/isM == 2/);
 assert.match(bridge,/vOP\.y > 20\.33 && vOP\.y < 21\.38 && vON\.y > 0\.70/);
 assert.match(bridge,/bridgeNight = 1\.0 - smoothstep\(0\.17, 0\.52, hemisphereLights\[0\]\.skyColor\.r\)/);
 assert.doesNotMatch(bridge,/texture(?:2D|Lod)?\(/);
 assert.match(source,/const plaza = !low && plazaLamps \? plazaLampFragment\(plazaLamps\) : null/);
 const parsed=[...bridge.matchAll(/plazaFalloff\(vOP\.xz - vec2\(([-.\d]+), ([-.\d]+)\)\)/g)].map(m=>[+m[1],+m[2]]);
 assert.equal(parsed.length,4);
 for(let i=0;i<4;i++)assert.ok(Math.hypot(parsed[i][0]-anchors[i][0],parsed[i][1]-anchors[i][2])<.001);
 const fall=(x,z,a)=>{const rr=(x-a[0])**2+(z-a[1])**2,t=Math.max(0,1-rr/88);return t*t/(1+.085*rr)};
 const glow=(x,z,y,up,material,sky)=>!(material===2&&x>247&&x<273&&z>-86&&z<-29&&y>20.33&&y<21.38&&up>.7)?0:.41*(1-T.MathUtils.smoothstep(sky,.17,.52))*Math.max(...parsed.map(a=>fall(x,z,a)));
 assert.ok(glow(264,-80,20.5,1,2,.10)>.18);
 assert.ok(glow(256,-36,20.5,1,2,.10)>.18);
 assert.equal(glow(260,-58,21.2,1,2,.10),0);
 assert.equal(glow(264,-80,20.5,1,2,.60),0);
 assert.equal(glow(264,-80,19.0,1,2,.10),0);
 assert.equal(glow(264,-80,20.5,.5,2,.10),0);
 assert.equal(glow(264,-80,20.5,1,3,.10),0);
});
