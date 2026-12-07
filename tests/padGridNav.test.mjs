// [pad-shore] grid-aware d-pad navigation + the PC inventory EQUIPPED-strip overlap fix (static pins; the real-browser shots were taken at 1280x720 .. 3440x1440 and 90-125% zoom)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gridNav } from '../js/dock/shorePad.js';

const cells = []; // 4 columns x 3 rows of 76px cells, 8px gap
for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) cells.push({ x: c * 84, y: 100 + r * 84, w: 76, h: 76 });

test('gridNav steps by visual row and column', () => {
  assert.equal(gridNav(cells, 0, 'right'), 1);
  assert.equal(gridNav(cells, 3, 'right'), -1, 'right edge leaves the grid (to the action bar)');
  assert.equal(gridNav(cells, 5, 'down'), 9);
  assert.equal(gridNav(cells, 5, 'up'), 1);
  assert.equal(gridNav(cells, 1, 'up'), -1, 'top row leaves the grid (to the tabs)');
  assert.equal(gridNav(cells, 8, 'left'), -1, 'row start does not wrap to the previous row');
});

test('gridNav keeps the column when a row is shorter', () => {
  const g = cells.slice(0, 10); // last row has only 2 cells
  assert.equal(gridNav(g, 3, 'down'), 7);
  assert.equal(gridNav(g, 7, 'down'), 9, 'nearest cell by x on the short row');
});

test('inventory EQUIPPED strip is flex flow (no overlap with the first item row)', () => {
  const ui = fs.readFileSync(new URL('../js/inventory/ui.js', import.meta.url), 'utf8');
  assert.match(ui, /\.iv-eqs\{grid-column:1\/-1;display:flex;flex-direction:column/);
  assert.match(ui, /\.iv-eqrow\{display:flex;flex-wrap:nowrap/);
  assert.match(ui, /\.iv-grid\.iv-has-eqs\{grid-template-rows:max-content\}/);
  assert.match(ui, /classList\.toggle\('iv-has-eqs'/);
  assert.doesNotMatch(ui, /\.iv-eqs\{[^}]*position:absolute/);
});

test('gamepad wires grid nav, item menu on Y, and keeps the sw precache complete', () => {
  const gp = fs.readFileSync(new URL('../js/gamepad.js', import.meta.url), 'utf8');
  assert.match(gp, /import \{ gridNav \} from '\.\/dock\/shorePad\.js'/);
  assert.match(gp, /new MouseEvent\('contextmenu'/);
  const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.match(sw, /\.\/js\/dock\/shorePad\.js/);
});
