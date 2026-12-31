// Distances are in the island (foot) frame. R is the stone margin, G the
// earth margin. Half intensity is the edge, with two metres of support on
// each side. Interpolate *before* applying the narrow material transition.
// A path on the diagonal can therefore have the same width as a straight one.
import * as THREE from 'three';
import { THORN_BRIDGE } from './thornTrail.js';

const clamp=x=>Math.min(1,Math.max(0,x));
const byte=d=>Math.round(255*clamp(.5+d*.25));
export function walkField({x0,z0,nx,nz,cell,step,paint,protectRoutes=false}) {
  const width=Math.ceil(nx*cell/step)+1,height=Math.ceil(nz*cell/step)+1;
  const pixels=new Uint8Array(width*height*2);
  const bounds=(x,z,X,Z)=>[Math.max(0,Math.ceil((x-x0)/step)),Math.max(0,Math.ceil((z-z0)/step)),
    Math.min(width-1,Math.floor((X-x0)/step)),Math.min(height-1,Math.floor((Z-z0)/step))];

  // Round end caps, exact cross-track distance and a max union at every fork.
  // Read the existing Catmull stations, never resample grade or move a waypoint.
  function strip(path,radius,stone=true,widthAt=null) {
    const reach=radius+2;
    for(let k=1;k<path.length;k++) {
      const [a,b]=path[k-1],[c,d]=path[k],dx=c-a,dz=d-b;
      const len2=dx*dx+dz*dz;
      if(len2<1e-10)continue;
      const [i0,j0,i1,j1]=bounds(Math.min(a,c)-reach,Math.min(b,d)-reach,Math.max(a,c)+reach,Math.max(b,d)+reach);
      for(let j=j0;j<=j1;j++){
        const z=z0+j*step,v=z-b;
        for(let i=i0;i<=i1;i++){
          const n=2*(i+j*width);
          if(pixels[n+(stone?0:1)]===255)continue;
          const x=x0+i*step,u=x-a,t=clamp((dx*u+dz*v)/len2);
          const px=u-dx*t,pz=v-dz*t,r2=px*px+pz*pz;
          if(r2>=reach*reach)continue;
          const edge=(widthAt?widthAt(x,z,radius):radius)-Math.sqrt(r2);
          if(stone)pixels[n]=Math.max(pixels[n],byte(edge));
          // Beneath dressed paving a smaller amount of exposed gravel keys
          // stone into earth. It remains where sand and dig clearings win.
          pixels[n+1]=Math.max(pixels[n+1],byte(edge+(stone ? .17 : 0)));
        }
      }
    }
  }

  function preserve(allowed) {
    for(let j=0;j<height;j++) for(let i=0,n=2*j*width;i<width;i++,n+=2){
      if(!pixels[n])continue;
      const a=allowed(x0+i*step,z0+j*step);
      if(a<1)pixels[n]=Math.min(pixels[n],Math.round(255*clamp(a)));
    }
  }
  function clear(x,z,X,Z,exclude){
    const [a,b,c,d]=bounds(x,z,X,Z);
    for(let j=b;j<=d;j++)for(let i=a;i<=c;i++){
      const n=(j*width+i)*2;
      if((pixels[n]||pixels[n+1])&&exclude(x0+i*step,z0+j*step))pixels[n]=pixels[n+1]=0;
    }
  }
  function apron(x,z,X,Z,weight){
    const [a,b,c,d]=bounds(x,z,X,Z);
    for(let j=b;j<=d;j++)for(let i=a;i<=c;i++){
      const n=(j*width+i)*2;
      pixels[n]=Math.max(pixels[n],Math.round(255*weight(x0+i*step,z0+j*step)));
    }
  }

  const tex=new THREE.DataTexture(pixels,width,height,THREE.RGFormat);
  tex.name='Island paths • stone and earth';
  tex.magFilter=tex.minFilter=THREE.LinearFilter;
  tex.unpackAlignment=1;
  tex.needsUpdate=true;
  const uv=new THREE.Vector4(x0-step*.5,z0-step*.5,1/(width*step),1/(height*step));

  // In Build Mode only touched rows need a pristine copy. Vertex-colour edits
  // can cover a generated road, and removing the brush restores it exactly.
  // Sample the same map at each graphic tier, even if no LOD vertex hit it.
  const clean=new Map();
  // Old path stamps have a four-metre radius. A chain of those stamps
  // cuts scallops in both verges. Test the brush centre against the
  // pristine field so results are independent of load order and undo.
  const onLane=(x,z)=>{
    const i=Math.round(x*cell/step)*2, j=Math.round(z*cell/step);
    const r=clean.get(j);
    return (r?r[i+1]:pixels[j*width*2+i+1])>0;
  };
  function repaint(changed){
    const rows=new Map();
    for(const q of changed){
      const i=q%(nx+1),j=(q-i)/(nx+1),x=x0+i*cell,z=z0+j*cell;
      const [l,t,r,b]=bounds(x-cell,z-cell,x+cell,z+cell);
      for(let k=t;k<=b;k++){
        const row=rows.get(k);
        if(row){row[0]=Math.min(row[0],l);row[1]=Math.max(row[1],r)}
        else rows.set(k,[l,r]);
      }
    }
    for(const [j,[left,right]] of rows){
      const row=j*width*2;
      if(!clean.has(j))clean.set(j,pixels.slice(row,row+width*2));
      const orig=clean.get(j),v=j*step/cell,b=Math.floor(v);
      for(let i=left;i<=right;i++){
        const u=i*step/cell,a=Math.floor(u);
        let stone=0,other=0;
        for(let y=b;y<=Math.min(nz,b+1);y++)for(let x=a;x<=Math.min(nx,a+1);x++){
          const brush=paint.get(y*(nx+1)+x);
          if(!brush || (protectRoutes && brush[0]===6 && onLane(x,y)))continue;
          const dx=u-x,dz=v-y;
          const f=clamp(1-dx*dx-dz*dz),influence=clamp(brush[1])*f*f*(3-2*f);
          if(brush[0]===6)stone+=influence;else other+=influence;
        }
        const k=i*2,n=row+k,opacity=protectRoutes && orig[k+1]?0:clamp(other);
        pixels[n]=Math.round(Math.max(orig[k],255*clamp(stone))*(1-opacity));
        pixels[n+1]=Math.round(orig[k+1]*(1-opacity));
      }
    }
    if(rows.size)tex.needsUpdate=true;
  }
  return {strip,apron,clear,preserve,finish(){
    if(paint.size)repaint(paint.keys());
    return {tex,uv,repaint};
  }};
}

