// The south shore is measured in foot-space metres. Keep the fish cast
// station and the journal where the existing catch and story logic expect them.
export const LANDING_ON=typeof location==='undefined'||!/[?&](gilly|gilldock)=0(?:&|$)/.test(location.search);
export const LANDING_Y=22.72;
export const PIER=[-205,-63], HOUSE=[-197.5,-65];
// Match the actual loft ceiling. The open awning and exposed deck stay wet.
export const GILLY_CEILING=Object.freeze({y:4.574,z:.016,w:9.70,h:.292,d:7.454});
export const GILLY_WEATHER_ROOM=LANDING_ON?Object.freeze({
  x:HOUSE[0],z:HOUSE[1]+GILLY_CEILING.z,hw:GILLY_CEILING.w*.5-.035,hd:GILLY_CEILING.d*.5-.047,
  y0:LANDING_Y-.12,ceil:LANDING_Y+GILLY_CEILING.y-GILLY_CEILING.h*.5+.012,
}):null;
export const VENDOR=[HOUSE[0]+1.5,HOUSE[1]+.2];
export const LADDER={x:PIER[0]+5.535,z:PIER[1]-30.5,out:[1,0],land:[PIER[0]+4.72,PIER[1]-30.5]};
export const SIGN=[-209.55,-56.45];
// Plank and deck rectangles share edges. The first 50 cm of the old
// narrow dock collider overlaps the head and the landing for saved edits.
export const PLATFORMS=[
  ['lagoon_cast_head',-210.4,-199.6,-97.5,-91],
  ['lagoon_gilly_apron',-210,-191.5,-63,-59],
  ['lagoon_gilly_shop',-203.35,-191.5,-69.56,-63]
];
// The casting pier, not the shop platforms, owns the quiet idle fishing UI.
export function gillyCastingPierContains(x,z,dock) {
  const [,x0,x1,z0,z1]=PLATFORMS[0];
  const castingHead=LANDING_ON&&x>=x0&&x<=x1&&z>=z0&&z<=z1;
  return castingHead||(Math.abs(x-dock.x)<=dock.hw&&z>=dock.z1&&z<=dock.z0);
}
// Facing east and slightly north toward the lagoon outlet, clear of the
// casting-head deck and its ladder. This is a canoe point, not a ship berth.
export const GILLY_CANOE = Object.freeze({ launch: [-212.65,-93.5], approach: [-208.6,-94.5], heading: [0,-1] });
export function gillyCastPresentation(kind,touch,hasDockCast) {
  if (!kind) return 'label';
  if (!touch || (kind==='pole'&&hasDockCast)) return 'hidden';
  return 'icon';
}
export const FISH_PATHS=[
  {id:'fish_approach',pave:true,maxGrade:.24,hw:3.15,
    pts:[[-260,-58.6],[-245,-59.5],[-230,-60.8],[-216,-61],[-210,-61]]},
  {id:'fish_landing',pave:true,grade:false,hw:2.6,
    pts:[[-205,-50.96],[-205,-55],[-205,-59]]},
  {id:'fish_outfitter',pave:true,grade:false,hw:2.7,
    pts:[[-187,-48.6],[-190,-53],[-194.9,-56.5],[-195.6,-59]]}
];
export const GILLY_BOUNDS={x0:-216,x1:-184,z0:-72,z1:-48};
// Sampled at the source grid spacing. The two rows under the planks hold
// the sand below the floor. Interpolation meets the sill at z=-59 without a lip.
export function gradeShore(x,z,h){
  if(z!==-60&&z!==-64&&z!==-56)return h;
  const weight=Math.max(0,Math.min(1,(x+220)/8,(-180-x)/8));
  const target=LANDING_Y+(z===-56?.45:-.15);
  return h+(target-h)*weight;
}
export function landingDecks(y=LANDING_Y){
  return PLATFORMS.map(([id,a,b,c,d])=>({id,x:(a+b)/2,z:(c+d)/2,hw:(b-a)/2,hl:(d-c)/2,yaw:0,y}));
}
