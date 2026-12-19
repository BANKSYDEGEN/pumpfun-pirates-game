import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { goldenFinishMode } from '../assets/ships/pvp/golden.js';

test('gilded timber, trim and cloth only gain finishes on full Ultra assets', () => {
  assert.equal(goldenFinishMode('high',true,false,'toon_ship_timber',false),'satin');
  assert.equal(goldenFinishMode('high',true,false,'toon_ship_hull',false),'satin');
  assert.equal(goldenFinishMode('high',true,false,'toon',false),'trim');
  assert.equal(goldenFinishMode('high',true,false,'sail',true),'cloth');
  assert.equal(goldenFinishMode('high',false,false,'toon_ship_timber',false),'legacy');
  assert.equal(goldenFinishMode('low',true,false,'toon_ship_timber',false),'legacy');
  assert.equal(goldenFinishMode('high',true,true,'toon_ship_timber',false),'legacy');
});

test('satin planks keep the mapped grain and do not inherit glitter or hot spots', () => {
  const src=readFileSync(new URL('../assets/ships/pvp/golden.js',import.meta.url),'utf8');
  const satin=src.match(/const SATIN_FRAG = `([^]+?)`;/)[1];
  const color=src.match(/const GOLD_SATIN_COLOR = `([^]+?)`;/)[1];
  assert.match(satin,/softSpec/); assert.doesNotMatch(satin,/star|uKT|vKW|sweep|texture2D/);
  assert.match(color,/diffuseColor\.rgb \* vec3/);
  assert.match(src,/crewMesh\)\)/);
  assert.match(src,/o\.isPointLight\) o\.intensity \*= 0\.4/);
  assert.match(src,/o\.userData\.waterMask/);
});

test('full kit reserves the gild shader for its original ornament map and leaves lower tiers alone', () => {
  const src=readFileSync(new URL('../assets/ships/pvp/golden.js',import.meta.url),'utf8');
  const art=src.slice(src.indexOf('function dressFlagship'),src.indexOf('let _lac ='));
  assert.match(src,/flagship = art && !low && !KIT\.lo/);
  assert.match(src,/if \(flagship && !crew\) n = dressFlagship/);
  assert.match(art,/m\.map === K\.gold\.map[^]*?finish:'trim'/);
  assert.match(art,/n\.onBeforeCompile = m\.onBeforeCompile; n\.customProgramCacheKey = m\.customProgramCacheKey/);
  assert.match(art,/n\.emissive\.set\(0x000000\)/);
  assert.match(art,/isMeshBasicMaterial[^]*?\.98\/Math\.max/);
  assert.doesNotMatch(art,/new THREE\.(Mesh|Texture|PointLight)|\.position|\.geometry|\.anchors/);
});