// The support height is the exact sinusoid used by bridgeAt. The board
// follows the chord between successive half-stations and has a 4 mm joint.
export function plankPose(t,count,length,sag,top,thickness){
  const half=.5/count,fall=u=>-Math.sin(Math.PI*u)*sag;
  const dz=length/count,dy=fall(t+half)-fall(t-half);
  const pitch=-Math.atan2(dy,dz),c=Math.cos(pitch);
  return {pitch,depth:(dz-.004)/c,center:top-thickness*.5/c};
}

// The timber is 50 cm deep and the two lashings are 56 cm. Once boards
// span the full station interval, shorten just the ties so adjacent tops
// cannot Z-fight. Run once on each decoded template, before placement.
export function seatBridgeTies(geo){
  const p=geo.getAttribute('position');
  for(let i=0;i<p.count;i++){
    const x=Math.abs(p.getX(i));
    if(x>1.20 && x<1.435)p.setZ(i,p.getZ(i)*(.49/.56));
  }
  return geo;
}

// The three long walks share the terrain grid. Distances below are metres
// along MAP_PATHS, measured from the gate, Gilly's fork or the foot of the
// ascent. Heights are surveyed landings with gentler intervening grades.
// A second surface on top of the terrain would leave the walker on the old
// bank and introduce LOD seams. Fit the grid once, before editor deltas.
const ease=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u);};

