import test from 'node:test';import assert from 'node:assert/strict';
import {installTownTrimShader} from '../js/island/townkit.js';
const shader=()=>({fragmentShader:'#include <map_fragment>\n#include <color_fragment>\n#include <emissivemap_fragment>'});
test('compact amber trim decoder changes only Low map shader and retains opacity/emissive mask',()=>{
 const lo={},hi={};installTownTrimShader(lo,true);installTownTrimShader(hi,false);
 const a=shader(),b=shader();lo.onBeforeCompile(a);hi.onBeforeCompile(b);
 assert.equal(lo.customProgramCacheKey(),'townkit_l_ambertrim1');assert.equal(hi.customProgramCacheKey(),'townkit_h');
 assert.match(a.fragmentShader,/vMapUv.x > .895 && vMapUv.x < .918 && vMapUv.y > .910 && vMapUv.y < .948/);
 assert.match(a.fragmentShader,/diffuseColor.a < .08 && max/);
 assert.match(a.fragmentShader,/diffuseColor.rgb = vec3\(1., .64448, .14703\)/);
 assert.ok(!b.fragmentShader.includes('amber'));
 assert.equal(b.fragmentShader,'#include <map_fragment>\ndiffuseColor.a = opacity;\n#include <color_fragment>\n#include <emissivemap_fragment>\n      #ifdef USE_MAP\n      { float em = 1.0 - texture2D(map, vMapUv).a; totalEmissiveRadiance += diffuseColor.rgb * em * 1.35; }\n      #endif'); 
 for(const z of [a,b]){assert.match(z.fragmentShader,/diffuseColor.a = opacity/);assert.match(z.fragmentShader,/1.0 - texture2D\(map, vMapUv\).a/);}
});
