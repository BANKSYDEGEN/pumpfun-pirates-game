// Sunken Ruins and Mossbeard's Outpost. Quest, chest, trap and shard
// identities stay stable across scene streaming and character LOD changes.
import * as THREE from 'three';
import { Kit, M, box, cyl, hash, W, C, openChest, store, today, instanced } from './common.js';
import { JUNGLE_RUN, JUNGLE_CHEST_ID, JUNGLE_LOCK_NOTE, jungleRun, touchesBrittleSlab } from './jungleRun.js';
import { createOutpost, registerOutpost } from './mossbeardOutpost.js';
import { createRuins, registerRuins } from './sunkenRuins.js';
import { createMossbeard } from './mossbeard.js';
import { JUNGLE_TRAILHEAD as TH } from '../digSpots.js';
import { GALLOWS_SPUR } from '../gallowsLookout.js';
const GATES = [[69,-357.2,85,-346],[158,-306.4,140,-318]];
const TEMPLE = { x0: 25, x1: 65, z0: -472, z1: -436, y: 30 };              // pad (cut into the hill on the north side, ramped on the south)
const RUN = { x: 45, z0: -441, z1: -463, hw: 2.1 };                          // the trap corridor (north = -z)
const DARTS = { z: -446 }, LOG = { z: -452 }, TILES = [-457, -460];          // trap rows
const ALTAR = { x: 45, z: -467 };
const PATH = [[TH.x, TH.z], [TH.x + TH.heading.dx * 6, TH.z + TH.heading.dz * 6], [16, -404], [17, -414], [24, -423], [33, -429], [41, -433], [45, -437]];
const MB = { x: TH.x + 2.5, z: TH.z + 5.5 };                              // Captain at the north edge of the sail canopy
// [story-missions] BANKSY t399u/t400u (Nov 29): the 7 FIXED shards are OFF; the map shards now rotate daily (50 spawn points, 5 a day:
// js/island/shardSpawns.js + js/dock/idolShards.js). Coords + code kept: SHARDS_ON = true restores them (no mesh, no E prompt, no pfp-find while off).
export const SHARDS_ON = false;
const SHARDS = [[24, -423.5], [58, -440], [30, -466], [52, -466.5], [95, -335], [140, -312], [62, -481]];
const PAGES = [[17, -413], [70, -455], [120, -342], [44, -482]];
const HIDDEN = [{ id: 'j_moss', x: 61.5, z: -469, label: 'BEHIND THE MOSS CURTAIN' }, { id: 'j_idol', x: 18, z: -436, label: 'UNDER THE TOPPLED IDOL' }, { id: 'j_ledge', x: 45, z: -479, label: 'THE HIGH LEDGE' }];
const IDOL_HEAD = { x: 16, z: -440 };
// Isolated gateposts mark the historic valley road.
const RETIRED_IDOLS = [[72.6,-362.2],[65.4,-352.2]]; // Retired blocky heads beside the west gate pillars.
const trap = { start: [RUN.x, RUN.z0 + 1.2], last: -1, fake: [] };
// [ruins] shards respawn every day (the server allows one per spot per day); today's pickups live in s.shardDay / s.shardsToday
const shardsToday = (s) => (s.shardDay === today() ? s.shardsToday || [] : []);
const dayHash = () => { const d = today(); let h = 0; for (const c of d) h = (h * 31 + c.charCodeAt(0)) | 0; return h; };

