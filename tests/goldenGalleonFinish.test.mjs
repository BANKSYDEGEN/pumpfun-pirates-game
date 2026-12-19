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
