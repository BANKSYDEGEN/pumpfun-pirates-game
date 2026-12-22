import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const js=readFileSync(new URL('../js/islandMap.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../css/style.css',import.meta.url),'utf8');

test('chart opens on the keyboard-operable canvas, restoring its opener without stealing external focus',()=>{
 assert.match(js,/<canvas tabindex="0" role="img" aria-label="Island chart\. Arrow keys or drag to pan/);
 assert.match(js,/if \(!open\) opener = document\.activeElement/);
 assert.match(js,/\(MAPZOOM_ON \? fc : el\.querySelector\('\.im-x'\)\)\.focus\(\{preventScroll:true\}\)/);
 assert.match(js,/const restore = el\.contains\(document\.activeElement\) && opener\?\.isConnected/);
 assert.match(js,/if \(restore\) opener\.focus/);
 assert.match(css,/#isle-map > canvas:focus-visible/);
});
test('arrows pan only the chart surface and keyboard zoom is scoped away from editable/social controls',()=>{
 assert.match(js,/root\.addEventListener\('keydown',[\s\S]*?e\.target\.closest\?\.\('input, textarea, select, \[contenteditable="true"\]'\)/);
 assert.match(js,/const pan = e\.target === canvas && \{\s*ArrowLeft: \[64,0\], ArrowRight: \[-64,0\], ArrowUp: \[0,64\], ArrowDown: \[0,-64\]/);
 assert.match(js,/panByPx\(\.\.\.pan\)/);
 assert.match(js,/e\.target === canvas && e\.key === 'Home'/);
 assert.doesNotMatch(js,/\n\s*addEventListener\('keydown'/);
});