// Daily chest state is presentation only. Do not burn a local chest on click:
// only a current captain's server response may mark it recovered.
const RUIN_LOOT = new Set(['val:silver_ring','val:gold_bar','val:pearl_necklace','val:ruby']);
export function createRuinClaims(day=today) {
  const states=new Map();
  function state(id) {
    const r=states.get(id);
    if(r&&(r.day!==day()||(r.same&&!r.same())))states.delete(id);
    return states.get(id)||null;
  }
  function request(id) {
    if(state(id))return null;
    const token={day:day(),status:'pending',same:null};states.set(id,token);
    return {
      start(same){token.same=same;},
      finish(r){
        if(state(id)!==token)return null;
        if(typeof token.same!=='function'||!token.same()){states.delete(id);return null;}
        if(r?.ok===true&&RUIN_LOOT.has(r.item)){token.status='collected';return token.status;}
        if(r?.ok===false&&r.why==='found today'){token.status='recovered';return token.status;}
        states.delete(id);return null;
      },
      cancelIfUnbound(){if(!token.same&&states.get(id)===token)states.delete(id);}
    };
  }
  return {request,status:id=>state(id)?.status||null};
}
const ruinClaims=createRuinClaims();

export default {
  id: 'jungle_ruins', name: 'Jungle Trail & Ruins', rect: [-6, 161, -490, -300], loadRadius: [135,235],
  terrain: { pads: [[TEMPLE.x0, TEMPLE.x1, TEMPLE.z0, TEMPLE.z1, TEMPLE.y, 7]], paths: [{ id: 'jungle_trail', pts: PATH, pave: true }, { id: 'gallows_signal_path', pts: GALLOWS_SPUR, grade: false }] },
  register(h) {
    registerOutpost(h);
    registerRuins(h);
    h.poi('jungle_trailhead', 'Jungle trailhead', TH.x, TH.z, { clear: 9 });
    h.poi('jungle_temple', 'Sunken Ruins', (TEMPLE.x0 + TEMPLE.x1) / 2, (TEMPLE.z0 + TEMPLE.z1) / 2, { clear: 30 });
    h.poi('jungle_ledge', 'High ledge', HIDDEN[2].x, HIDDEN[2].z, { clear: 8 });
    // temple walls (colliders): back wall (north, cut face), side walls, corridor walls with the dart holes, the arch pillars
    h.addBox(45, TEMPLE.z0 + 0.8, 40, 1.6, 0); for (const x of [TEMPLE.x0 + 0.8, TEMPLE.x1 - 0.8]) h.addBox(x, (TEMPLE.z0 + TEMPLE.z1) / 2, 1.6, TEMPLE.z1 - TEMPLE.z0, 0);
    for (const s of [-1, 1]) h.addBox(RUN.x + s * (RUN.hw + 0.6), (RUN.z0 + RUN.z1) / 2, 1.2, Math.abs(RUN.z1 - RUN.z0), 0);
    for (const s of [-1, 1]) h.addCirc(45 + s * 3.6, TEMPLE.z1 - 1, 0.9);
    for (const [x,z] of RETIRED_IDOLS) h.retireRockCirc?.(x,z); // Ignore old saved collider moves for the removed heads.
    for (const [ax, az, bx, bz] of GATES) { const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L; for (const sd of [-1, 1]) h.addCirc(ax + ux + uz * 3.6 * sd, az + uz - ux * 3.6 * sd, 0.75); }
    h.poi('gallows_steps_w', 'Gallows Valley west gate', GATES[0][0], GATES[0][1], { clear: 6 }); h.poi('gallows_steps_e', 'Gallows Valley east gate', GATES[1][0], GATES[1][1], { clear: 6 });
    h.addBox(ALTAR.x, ALTAR.z - 1.6, 4, 1.4, 0); h.addCirc(IDOL_HEAD.x, IDOL_HEAD.z, 2.2); h.addCirc(MB.x, MB.z, 0.46);
    h.INTERACT.push({ id: 'jungle_mossbeard', area: 'jungle_ruins', x: MB.x + 0.8, z: MB.z - 1.2, r: 2.6, label: 'E · CAPTAIN MOSSBEARD' });
    h.INTERACT.push({ id: 'jungle_ruin_chest', area: 'jungle_ruins', x: ALTAR.x, z: ALTAR.z + 0.4, r: 2.4, label: 'E · RUIN CHEST' });
    for (const c of HIDDEN) h.INTERACT.push({ id: c.id, area: 'jungle_ruins', x: c.x, z: c.z + 1.0, r: 2.2, label: 'E · ' + c.label });
    if (SHARDS_ON) SHARDS.forEach(([x, z], i) => h.INTERACT.push({ id: 'jungle_shard_' + i, area: 'jungle_ruins', x, z, r: 1.8, label: 'E · IDOL SHARD' }));
    PAGES.forEach(([x, z], i) => h.INTERACT.push({ id: 'jungle_page_' + i, area: 'jungle_ruins', x, z, r: 1.8, label: 'E · JOURNAL PAGE' }));
  },
  build(ctx) {
    const steps=this.buildSteps(ctx);
    let result;
    do { result=steps.next(); } while (!result.done);
    return result.value;
  },
  *buildSteps(ctx) {
    const { MATS, OUT, low, H } = ctx;
    const k = new Kit(), near = new THREE.Group(), far = new THREE.Group();
    near.name = 'area_jungle'; far.name = 'area_jungle_far';
    const y = TEMPLE.y;
    const ruins = createRuins(ctx);
    yield;
    const post = createOutpost(ctx);
    yield;
    const pirate = createMossbeard(ctx, MB);
    // The trail spans two landmarks. Keep the distant silhouette even
    // when the area loader chooses its near set for the other landmark.
    const remotePost=post.far.clone(), remoteTemple=ruins.far.clone();
    ruins.near.visible=false;
    remotePost.visible=remoteTemple.visible=false;
    far.add(ruins.far,post.far);
    near.add(ruins.near,post.near,remotePost,remoteTemple,pirate.near);
    // Flush brass threshold bands show the corridor’s safe in-between checkpoints.
    for (const [i,z] of JUNGLE_RUN.gates.entries()) {
      W(k, box(2*RUN.hw-.16,.026,.22), i%2 ? 0xaa7937 : 0xc9964b, M(RUN.x,y+.025,z), false);
    }
    // Wayposts on the two approaches follow the new valley profile.
    for (const [ax, az, bx, bz] of GATES) {
      const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, yaw = Math.atan2(ux, uz);
      for (const sd of [-1, 1]) { const x = ax + ux + uz * 3.6 * sd, z = az + uz - ux * 3.6 * sd, yy = H(x, z), hh = sd > 0 ? 4.2 : 2.6;
        const ash=(g,c,m)=>k.add(g,c,{m,mat:21,outline:false});
        ash(box(1.32,.34,1.38),0x817b72,M(x,yy+.02,z,yaw));
        const courses=Math.ceil(hh/.78),step=hh/courses;
        for(let i=0;i<courses;i++){
          const jag=(i%3)*.025;
          ash(box(1.27-jag,step-.012,1.28-jag),[0x9c968a,0x8c897f,0xa7a396][(i+sd+3)%3],M(x+(hash(i,sd)-.5)*.055,yy+(i+.5)*step,z,yaw+(i%2-.5)*.04));
        }
        ash(box(1.36,.21,1.38),0xb3ad9e,M(x,yy+hh-.04,z,yaw,.075));
        for(let j=0;j<(low?2:4);j++){
          const g=box(.17,.32,.08),m=M(x+.43+Math.sin(j*1.7)*.18,yy+hh-.25-j*.46,z+.66,yaw);
          k.add(g,[0x606d48,0x727e55][j%2],{m,mat:6,outline:false});
        } }
    }
    // Two old blocky idol heads were removed. Preserve historical piece
    // numbering for the surviving gateways and future editor additions.
    k.pn += 12;
    near.add(k.build(MATS, OUT));
    // animated bits: swinging log, darts, crumbling tiles (small separate meshes), chests, shards, pages
    const kl = new Kit(); W(kl, cyl(0.45, 0.45, RUN.hw * 2 - 0.4, 8), C.WOOD, M(0, -4.0, 0, 0, 0, Math.PI / 2)); for (const s of [-1, 1]) W(kl, cyl(0.05, 0.05, 4, 3), 0x8a6a3a, M(s * 0.9, -2.0, 0), false);
    const logG = new THREE.Group(); logG.add(kl.build(MATS, OUT)); logG.position.set(RUN.x, y + 5.8, LOG.z); near.add(logG);
    const kd = new Kit(); for (let i = 0; i < 4; i++) W(kd, box(0.6, 0.05, 0.05), 0x2b2f36, M(0, 0.8 + i * 0.45, 0), false); const dartG = new THREE.Group(); dartG.add(kd.build(MATS, OUT)); dartG.visible = false; near.add(dartG);
    const badSide=TILES.map((_,i)=>((dayHash()>>i)&1)?1:-1), tiles=[];
    for(const [i,tz] of TILES.entries())for(const side of [-1,1]){
      const brittle=side===badSide[i],kt=new Kit();
      W(kt,box(RUN.hw-.1,.3,2.8),brittle?0x948574:0xb7ad97,M(0,-.15,0));
      if(brittle){
        // Solid slabs have no grooves. The crooked open seam is cut into
        // the same moving tile group, so it reads and collapses as one piece.
        const crack=[[-.9,.87],[-.34,.28],[.16,.09],[.29,-.43],[.87,-1.17]];
        for(let j=1;j<crack.length;j++){
          const [x,z]=crack[j-1],[u,v]=crack[j],dx=u-x,dz=v-z;
          W(kt,box(.075,.012,Math.hypot(dx,dz)+.045),0x4a3e37,M((x+u)/2,.008,(z+v)/2,Math.atan2(dx,dz)),false);
        }
        W(kt,box(.062,.012,.61),0x59483e,M(-.055,.008,.42,.64),false);
      }
      const g=new THREE.Group();g.name=brittle?'jungle_brittle_slab':'jungle_solid_slab';
      g.add(kt.build(MATS,OUT));g.position.set(RUN.x+side*RUN.hw/2,y,tz);
      near.add(g);tiles.push({g,z:tz,s:side,t:-1});
    }

    const chests = {}; const rc = openChest(MATS, OUT, { c: 0x8a6a3a, band: C.GOLD, s: 1.1 }); rc.grp.position.set(ALTAR.x, y + 1.4, ALTAR.z - 1.6); near.add(rc.grp); chests.jungle_ruin_chest = rc;
    for (const c of HIDDEN) { const ch = openChest(MATS, OUT, { c: 0x6b4527, band: 0xb0b0b0, s: 0.8 }); ch.grp.position.set(c.x, H(c.x, c.z) + (c.id === 'j_ledge' ? 0 : 0), c.z); near.add(ch.grp); chests[c.id] = ch; }
    // Do not trust legacy pfp_isle_v1.chests: earlier clients recorded before a receipt.
    const shardM = SHARDS.map(([x, z]) => new THREE.Matrix4().compose(new THREE.Vector3(x, H(x, z) + 1.1, z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)));
    const shards = instanced(MATS, OUT, (q) => { W(q, new THREE.OctahedronGeometry(0.35, 0), C.GOLD, M(0, 0, 0, 0, 0, 0, [1, 1.6, 1]), false); }, shardM, 'jungle_shards'); if (SHARDS_ON) near.add(shards);
    const pageM = PAGES.map(([x, z], i) => new THREE.Matrix4().compose(new THREE.Vector3(x, H(x, z) + 0.05, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), i), new THREE.Vector3(1, 1, 1)));
    const pages = instanced(MATS, OUT, (q) => { W(q, box(0.5, 0.03, 0.65), C.CLOTH, M(0, 0.02, 0), false); W(q, box(0.4, 0.035, 0.05), 0x8a4a2a, M(0, 0.03, 0.15), false); W(q, cyl(0.06, 0.06, 0.6, 5), C.WOOD_D, M(0.3, 0.3, 0), false); }, pageM, 'jungle_pages'); near.add(pages);
    const hideInst = (grp, i, show, m) => grp.children.forEach(im => { const mm = m.clone(); if (!show) mm.scale(new THREE.Vector3(0, 0, 0)); im.setMatrixAt(i, mm); im.instanceMatrix.needsUpdate = true; });
    const refresh = () => { const s = store.get(); SHARDS.forEach((_, i) => hideInst(shards, i, !shardsToday(s).includes(i), shardM[i])); PAGES.forEach((_, i) => hideInst(pages, i, !(s.pages || []).includes(i), pageM[i])); };
    refresh();
    const B = { pirate, near, far, chests, refresh, logG, dartG, tiles,
      onDispose() { pirate.onDispose(); post.onDispose?.(); ruins.onDispose?.(); },
      tick(t,cam) {
        post.near.visible=!cam || Math.hypot(cam.x-5,cam.z+387)<(low?52:90);
        ruins.near.visible=!cam || Math.hypot(cam.x-45,cam.z+454)<(low?72:112)+(ruins.near.visible?8:0);
        remotePost.visible=!post.near.visible;
        remoteTemple.visible=!ruins.near.visible;
        if (post.near.visible) post.tick(t,cam);
        ruins.tick(t,cam);
        pirate.tick(t,cam);
        for (const [id,c] of Object.entries(chests)) {
          if(ruinClaims.status(id)==='collected'){if(!c.isOpen)c.open(t);}
          else if(c.isOpen)c.reset();
          c.tick(t);
        }
        logG.rotation.z = Math.sin(t * 1.6) * 1.05;
        const ph = (t % 3.2) / 3.2; dartG.visible = ph < 0.3; if (dartG.visible) dartG.position.set(RUN.x - RUN.hw + ph / 0.3 * RUN.hw * 2, y, DARTS.z);
        for (const q of tiles) { if (q.t >= 0) { const u = t - q.t; q.g.position.y = y - Math.max(0, u - 0.25) ** 2 * 6; if (u > 3) { q.t = -1; q.g.position.y = y; } } }
        const sh = shards.children[0]; if (sh) shards.children.forEach(im => { im.rotation.y = 0; }); } };
    trap.fake = badSide;
    return B;
  },
  label(q) { const s = store.get();
    if (q.id === 'jungle_ruin_chest' || HIDDEN.some(c => c.id === q.id)) return ruinClaims.status(q.id)==='pending'?'RECOVERING TREASURE…':ruinClaims.status(q.id)?'RECOVERED TODAY':null;
    if (SHARDS_ON && q.id.startsWith('jungle_shard_')) return shardsToday(s).includes(+q.id.slice(13)) ? 'TAKEN TODAY' : null;
    if (q.id.startsWith('jungle_page_')) return (s.pages || []).includes(+q.id.slice(12)) ? 'PAGE READ' : null;
    return null; },
  activate(q, t, api, b) { const s = store.get();
    if (q.id === 'jungle_mossbeard') {
      b?.pirate?.talk(t);
      const pages = s.pages || [];
      const leads = [
        'My log blew apart in a squall. Follow the bend beyond my sail. The first page snagged on the trail.',
        'Round the east wall of the Sunken Ruins. A scrap of my log is still out there.',
        'Look in Gallows Valley, north of the rum works. The wind carried a page past the cane.',
        'Take the high ledge behind the altar. That last page cost me a good pair of boots.'
      ];
      const lead = leads.find((_,i)=>!pages.includes(i));
      if (!s.quest_exp) store.upd(o => { o.quest_exp = 'started'; });
      const line = lead || 'All four pages, safe and dry. The brass bands mark the way to the chest. Mind the cracked slabs.';
      return `CAPTAIN MOSSBEARD · THE LOST EXPEDITION<br><small>“${line}”<br>Journal pages ${pages.length}/${PAGES.length} · Take 21 idol shards to Skull Cave.</small>`; }
    if (SHARDS_ON && q.id.startsWith('jungle_shard_')) { const i = +q.id.slice(13); if (shardsToday(s).includes(i)) return null;   // [ruins] daily respawn; 21 -> Golden Idol at the Skull Cave
      const o = store.upd(o => { if (o.shardDay !== today()) { o.shardDay = today(); o.shardsToday = []; } o.shardsToday.push(i); (o.shards = o.shards || []).includes(i) || o.shards.push(i); }); b?.refresh();
      window.dispatchEvent?.(new CustomEvent('pfp-find', { detail: { item: 'val:idol_shard', spot: q.id } }));   // the server puts it in the bag (once per spot per day)
      return `IDOL SHARD · ${o.shardsToday.length}/${SHARDS.length} TODAY<br><small>21 shards make a Golden Idol at the altar in the Skull Cave · they come back tomorrow</small>`; }
    if (q.id.startsWith('jungle_page_')) { const i = +q.id.slice(12); if ((s.pages || []).includes(i)) return null; const o = store.upd(o => { (o.pages = o.pages || []).push(i); }); b?.refresh();
      const T = ['"Day 3. The trail splits at the captain\'s sail. We go north-east."', '"Day 5. The floor bites! The unbroken stones hold. Stay off the ones with a dark split."', '"Day 6. We left Gallows Valley behind. The temple is close."', '"Day 9. From the high ledge I can see the altar. The treasure is real…"'];
      return `JOURNAL PAGE ${o.pages.length}/${PAGES.length}<br><small>${T[i]}</small>`; }
    if (q.id === JUNGLE_CHEST_ID || HIDDEN.some(c => c.id === q.id)) {
      const status=ruinClaims.status(q.id);
      if(status==='pending')return 'RECOVERING TREASURE…';
      if(status)return 'TREASURE RECOVERED TODAY<br><small>this chest refills tomorrow</small>';
      if (q.id === JUNGLE_CHEST_ID && !jungleRun.canOpen(t)) return JUNGLE_LOCK_NOTE;
      const req=ruinClaims.request(q.id);
      if(!req)return null;
      window.dispatchEvent?.(new CustomEvent('pfp-ruin', { detail: { spot:q.id, start:req.start, done:req.finish } }));
      req.cancelIfUnbound();
      return ruinClaims.status(q.id)==='pending'?'CHECKING TREASURE…':'TREASURE UNAVAILABLE · TRY AGAIN';
    }
    if (q.id === 'skull_idol_altar') { window.dispatchEvent?.(new CustomEvent('pfp-idol')); return null; }   // [ruins] 21 Idol Shards -> Golden Idol (server)
    return null; },
  onPlayer(p, t, api, b) {
    const [x,z] = p, me = api.me?.();
    b?.pirate?.face(x,z);
    jungleRun.tick(me ? {x,z,y:me.y,grounded:me.grounded} : null, t);
    // Roof explorers do not trigger floor/log/dart physics below them.
    if (!me || me.y < TEMPLE.y-.6 || me.y > TEMPLE.y+2 || Math.abs(x - RUN.x) > RUN.hw + 0.4 || z > RUN.z0 || z < RUN.z1 || t - trap.last < 1.2) return;
    const back = (why) => { jungleRun.reset(); trap.last = t; api.teleport(trap.start[0], trap.start[1], Math.PI); api.toast(why + '<br><small>back to the start of the trap run</small>', 1800); };
    const ph = (t % 3.2) / 3.2; if (ph < 0.3 && Math.abs(z - DARTS.z) < 1.1) return back('THWACK! DARTS!');
    const lx = RUN.x + Math.sin(Math.sin(t * 1.6) * 1.05) * 4.0; if (Math.abs(z - LOG.z) < 0.9 && Math.abs(x - lx) < 0.9 && Math.abs(Math.sin(t * 1.6) * 1.05) < 0.6) return back('BONK! THE LOG GOT YOU');
    TILES.forEach((tz, i) => { if (me.grounded && Math.abs(z - tz) < 1.3 && touchesBrittleSlab(x-RUN.x,trap.fake[i])) { const q = b?.tiles.find(q => q.z === tz && q.s === trap.fake[i]); if (q && q.t < 0) q.t = t; back('THE FLOOR GAVE WAY!'); } }); },
};
