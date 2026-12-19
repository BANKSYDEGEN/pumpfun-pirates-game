// [Timothy v294] BANKSY: coliseum entrance off the fish-market plaza, south (+lx) end off the ground edge, musket + sword walled + spectatable.
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
const run=qs=>JSON.parse(execFileSync('node',['--import','./reg.mjs','coli_check.mjs'],{cwd:new URL('../tools/roundabout_blender/node/',import.meta.url),env:{...process.env,QS:qs},encoding:'utf8'}).trim().split('\n').pop());
const ON=run('?coast=1');
const src=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('fish-market approach: plaza level -> arena level, walk deck on profile, no colliders on the centreline or shoulders, no terrain through the paving',()=>{
  const f=ON.fish; assert.equal(f.on,true);
  assert.ok(Math.abs(f.startY-2.73)<0.02,`start ${f.startY}`); assert.ok(Math.abs(f.endY-9.2)<0.02,`end ${f.endY}`);
  assert.ok(f.maxErr<0.03); assert.ok(f.maxStep<0.15); assert.ok(f.poke<=0.03,`poke ${f.poke}`);
  assert.deepEqual(f.hits,[]); assert.deepEqual(f.edgeHits,[]);
  assert.ok(f.length>30 && 6.47/(f.length-10)<0.3,'gentle ramp');
});
test('fish gate opens the plaza-end wall, east of the FISH MARKET, on the shell',()=>{
  const g=ON.fish.gate; assert.ok(g.lz>-80 && g.lz<-68); assert.ok(g.w>=7);
});
test('south (+lx) end pulled in: shell edge at lx 88, battery gate on it, wall still solid',()=>{
  assert.equal(ON.ell.cx+ON.ell.rx,88); assert.ok(Math.abs(ON.battery.lx-88)<0.3,`battery ${ON.battery.lx}`);
  assert.equal(ON.wallSolid,true); assert.deepEqual(ON.batteryHits,[]); assert.equal(ON.exteriorSummary.unexplained,0);
});
test('&coliseum=0 has no fish approach deck or paint',()=>{ const OFF=run('?coast=1&coliseum=0'); assert.equal(OFF.on,false); assert.equal(OFF.fish.length,undefined); });
test('the arena uses one marked floor, not separate musket and sword pads',()=>{
  const s=src('js/island/coliseum.js');
  assert.match(s,/coliseum_ring_inlay/);
  assert.doesNotMatch(s,/const YEL =|const PUR =|plan colors: musket pad/);
  assert.ok(ON.interiorH && ON.interiorH.bumps === 0);
});
// [Timothy v305] BANKSY coli-round: rounded-oval ends + vaulted MAIN_GATE vomitorium
test('rounded oval: tips pulled off Fish Market cliff / castle, p>2, unchanged outer footprint', () => {
  assert.equal(ON.ell.p, 2.7); assert.equal(ON.ell.rx, 27); assert.equal(ON.ell.rz, 64);
  assert.equal(ON.tips.south, -72); assert.equal(ON.tips.north, -200);
  assert.ok(ON.tips.fishClear >= 14, `fish clearance ${ON.tips.fishClear}`);
});
// [v307] BANKSY: south end must not hang off the cliff — outer shell face ground >= FOOT.y - 0.35
test('south / SE outer shell sits on solid ground (no cliff undercut at off=-1.2)', () => {
  const g = ON.shellGround; assert.ok(g && g.n > 30, `sampled ${g&&g.n}`);
  assert.deepEqual(g.bad, [], `undercut bays ${JSON.stringify(g.bad)}`);
  assert.ok(g.min >= ON.footY - 0.35, `min H ${g.min} < ${ON.footY - 0.35}`);
});
// [v307] BANKSY hole fix: zero unblocked wall gaps around 360° except the 4 intentional gates
test('outer shell has zero wall gaps except the four gate openings', () => {
  const g = ON.shellGaps; assert.ok(g && g.n > 100, `probed ${g&&g.n}`);
  assert.deepEqual(g.gaps, [], `shell gaps ${JSON.stringify(g.gaps)}`);
});
test('all four entrances walk clear end-to-end (stuck=0, hits=0)', () => {
  for (const id of ['main', 'fish', 'castle', 'battery']) {
    const w = ON.walks[id]; assert.ok(w, id); assert.deepEqual(w.hits, [], `${id} hits`); assert.equal(w.stuck, 0, `${id} stuck`); assert.ok(w.n > 10, id);
  }
});
test('MAIN_GATE gallery is vaulted / pilastered (vomitorium art present in source)', () => {
  const s = src('js/island/coliseum.js');
  assert.match(s, /vomitorium|triumphal entrance gallery/i);
  assert.match(s, /transverse Roman rib arch|coffered vault/i);
  assert.match(s, /blind arch|pilaster/i);
  assert.match(s, /contourAt|ellF|baySeg/);
});

// [v310] BANKSY: west Castle Hill slope must never bulge up inside the coliseum floor
test("coliseum interior floor is completely flat at FOOT.y (no hillside bulge)", () => {
  assert.ok(ON.interiorH && ON.interiorH.n > 500, "sampled interior");
  assert.equal(ON.interiorH.bumps, 0, "interior bumps " + JSON.stringify(ON.interiorH.sample));
});
