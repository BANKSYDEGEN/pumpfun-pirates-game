import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {wardrobePalette,wardrobeToneName} from '../js/gearColorPicker.js';
import {getLocalColors, setLocalSkin, outfitColors, clothColors, shipFabric, wardrobeFabric, hatColorHex, normalizeGear, capeHex} from '../js/pirateGear.js';
import {paintColors, PAINT_THEMES} from '../js/shipPaint.js';
test('only implemented fabric and headwear shader slots expose tones',()=>{
 for(const [slot,id] of [['hat','tricorn'],['hat','helmet_hq'],['hat','mask_luchador'],['outfit','tank'],['cape','cape_royal'],['pants','classic_pants'],['boots','boots_sea']])assert.ok(wardrobePalette(slot,id),id);
 for(const [slot,id] of [['hat','crown'],['hat','privateer_bicorne'],['outfit','privateer_pearl'],['outfit','shirtless'],['eyes','eyepatch'],['trim','privateer_belt'],['boots','none']])assert.equal(wardrobePalette(slot,id),null,id);
});
test('default reads the mounted ship livery, not an edited draft; fixed choices do not follow it',()=>{
 setLocalSkin('classic',paintColors(PAINT_THEMES['Harbor Guard']));
 const a=getLocalColors();assert.equal(wardrobeFabric('hat','tricorn',a),'#365676');
 assert.equal(outfitColors('shirt',a).cloth,'#e6dbc6');assert.equal(outfitColors('suit',a).trim,'#aeb8ba');
 const custom=clothColors({outfitColor:4},a);
 assert.equal(outfitColors('suit',custom).cloth,'#2a6df4');
 assert.equal(hatColorHex('tricorn',0,custom),'#365676','clothing override does not alter matching hat');
 assert.equal(hatColorHex('tricorn',2,a),'#e9b949');
 assert.equal(capeHex(6),'#d9a62e');
 setLocalSkin('golden',paintColors(PAINT_THEMES['Harbor Guard']));
 const b=getLocalColors();assert.equal(shipFabric(b),'#ffc94a');assert.equal(b.shipHull,undefined);
 assert.equal(outfitColors('suit',clothColors(normalizeGear({outfitColor:0}),b)).cloth,'#ffc94a');
 assert.equal(wardrobeToneName('hat','tricorn',0),'Match ship');
 setLocalSkin('classic');assert.equal(shipFabric(getLocalColors()),'#6a4026');
});
test('phone color still borrows the existing renderer without lifting the guard for other gear renders',()=>{
 const f=readFileSync(new URL('../js/gearThumbs.js',import.meta.url),'utf8');
 assert.match(f,/PHONE_PNG_ONLY&&\(!opts.palettePreview\|\|!getWardrobeRenderer\(\)\)/);
 assert.match(f,/getWardrobeRenderer\(\).*r.xr.isPresenting/);
 assert.match(f,/finally \{\s*r.setRenderTarget\(saved,face,mip\);r.setViewport[\s\S]+target.dispose\(\)/);
});