// Round a grade change over the middle of the two adjacent runs. The
// quadratic joins the straight slopes tangentially and never overshoots.
function elevation(knots,s){
  let k=1;
  while(k<knots.length-1 && knots[k][0]<s)k++;
  const [a,y]=knots[k-1],[b,h]=knots[k],g=(h-y)/(b-a);
  let level=y+g*(s-a);
  if(k>1){
    const [u,v]=knots[k-2],r=Math.min(14,(a-u)*.5,(b-a)*.5);
    if(s<a+r)level+=(g-(y-v)/(a-u))*(a+r-s)**2/(4*r);
  }
  if(k+1<knots.length){
    const [u,v]=knots[k+1],r=Math.min(14,(u-b)*.5,(b-a)*.5);
    if(s>b-r)level+=((v-h)/(u-b)-g)*(s-b+r)**2/(4*r);
  }
  return level;
}

export function gradeWalks({crimson,doubloon,wharf,thorn,ascent,connector,lake,grid,x0,z0,nx,nz,cell,shore}){
  const previous=new Map(), blend=new Map(),stride=nx+1;
  // A projection is computed only inside the expanded segment box. At a
  // crossing each road supplies one height, regardless of station spacing.
  function bed(path,knots,weight,flat=8.35,outer=17){
    if(!path?.length)return;
    const near=new Map();
    let start=0;
    for(let i=1;i<path.length;i++){
      const [a,b]=path[i-1],[c,d]=path[i],u=c-a,v=d-b,len=Math.hypot(u,v);
      const end=start+len;
      if(len>.0001 && end>=knots[0][0] && start<=knots.at(-1)[0]){
        const left=Math.max(0,Math.ceil((Math.min(a,c)-outer-x0)/cell));
        const right=Math.min(nx,Math.floor((Math.max(a,c)+outer-x0)/cell));
        const top=Math.max(0,Math.ceil((Math.min(b,d)-outer-z0)/cell));
        const bottom=Math.min(nz,Math.floor((Math.max(b,d)+outer-z0)/cell));
        for(let j=top;j<=bottom;j++)for(let l=left;l<=right;l++){
          const x=x0+l*cell,z=z0+j*cell,q=j*stride+l;
          const t=clamp(((x-a)*u+(z-b)*v)/(len*len));
          const r2=(x-a-u*t)**2+(z-b-v*t)**2;
          if(r2>=outer*outer || r2>=(near.get(q)?.r2??Infinity))continue;
          near.set(q,{x,z,r2,s:start+len*t});
        }
      }
      start=end;
    }
    for(const [q,{x,z,s,r2}] of near){
      const d=Math.sqrt(r2),w=(1-ease(flat,outer,d))*weight(x,z,s,d);
      if(w<=.0001)continue;
      const y=elevation(knots,s),influence=w/(1+.003*d**4);
      const p=blend.get(q)??{y:0,mass:0,w:0};
      p.y+=y*influence;p.mass+=influence;p.w=Math.max(p.w,w);
      blend.set(q,p);
    }
  }
  // Do not fill the gorge, the slots occupied by the flights, or the
  // valley beneath the high bridge. Pin the two turns next to the stairs.
  const atSlot=(x,z)=>x>=12&&x<=20&&z>=-144&&z<=-48;
  bed(crimson,[
    [48,6.3],[64,6.05],[85,7.3],[106,8.9],[144,15],[180,16.6],
    [224,19.8],[267,28.4],[289,29.7],[330,30.1],[374,40.6],
    [404,43.4],[422,42],[467,32.7],[526,24.5],[550,25.1],
    [566,25.5],[584,26.7],[611,26.1],[624,25.4],[651,20],[731,20],
    [763,15.9],[791,16.2],[823,18.5],[851,17.4],[883,18.8],
    [950,14.45],[966,14.65],[991,16.1],[1029,20],[1070,19.6],
    [1118,22.5],[1147,26.7],[1190,39.7],[1234,55.2],[1260,60.22],[1275,60.22]
  ],(x,z,s)=>atSlot(x,z)?0:ease(50,75,s)*(x< -375?ease(-410,-384,x):1));
  bed(crimson,[
    [1379,46.3],[1386,46.3],[1399,47.1],[1421,46.25],
    [1474,28.7],[1499,23.9],[1517,22.65],[1534,21.8],
    [1565,25.4],[1596,23.85],[1621,23.78],[1655,25.15],[1666,25.92]
  ],(x,z,s)=>atSlot(x,z)?0:(1-ease(1651,1666,s))*
      (x< -180&&x> -221?ease(-59,-54,z):1));
  // Low coastal edge, Cape Ember saddle and the Skull Cave junction.
  // Spread the old one-in-one ridge over both approaches; the east beach
  // and the very tight turn at the cape stay low and dry.
  bed(doubloon,[
    [0,22.65],[14,20.9],[40,16.7],[85,14.8],[109,13.2],[157,6.35],
    [220,3.8],[267,3.15],[321,1.88],[387,1.88],[452,3.14],[501,3.52],
    [577,2.52],[618,2.05],[638,2.25],[652,6.5],[713,32.7],[729,34],
    [786,21.4],[812,18.8],[851,9.6],[881,9],[915,4],[965,2.04],
    [989,2.04],[1008,3.75],[1033,11.8],
    // Ease across the fork and absorb the remaining climb on either side.
    ...(thorn?[[1062,26.35],[1076,28.25]]:[]),[1120,49.3],[1189,78.95],
    [1214,87.2],[1248,98.7],[1269,98.5],[1298,90.7],[1340,76.7],
    [1373,64.1],[1434,37.8],[1461,27.5],[1486,23.45],[1503,22.65]
  ],()=>1,8,19);
  bed(wharf,[[0,14.65],[21,14.02],[52,14.7],[70,13.15],[107,7.1],
    [140,4.73],[180,3.2],[192,2.74]],(x,z,s)=>1-ease(171,185,s));
  if(thorn){
    // Pin both ends one grid row into each dry bank. Water and the river
    // floor between those rows retain their original samples.
    const {ax,az,bx,bz,landing}=THORN_BRIDGE,bank=landing-.035;
    // Only the three vertices supporting the deck extend towards the water.
    // Keep the slanted shoreline beside the abutments untouched.
    bed(thorn.north,[[0,17.1],[16,18.45],[34,bank],[48,bank]],
      (x,z,s)=>(z<=az || z===az+cell&&Math.abs(x-ax)<=cell)?ease(1,10,s):0);
    bed(thorn.south,[[0,bank],[9,bank],[26,23.3],[68,24.5],[92,24.2],
      [124,21.06],[151,19.42],[171,19.1],[205,24.9],[218,27.55],[227,27.25]],
      (x,z,s)=>(z>=bz || z===bz-cell&&Math.abs(x-bx)<=cell)?1-ease(218,227,s):0,8,19);
    bed(thorn.link,[[0,21.06],[14,20.6],[35,19.17],[48,17.8]],()=>1);
    // Keep the magazine and the bottom riser on their original level pad.
    bed(thorn.loop,[[0,17.8],[17,19.1],[39,20.3],[57,18.2],[74,16.25],
      [97,15.2],[113,15.6],[123,16.25],[142,16.25],[162.81,17.8]],
      (x,z)=>ease(12,17,Math.hypot(x-304,z-68)));
    bed(thorn.gate,[[0,16.25],[8,16.25]],()=>1,6,10);
  }
  // Leave the hub ramp and the reservoir's outlet to their deck builders.
  // Both dry banks reach the same level before the trestle takes over.
  bed(ascent,[[0,25.9],[14,28.62],[36,33],[129,52.36],[163,59.3],
    [196,67.23],[205,68.3],[211,68.3]],(x,z,s)=>ease(7,19,s)*
    (x>=-244&&z>=-212?ease(-204,-208,z):1)*(1-ease(-226,-220,x)));
  bed(connector,[[0,8.9],[23,11.72],[48,12.3],[103,23.85],[126,30.55],
    [141,33]],(x,z,s)=>ease(0,8,s)*(1-ease(131,141,s)));
  bed(lake,[[0,68.3],[36,68.5],[74,68.65],[111,68.36],[139,68.3]],
    (x,z)=>ease(.35,3.25,shore(x,z))*ease(-208,-213,z),6.4,10.5);
  // A short, nearly level apron between the high bridge ramp and the
  // Waterfall fork. Both edges of the ramp land on the same contour.
  for(const [q,p] of blend){
    const x=x0+q%stride*cell,z=z0+Math.floor(q/stride)*cell,original=grid[q];
    let height=original+(p.y/p.mass-original)*p.w;
    if(x>=-280&&x<=-264&&z>=-80&&z<=-64){
      const blendToRamp=ease(-280,-275,x)*(1-ease(-272,-265,x))*
        ease(-79,-74,z)*(1-ease(-68,-63,z));
      height+=(27.42+.093*(x+273)-height)*blendToRamp;
    }
    if(Math.abs(height-original)<.0001)continue;
    previous.set(q,original);grid[q]=height;
  }
  return previous;
}

