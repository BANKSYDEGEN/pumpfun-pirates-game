import {wrecks} from './wrecks.js';
import {corals} from './corals.js';
import {grotto} from './grotto.js';
import {builder,shadeAtlas,seeded} from './mesh.js';
export const dives={
 deep_blackwake:['wreck',0],deep_northstar:['wreck',1],deep_siren:['cave',0],deep_storm:['cave',1],
 deep_east:['reef',0],deep_crimson:['cave',2],deep_south:['wreck',2],deep_golden:['reef',1]
};
const TAU=2*Math.PI;

function sand(g,low){
 // Low-relief shelves fade into the water beyond the main excursion.
 const seed=seeded(189+Math.round(g.rand()*611));
 const banks=low?18:34;
 for(let i=0;i<banks;i++){
   const a=TAU*i/banks, r=18+6*seed(), x=Math.cos(a)*r,z=Math.sin(a)*r;
   const h=(.75+seed()*3.55)*(.34+.66*Math.abs(Math.cos(3*a-.91)));
   const w=1.8+seed()*1.75;
   if(Math.abs(x)<w+2.6)continue;
   g.rock([x,-.54,z],[w,h+.85,w*.89],0x335350,1,i);
   g.rock([x*.88,-.35,z*.88],[w*.88,h*.65+.52,w*.74],0x416456,1,211+i);
 }
 const color=0xbaa581;
 g.kind=1;
 const n=low?48:88, rings=low?15:29;
 function point(i,j){
   const a=TAU*i/n,rad=j/rings,r=rad*(22+1.1*Math.cos(a*4.));
   const x=r*Math.cos(a),z=r*Math.sin(a);
   return [x,j===rings?-.16:.034+Math.min(.16,.004*r*r)*(.65+.33*Math.sin(x*.9+z*.7)+.22*Math.cos(x*1.3-z*.91)),z];
 }
 for(let i=0;i<n;i++){
  for(let j=0;j<rings;j++){
   const a=point(i,j),b=point(i+1,j),c=point(i+1,j+1),d=point(i,j+1);
   if(!j)g.tri(a,c,d,color);else g.quad(a,b,c,d,color);
  }
 }
 g.kind=0;
 for(let i=0;i<(low?76:224);i++){
   const a=TAU*g.rand(),radius=1.32+g.rand()**1.6*13,r=.03+g.rand()**3*.27;
   const x=radius*Math.cos(a),z=radius*Math.sin(a);
   g.rock([x,.025+Math.min(.13,.0038*radius*radius),z],[r*1.2,r*.68,r],[0x74604a,0x887865,0xa8956e,0xb1a586][i%4],0,i);
 }
}
function chest(g,l,low){
 const gold=0xd49a3e, bronze=0x9c6728, oak=0x76301c;
 const beam=(a,b,w,d,c)=>g.beam(a,b,w,d,c);
 const box=(x,y,z,w,h,d,c)=>beam([x-w*.5,y,z],[x+w*.5,y,z],d,h,c);
 g.kind=2;
 for(let i=0;i<4;i++)box(0,.17+i*.158,0,1.57,.151,1,i%2?oak:0x572510);
 box(0,.076,0,1.67,.105,1.09,bronze);
 g.kind=3;
 for(const s of [-1,1]){
  for(const z of [-.49,.49]){
   box(s*.56,.39,z,.125,.66,.081,gold);
   for(const y of [.15,.56])g.rock([s*.56,y,z*1.084],[.034,.04,.028],0xffd582,0,2);
  }
  g.tube([s*.87,.4,.14],[s*.87,.4,-.14],.039,.039,gold,6);
  for(const z of [-.14,.14])g.tube([s*.76,.46,z],[s*.87,.4,z],.036,.036,bronze,6);
 }
 box(0,.704,0,1.66,.076,1.075,gold);
 box(0,.54,.548,.254,.25,.071,gold);box(0,.556,.595,.059,.088,.02,0x331c10);
 g.kind=2;box(0,.555,.607,.085,.056,.027,0x110c0c);box(0,.495,.607,.046,.093,.027,0x110c0c);
 for(const s of [-1,1]){
    box(0,.143,.52,1.57,.034,.054,bronze);
    for(const x of [.21,.35,.69])g.tube([s*x,.688,.529],[s*x,.688,.561],.02,.019,0x6a4219,7);
    for(const h of [.088,.275,.438,.614]){
      g.tube([s*.565,h,.532],[s*.565,h,.548],.018,.018,0x301906,7);
    }
 }
 g.kind=4;box(0,.76,0,1.59,.036,1.02,0xffdd82);
 const rng=seeded(1567);
 for(let i=0;i<(low?27:60);i++){
    const a=rng()*TAU,r=1.+rng()*.52;
    const x=r*Math.cos(a),z=r*Math.sin(a)*.86;
    g.kind=i%6===0?3:2;
    g.tube([x,.055,z],[x+.008,.081+(.023*rng()),z],.07,.071,i%3?gold:0xffd570,7);
 }
 // Lid rotates upward about the hinge at local (0,0,0).
 const N=10;
 const arc=(x,i,r=.505)=>[x,.024+Math.sin(i*Math.PI/N)*r*.78,.51+Math.cos(i*Math.PI/N)*r];
 for(let i=0;i<N;i++){
   l.kind=2;
   l.quad(arc(-.79,i),arc(.79,i),arc(.79,i+1),arc(-.79,i+1),i%2?0x8c4320:0x652c15);
   for(const s of [-1,1]){
    l.tri([s*.79,0,.51],arc(s*.79,i),arc(s*.79,i+1),oak);
    l.kind=3;
    for(const x of [s*.56,s*.751])l.quad(arc(x-.043,i,.535),arc(x+.043,i,.535),arc(x+.043,i+1,.535),arc(x-.043,i+1,.535),gold);
   }
 }
}

function pack(geo){
 return {pos:geo.attributes.position.array,color:geo.attributes.color.array,reef:geo.attributes.reef.array,idx:geo.index.array};
}
export function bake(q,low){
 const [mode,variant]=dives[q.id];
 const g=builder(q.seed),lid=builder(19);
 if(mode==='wreck'){g.kind=.25;wrecks(g,variant,low);g.kind=0;}
 if(mode==='cave')grotto(g,variant,low);
 corals(g,variant,low,mode);
 sand(g,low);chest(g,lid,low);
 const geo=g.finish(), light=shadeAtlas(geo,low);
 return {solids:g.solids,staticPart:pack(geo),lid:pack(lid.finish()),tex:light.image.data,width:light.image.width};
}
