// Foot metres, +z south. Keep this survey independent of rendering so the
// chart, the street lookup and the walking surface use identical corners.
import { THORN } from './areas/southSites.js';

const northBank=[264,-80],southBank=[256,-36];
const [ax,az]=northBank,[bx,bz]=southBank;
const L=Math.hypot(bx-ax,bz-az),yaw=Math.atan2(bx-ax,bz-az);
const landing=20.5;
export const THORN_BRIDGE={
  id:'thornwatch_bridge',ax,az,bx,bz,L,yaw,half:2.42,landing,
  // Same wearing surface and continuous backing as thornBridge.js.
  shotDeck:{half:2.955,top:.12,depth:.33},
  // Core masonry courses and caps from thornBridge.js (both detail tiers).
  shotSupports:[5.85,L-5.85].flatMap(z=>[...Array.from({length:14},(_,i)=>
    [0,landing-10.75+i*.735,z,6.446-i*.043,.73,2.16]),
    [0,landing-.72,z,6.52,.37,2.52]]),
  // highBridgeAt adds the 12 cm wearing surface. Flatten the ends so
  // stepping between earth and timber works in both directions.
  yAt(u){return landing-.12+(u<=0||u>=1?0:.72*Math.sin(Math.PI*u)**2);}
};

export function thornTrail(catmull) {
  // Join surveyed Crimson and Doubloon stations, without inserting points
  // into either indexed quest route. Keep the river strictly out of grading.
  const fork=[239,87],junction=[286,86];
  const stairX=THORN.x+THORN.entry[0],stairZ=THORN.z+10;
  const north=catmull([[277.14856,-124.53548],[273,-114],[270,-104],
    [266.5,-93],northBank],false,2);
  const south=catmull([southBank,[252,-20],[247,0],[244,27],[241,58],fork,
    [237,112],[234,138],[230,159],[224,174],[214.92970,183.89679]],false,2);
  const link=catmull([fork,[254,88.5],[270,87.5],junction],false,2);
  const loop=catmull([junction,[277,79],[275,67],[281,54],[293,46],
    [307,45],[321,49],[331,60],[333,71],[327,82],[stairX,86],[297,86]],true,1.6);
  const gate=[[stairX,86],[stairX,THORN.z+THORN.entry[1]],[stairX,stairZ]];
  const main=[...north,...south];
  const areas=[['thornwatch_trail',main],['thornwatch_link',link],
    ['thornwatch_loop',loop],['thornwatch_steps',gate]].map(([id,pts])=>({id,pts,pave:true}));
  return {north,south,link,loop,gate,areas};
}