// Survey of the saved island (rev 36). The editor measures offsets from
// the old mountainside. Shift that reference only along the affected
// roadbeds. Never smooth the player's current edits on load or on stroke.
// Runs are [first world x, world z, ...centimetres east every 4 metres].
export function trailSurvey(index) {
  const expand=rows=>{
    const map=new Map();
    for(const [x,z,...values] of rows)
      values.forEach((v,i)=>map.set(index(x+i*4,z),v));
    return map;
  };
  // The narrow shelf also crosses unedited vertices between the cliff
  // and the tunnel. Set those samples directly, retaining the brush datum.
  const shelf=expand([
    [100,164,10420,10270,9960,9200,8400],
    [100,168,10480,10380,10200,9800,9100],
    [100,172,10520,10460,10400,10300,9800],
    [100,176,10650,10520,10470,10430,10300,9300],
    [100,180,10800,10630,10540,10500,10450,9700],
    [104,184,10970,10600,10570,10500,10000],
    [108,188,10690,10640,10610,10300],
    [108,192,10760,10710,10690,10635,10600,10565,10485],
    [108,196,10820,10770,10740,10700],
    [108,200,10850,10780,10730],
    [108,204,10790,10680,10620],
    [108,208,10720,10510,10465],
    [112,212,10400,10205],
    [36,508,1360,1450,1440],
    [36,512,1180,1225,1260],
    [36,516,990,1020],
    [36,520,790]
  ]);
  const shift=expand([
    // Waterfall climb, cottage connector and high bridge landing
    [-272,-228,453,701,511,230,68,19],
    [-276,-224,563,797,516,329,347,284,255,150,73,-8,59,44],
    [-280,-220,370,572,266,325,357,348,318,247,222,222,16,112,131,36,46],
    [-200,-220,17,-17,13],
    [-284,-216,382,473,169,278,365,442,493,499,424,340,289,59,-14,15,35,19,4],
    [-200,-216,8,-15,-8],
    [-288,-212,300,573,35,112,244,363,463,586,655,579,449,380,175,137,-19,16,22,40],
    [-200,-212,199,-15,-8],
    [-288,-208,518,369,35,80,217,306,433,554,684,847,662,472,375,309,358,63,-16,89],
    [-288,-204,426,201,64,70,151,243,286,374,514,598,853,1042,667,230,179],
    [-288,-200,195,217,79,69,35,34,-19],
    [-248,-200,9,131,304,403,191],
    [-288,-196,36,85,40,48,20,44,-15],
    [-288,-192,37,35,9,15],
    [-268,-192,78,21],
    [-288,-188,21,13,8,7,-6,71,10],
    [-288,-184,9,8,10,10,32,38],
    [-276,-180,2,8,6],
    [-316,-148,56],
    [-316,-144,159,56,-39],
    [-316,-140,52,171,-115,-62],
    [-316,-136,45,-45,-72,-516,-2],
    [-312,-132,-88,-28,-934,-308],
    [-312,-128,-73,-398,-996,-733,-108],
    [-312,-124,-100,-226,-358,-912,-451,-9],
    [-312,-120,2,-231,-231,-625,-700,-205],
    [-312,-116,53,-89,-91,-247,-573,-379,-37],
    [-312,-112,1281,9],
    [-300,-112,-89,-263,-294,-115],
    [-312,-108,1277,621,-88,-107,-80,-128,-79,-14,-5],
    [-316,-104,30,855,1587,-60,-94,-30,-94,-59,-16,-10],
    [-312,-100,303,1355,1300,84,2,-73,-38,-12,-10],
    [-308,-96,711,1574,221,62,-51,-29,-13,-11],
    [-308,-92,80,848,283,260,26,25,-14,-9],
    [-304,-88,76,552,237,217,74,13],
    [-276,-88,2],
    [-296,-84,47,91,94,58,33,6],
    [-288,-80,-17,-17,-11,-2],
    [-288,-76,-36,-43,-27,-40,-12],
    [-288,-72,-26,-26,-85,-44,-14],
    [-288,-68,-57,-60,-26,-30,-15],
    [-288,-64,7,-3,9,25,35],
    // Doubloon Trail and the paths around Skull Cave
    [28,24,-13,-14],
    [24,28,-13,-58,-97,-40],
    [20,32,-4,-36,-109,-199,-173,-44],
    [16,36,-5,-15,-29,-112,-208,-270,-208,-40],
    [16,40,-16,-33,-47,-47,-107,-210,-295,-215,-34],
    [12,44,15,-23,-46,-46,-36,-33,-64,-168,-304,-210,-25],
    [12,48,91,-14,-36,-37,-28,-6,4,-26,-136,-275,-196,-22],
    [12,52,272,581,240,193,158,161,186,134,-339,-526,-441,-189,-13],
    [12,56,129,351,409,185,190,204,231,266,98,-439,-534,-394,-134,-7],
    [12,60,6,137,288,324,267,253,272,241,206,-138,-513,-477,-267,-87,-4],
    [16,64,11,125,251,482,302,232,204,124,-7,-172,-404,-321,-171,-55],
    [20,68,15,189,442,550,171,127,4,-72,-135,-229,-255,-195,-90,-27],
    [24,72,22,210,419,375,46,-21,-114,-159,-149,-142,-115,-84,-58,-22],
    [28,76,23,199,241,41,-122,-155,-148,-110,-62,-40,-74,-79,-55,-18],
    [32,80,28,113,27,-164,-160,-105,-56,-40,-50,-57,-82,-73,-47,-13],
    [36,84,19,21,-75,-106,-57,-44,-57,-57,-51,-52,-58,-47,-32,-7],
    [40,88,9,-15,-48,-56,-70,-63,-54,-37,-18,-10,-11,-13,-14,-3],
    [44,92,2,-27,-69,-91,-76,-44,-16,15,44,59,55,30,5],
    [48,96,-11,-57,-91,-92,-42,5,49,95,131,144,125,72,26,3],
    [52,100,-31,-90,-96,-62,20,85,143,196,227,233,203,124,58,5],
    [56,104,-54,-95,-73,-2,115,184,248,299,342,345,309,209,87,4],
    [60,108,-55,-77,-32,78,218,292,363,427,472,483,423,268,103],
    [60,112,-4,-53,-65,21,176,337,423,492,549,595,615,517,326,120,5],
    [64,116,-7,-57,-32,109,308,469,548,619,677,721,748,641,417,160,9],
    [68,120,-11,-42,40,221,435,598,680,748,818,892,946,819,541,216,15],
    [72,124,-10,-8,120,339,570,729,820,921,1023,1122,1187,1027,677,292,35],
    [76,128,-6,33,203,507,705,886,1013,1145,1260,1354,1402,1213,823,379,71],
    [168,128,28,89,155,207,230,217,167,84,7],
    [84,132,67,301,626,879,1100,1250,1370,1460,1517,1542,1339,931,472,133,4],
    [156,132,14,65,152,269,385,469,521,550,555,524,440,283,84],
    [88,136,88,393,798,1127,1375,1478,1536,1574,1588,1557,1405,999,573,271,82,34,93,179,289,404,514,590,625,640,667,708,736,732,636,428,142],
    [88,140,28,280,846,1367,1547,1655,1642,1620,1599,1513,1373,1246,1028,725,419,271,380,455,542,739,734,693,647,622,624,657,712,780,841,765,489,127],
    [84,144,23,418,1010,1479,1792,1886,1808,1830,1741,1602,1467,1336,1214,1077,934,847,837,836,879,861,780,764,754,713,681,643,636,675,727,813,910,760,401,61],
    [84,148,25,288,686,1133,1514,1930,1906,1842,1806,1677,1537,1400,1267,1136,1006,935,912,918,948,853,707,671,730,717,705,685,683,737,732,749,845,878,616,222,6],
    [80,152,-20,-395,-426,-148,287,841,1442,1880,1873,1792,1708,1553,1414,1289,1167,1042,953,910,899,919,825,685,664,737,754,772,769,758,807,810,784,776,780,655,366,86],
    [48,156,8],
    [72,156,12,22,-34,-441,-700,-601,-294,163,877,1523,1864,1780,1639,1529,1412,1291,1176,1055,960,907,876,876,834,759,765,786,806,872,905,700,762,763,715,693,653,577,411,169,13],
    [44,160,7,69,30,8],
    [72,160,6,-12,-94,-170,-381,-632,-491,-114,583,1324,1447,1458,1440,1283,1307,1223,1124,1005,924,868,838,834,790,731,763,759,694,574,802,857,675,681,637,598,552,459,355,217,59],
    [44,164,109,140,60,34,14,3],
    [72,164,3,-20,-104,-197,-347,-498,-408,-69,468,1235,1462,1200,134,302,485,597,657,752,703,660,636,612,569,514,449,387,266,146,16,67,217,547,514,477,409,307,262,192,85,7],
    [40,168,4,244,176,57,8,-15,2],
    [76,168,-18,-103,-234,-357,-432,-420,-171,277,1064,1658,1549],
    [124,168,27,128,189,251,359,374,351,323,288,243,179,115,41],
    [188,168,11,69,413,424,371,288,192,140,152,98,25],
    [40,172,123,271,105,6,-132,-64,-12],
    [80,172,-2,-58,-176,-254,-250,-295,96,952,1848,1926],
    [132,172,8,17,58,78,76,64,43,17],
    [188,172,-6,-8,42,305,250,169,75,54,86,93,48,2],
    [40,176,283,227,52,-114,-274,-232,-12],
    [88,176,-10,-33,-66,-219,-95,524,1500,2217,1487],
    [192,176,-26,-23,179,119,39,-17,13,65,87,57,10],
    [36,180,26,413,219,52,-283,-366,-218],
    [100,180,-85,-288,143,929,1905,1695],
    [192,180,-7,-46,-55,-20,-41,-22,11,46,60,36,10],
    [36,184,102,502,232,18,-347,-393,-65],
    [104,184,-836,-117],
    [120,184,1710],
    [196,184,-26,-44,-38,-26,-8,12,23,23,14,3],
    [36,188,169,544,204,10,-230,-381,-11],
    [196,188,-6,-20,-15,-4,4,7,6,3],
    [36,192,174,483,134,-39,-105,-278,-7],
    [200,192,-5,-3],
    [36,196,110,386,72,-49,-85,-178,-17],
    [124,196,2017,2361],
    [36,200,32,286,47,-32,-52,-54,-26],
    [120,200,1374,1189,1662,2773],
    [40,204,193,49,-6,-10,2,-10],
    [120,204,855,475,799,2425],
    [40,208,128,93,43,40,51,44],
    [120,208,798,324,525,1939],
    [40,212,64,180,132,131,147,169,15],
    [120,212,562,561,524,1514,3266],
    [40,216,12,366,294,233,195,250,44],
    [124,216,863,834,1629,3238],
    [44,220,482,441,249,236,304,74],
    [124,220,1149,1580,2330,3343],
    [44,224,556,653,291,280,391,87],
    [124,224,1145,2135,3010],
    [44,228,558,944,337,343,284,121],
    [44,232,380,1159,351,373,304,165,-12],
    [44,236,141,1199,270,298,232,52,-74],
    [48,240,1065,1131,122,95,28,-20],
    [52,244,776,5,10],
    // Coastal saddle and the southern spur
    [136,428,-217],
    [132,432,-1376,83],
    [120,436,-67,-55,-1125,124],
    [116,440,-114,-287,-889,152],
    [112,444,-97,-447,-1156,71,7,3],
    [108,448,-54,-441,-247,-40,12,7,6,4],
    [104,452,-14,-321,-465,-233,14,4],
    [132,452,2,3,2],
    [104,456,-337,-658,-510,-118,19,9,2],
    [140,456,2],
    [100,460,-313,-810,-803,-364,48,33,20,9,3],
    [96,464,-287,-911,-1096,-679,-195,69,52,36,22,8],
    [92,468,-226,-1005,-1344,-1005,-518,-33,93,72,56,32,8],
    [88,472,-160,-975,-1631,-1350,-862,-363,120,129,97,65,25,2],
    [84,476,-146,-791,-1708,-1726,-1222,-705,-193,246,184,122,48,6],
    [80,480,-121,-622,-1456,-1915,-1570,-1050,-514,7,322,239,105,16],
    [76,484,-99,-882,-1161,-1663,-1809,-1415,-858,-274,248,381,200,43],
    [72,488,-65,-852,-873,-1345,-1527,-1651,-1189,-625,-41,497,303,87],
    [68,492,-46,-734,-510,-959,-1169,-1334,-1434,-906,-340,229,385,129],
    [60,496,-225,-28,-510,-128,-493,-751,-944,-1091,-1141,-592,-31,385,173,4],
    [56,500,541,752,-128,-150,31,-265,-504,-684,-808,-796,-258,219,207,9],
    [52,504,537,955,848,30,111,159,-15,-244,-420,-531,-461,48,205,18],
    [48,508,614,481,732,479,41,80,108,174,6,-174,-284,-137,128,21],
    [48,512,489,396,381],
    [64,512,27,52,82,122,174,52,-50,37,21],
    [44,516,559,240,-39,-19,17,24,29,54,83,118,137,60,14],
    [40,520,505,384,136,11,12,14,20,25,29,55,64,33,3],
    [36,524,405,340,215,90,6,7,8,14,20,23,23,4,-6],
    [36,528,259,207,183,66],
    [56,528,4,5,7,11,8,-7,-8],
    [36,532,253,191,123,53],
    [60,532,3,-31,-11,-7,-3],
    [40,536,122,42,13],
    [60,536,-10,-53,-36,-3],
    [64,540,-9,-2]
  ]);
  // Paving from obsolete alignments. Match the original stone percentage
  // as well as the position so another brush/material can still be used.
  const oldStone=expand([
    [-240,-220,100,100],
    [-264,-212,100],
    [-268,-208,100,100,100,59],
    [-268,-204,100,100],
    [-268,-200,22],
    [-304,-180,43,100,100,66],
    [-304,-176,100,100,100,45],
    [-340,-164,32],
    [-360,-156,26,100,100,100],
    [-364,-152,22,100,100,43,10],
    [-368,-148,5,62,99,2],
    [-292,-108,24,10,21],
    [-276,-84,100],
    [-264,-84,7],
    [-276,-80,100],
    [-264,-80,100],
    [-288,-76,100,100,100,100],
    [-288,-72,100,100,100],
    [-288,-68,3,100,100],
    [-272,-64,100],
    [-260,-64,25]
  ]);
  return {shift,oldStone,shelf};
}
