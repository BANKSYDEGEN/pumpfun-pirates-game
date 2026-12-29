// Harbor-space sand patches, also validated by pvp_isl_crab_pick.
export const crabSites=[
  {"slot":"tide_100","x":244,"z":264,"y":0.94,"id":"shore_crab"},
  {"slot":"tide_101","x":250,"z":278,"y":0.95,"id":"blue_claw_crab"},
  {"slot":"tide_102","x":252,"z":286,"y":0.93,"id":"spiny_king_crab"},
  {"slot":"tide_103","x":256,"z":292,"y":1.08,"id":"shore_crab"},
  {"slot":"tide_104","x":256,"z":300,"y":0.94,"id":"golden_emperor_crab"},
  {"slot":"tide_105","x":260,"z":306,"y":1.31,"id":"blue_claw_crab"},
  {"slot":"tide_106","x":260,"z":314,"y":1.25,"id":"shore_crab"},
  {"slot":"tide_107","x":260,"z":322,"y":1.15,"id":"shore_crab"},
  {"slot":"tide_108","x":124,"z":-284,"y":0.9,"id":"blue_claw_crab"},
  {"slot":"tide_109","x":134,"z":-302,"y":0.99,"id":"shore_crab"},
  {"slot":"tide_110","x":138,"z":-268,"y":0.97,"id":"shore_crab"},
  {"slot":"tide_111","x":156,"z":-300,"y":0.99,"id":"blue_claw_crab"},
  {"slot":"tide_112","x":156,"z":-276,"y":1.32,"id":"spiny_king_crab"},
  {"slot":"tide_113","x":248,"z":-312,"y":0.98,"id":"shore_crab"},
  {"slot":"tide_114","x":248,"z":-288,"y":1.08,"id":"shore_crab"},
  {"slot":"tide_115","x":248,"z":-264,"y":0.95,"id":"blue_claw_crab"},
  {"slot":"tide_116","x":252,"z":-242,"y":0.99,"id":"shore_crab"},
  {"slot":"tide_117","x":252,"z":-218,"y":0.97,"id":"shore_crab"},
  {"slot":"tide_118","x":252,"z":-194,"y":0.96,"id":"blue_claw_crab"},
  {"slot":"tide_119","x":252,"z":-170,"y":0.95,"id":"shore_crab"},
  {"slot":"tide_120","x":252,"z":-146,"y":0.93,"id":"shore_crab"},
  {"slot":"tide_121","x":256,"z":-336,"y":0.93,"id":"blue_claw_crab"},
  {"slot":"tide_122","x":258,"z":-126,"y":1.47,"id":"shore_crab"},
  {"slot":"tide_123","x":264,"z":344,"y":1.29,"id":"spiny_king_crab"},
  {"slot":"tide_124","x":268,"z":366,"y":1.05,"id":"shore_crab"},
  {"slot":"tide_125","x":276,"z":-348,"y":0.96,"id":"blue_claw_crab"},
  {"slot":"tide_126","x":280,"z":384,"y":1.25,"id":"shore_crab"},
  {"slot":"tide_127","x":292,"z":-360,"y":0.92,"id":"shore_crab"},
  {"slot":"tide_128","x":292,"z":402,"y":1.05,"id":"shore_crab"},
  {"slot":"tide_129","x":310,"z":-376,"y":1.01,"id":"blue_claw_crab"},
  {"slot":"tide_130","x":316,"z":404,"y":1.24,"id":"shore_crab"},
  {"slot":"tide_131","x":330,"z":-368,"y":1.34,"id":"shore_crab"},
  {"slot":"tide_132","x":340,"z":400,"y":1.4,"id":"blue_claw_crab"},
  {"slot":"tide_133","x":350,"z":-360,"y":1.27,"id":"shore_crab"},
  {"slot":"tide_134","x":356,"z":394,"y":1.32,"id":"spiny_king_crab"},
  {"slot":"tide_135","x":370,"z":-352,"y":1.4,"id":"blue_claw_crab"},
  {"slot":"tide_136","x":376,"z":392,"y":1.37,"id":"shore_crab"},
  {"slot":"tide_137","x":384,"z":556,"y":0.92,"id":"shore_crab"},
  {"slot":"tide_138","x":386,"z":-358,"y":0.91,"id":"blue_claw_crab"},
  {"slot":"tide_139","x":388,"z":578,"y":1.14,"id":"shore_crab"},
  {"slot":"tide_140","x":396,"z":400,"y":1.06,"id":"shore_crab"},
  {"slot":"tide_141","x":400,"z":540,"y":1.1,"id":"blue_claw_crab"},
  {"slot":"tide_142","x":404,"z":-364,"y":0.91,"id":"shore_crab"},
  {"slot":"tide_143","x":416,"z":408,"y":1.05,"id":"shore_crab"},
  {"slot":"tide_144","x":422,"z":-360,"y":1.45,"id":"shore_crab"},
  {"slot":"tide_145","x":422,"z":532,"y":0.97,"id":"spiny_king_crab"},
  {"slot":"tide_146","x":436,"z":416,"y":0.92,"id":"blue_claw_crab"},
  {"slot":"tide_147","x":440,"z":544,"y":1.35,"id":"shore_crab"},
  {"slot":"tide_148","x":442,"z":-360,"y":1.32,"id":"shore_crab"},
  {"slot":"tide_149","x":450,"z":564,"y":1.43,"id":"shore_crab"}
];
export const crabReach=1.7, crabCooldown=600000;
export const atPatch=(site,w)=>!!site&&[w.x,w.y,w.z].every(Number.isFinite)&&
  Math.abs(w.y-site.y)<1.55&&Math.hypot(w.x-site.x,w.z-site.z)<=3.35;

// The old six southeastern patches now sit on the deep offshore floor.
// These are only decorative V9 crab placements, surveyed on the present
// shoreline. Do not use them for the legacy receipt/pickup coordinates.
const VISUAL_SHORE_RELOCATIONS=Object.freeze({
  tide_137:Object.freeze([425,411,1.06]),
  tide_139:Object.freeze([503,669,.92]),
  tide_141:Object.freeze([445,415,.99]),
  tide_145:Object.freeze([457,415,.94]),
  tide_147:Object.freeze([469,415,.93]),
  tide_149:Object.freeze([515,661,.93])
});
export const visualCrabSites=Object.freeze(crabSites.map(site=>{
  const pos=VISUAL_SHORE_RELOCATIONS[site.slot];
  return pos?Object.freeze({...site,x:pos[0],z:pos[1],y:pos[2]}):site;
}));
