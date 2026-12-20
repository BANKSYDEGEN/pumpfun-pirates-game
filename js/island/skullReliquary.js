// Decorative stonework only. The existing altar, pirate, shard sockets and
// interaction volumes stay in foot.js, in this same cave-local coordinate frame.
import * as THREE from 'three';

const tau = Math.PI * 2;
const mix = (a,b,f) => a+(b-a)*f;
const series = (n,fn) => Array.from({length:n},(_,i)=>fn(i));

// Outer silhouette, then orbital margin. Work from the brow up the sagittal
// seam, over the vault and cheekbone, under the maxilla and back up the nose.
// Depth is in metres forward of the rear wall.
const skull = [
  [0,4.81,.896,      .18,4.54,.92],
  [0,5.21,.855,      .26,4.62,.94],
  [0,5.62,.717,      .41,4.69,.93],
  [0,5.96,.30,       .56,4.76,.90],
  [.36,5.91,.28,     .72,4.805,.84],
  [.72,5.76,.25,     .84,4.80,.76],
  [1,5.50,.23,       .92,4.75,.68],
  [1.15,5.15,.22,    .972,4.65,.61],
  [1.15,4.86,.21,    .99,4.535,.59],
  [1.065,4.55,.32,   .99,4.45,.61],
  [1.19,4.26,.54,    .97,4.33,.67],
  [1.145,4.065,.61,  .907,4.22,.74],
  [1.033,3.992,.56,  .805,4.13,.79],
  [.824,3.95,.48,    .697,4.104,.80],
  [.710,3.886,.52,   .618,4.09,.81],
  [.611,3.70,.66,    .55,4.095,.82],
  [.562,3.578,.724,  .49,4.107,.84],
  [.387,3.608,.846,  .439,4.128,.84],
  [.23,3.637,.90,    .397,4.151,.85],
  [.165,3.766,.898,  .344,4.192,.85],
  [.195,3.896,.924,  .301,4.24,.86],
  [.155,4.062,.95,   .219,4.334,.87],
  [.055,4.259,.98,   .17,4.427,.89],
  [0,4.284,.98,      .15,4.48,.90],
];

export function addReliquary(emit,low=false) {
  const bone=0xccbc9e, deep=0x161214, brass=0xc7974b, bronze=0x785232, slate=0x324444;
  const put=(g,color,kind)=>{
    g.deleteAttribute('uv');
    emit(g,color,kind);
  };
  const mesh=(pos,ix,col,kind)=>{
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos.flat(),3));
    g.setIndex(ix);
    g.computeVertexNormals();
    if(kind==='bone'){
      const n=g.attributes.normal;
      for(let i=0;i<pos.length;i++)if(pos[i][0]===0)n.setX(i,0);
      g.normalizeNormals();
    }
    put(g,col,kind);
  };
  // Stitch closed sections (e.g. the eye rim), or open contours for the
  // mandible and cornice. A section of one vertex closes a bowl with a fan.
  const skin=(rows,col,kind,closed=true,flip=false)=>{
    const ix=[];
    for(let r=1,start=0;r<rows.length;r++){
      const n=rows[r-1].length, end=start+n, cap=rows[r].length===1;
      for(let i=0;i<n-(closed?0:1);i++){
        const j=(i+1)%n;
        ix.push(start+i,end+(cap?0:i),start+j);
        if(!cap)ix.push(start+j,end+i,end+j);
      }
      start=end;
    }
    mesh(rows.flat(),flip?ix.reverse():ix,col,kind);
  };
  const box=(x,y,z,w,h,d,c,k='gold')=>put(new THREE.BoxGeometry(w,h,d).translate(x,y,z),c,k);
  const jewel=(x,y,z,w,h,d,c,k='gold')=>put(new THREE.OctahedronGeometry(1).scale(w,h,d).translate(x,y,z),c,k);
  // The gnomon and compass limbs use four sharp facets, like chased metal.
  const kite=(x,y,z,a,halfWidth,len,depth,col,kind='gold')=>{
    const s=Math.sin(a),c=Math.cos(a);
    const pt=(u,v,d=0)=>[x+u*c+v*s,y-u*s+v*c,z+d];
    const p=[pt(0,len),pt(halfWidth,0),pt(0,-len),pt(-halfWidth,0),pt(0,0,depth)];
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute([0,4,1,1,4,2,2,4,3,3,4,0].flatMap(i=>p[i]),3));
    g.computeVertexNormals();
    put(g,col,kind);
  };

  const wall=-12.46;
  // A dark basalt reredos links the two jambs across the recessed limestone.
  const tablet=(s,d)=>[
    [.66,6.13],[2.108,5.89],[2.108,3.082],[.94,2.878],
    [-.94,2.878],[-2.108,3.082],[-2.108,5.89],[-.66,6.13]
  ].map(([x,y])=>[x*s,mix(4.47,y,s),wall+d]);
  skin([tablet(1,-.115),tablet(1,-.009),tablet(.974,.055),[[0,4.47,wall+.055]]],
    0x494744,'rock');
  if(!low)skin([tablet(.948,.056),tablet(.939,.066)],bronze,'gold');

  // Recessed bronze mariner's dial. Raised graduations lie behind the skull.
  const polar=(a,r,d)=>[r*Math.sin(a),4.47+r*Math.cos(a),wall+d];
  const dial=(profile,color,kind)=>skin(profile.map(([r,d])=>
    r ? series(low?32:64,i=>polar(tau*i/(low?32:64),r,d)) : [[0,4.47,wall+d]]
  ),color,kind);
  dial([[1.765,-.11],[1.765,.105],[1.695,.17],[1.53,.128],[0,.128]],slate,'rock');
  dial([[1.734,.132],[1.70,.183],[1.664,.162]],bronze,'gold');
  dial([[1.56,.14],[1.531,.192],[1.502,.148]],brass,'gold');
  if(!low)dial([[1.378,.138],[1.347,.163],[1.317,.142]],0x987041,'gold');
  const marks=low?32:64;
  for(let i=0;i<marks;i++){
    const a=i*tau/marks;
    const cardinal=i%(marks/8)===0, ray=i%(marks/16)===0;
    if(ray){
      const p=polar(a,cardinal?1.58:1.49,.188);
      // Foreshorten the lower point to clear both the idol and its niche.
      const len=i===marks/2?.193:cardinal?.417:.294;
      kite(...p,a,cardinal?.126:.085,len,.071,cardinal?0xdba753:brass);
      if(cardinal)kite(...polar(a,i===marks/2?1.588:1.626,.255),a,.046,.106,.026,slate,'gem');
    }else kite(...polar(a,1.618,.162),a,.019,.049,.021,brass);
  }

  // Keep the original landmarks on both LODs. At close range sample the
  // cubic between adjacent points, preserving the nasal sill and brow seam.
  const refine=(row,from,to)=>low?row:row.flatMap((p,i)=>{
    if(i<from||i>=to)return [p];
    return [p,p.map((v,d)=>(9*(v+row[i+1][d])-row[i-1][d]-row[i+2][d])/16)];
  });
  for(const sign of [-1,1]){
    // Make one continuous surface around each hole. Extra intermediate
    // sections round the forehead, pinch in at the temple and lift the brow.
    const local=([x,y,z])=>[sign*x,y,wall+z];
    const skullRow=f=>skull.map(([x,y,z,u,v,w],i)=>{
      const curve=[-.013,.005,.054,.16,.163,.15,.151,.121,.07,-.049][i]??(i<14?.092:.034);
      const depth=mix(z,w,f)+Math.sin(Math.PI*f)*curve+
        (i<=6?.046*Math.exp(-180*(f-.9)**2):0);
      return local([mix(x,u,f),mix(y,v,f),depth]);
    });
    const face=f=>refine(skullRow(f),3,16);
    const outer=skullRow(0),rim=face(1);
    const orbit=(scale,f)=>rim.map(([x,y,z])=>[
      mix(.56*sign,x,scale),mix(4.44,y,scale),mix(wall+.24,z,f)
    ]);
    const inner=orbit(.923,.78);
    skin([face(0),...(low?[.52]:[.17,.32,.48,.62,.75,.84,.91]).map(face),rim,inner],bone,'bone',true,sign<0);
    const dark=orbit(.76,.30);
    skin([inner,dark],0x674b3b,'bone',true,sign<0);
    skin([dark,[local([.56,4.44,.23])]],deep,'rock',true,sign<0);
    jewel(sign*.565,4.45,wall+.34,.094,.105,.171,0x935126);
    jewel(sign*.565,4.45,wall+.491,.043,.060,.063,0xffaa43,'ember');
    // Cheek and temple turn back to the recess. Close the maxilla beneath
    // the nostrils separately to keep the nasal septum sharp.
    const outline=face(0).slice(3,-5);
    const back=outline.map(([x,y])=>[.918*x,mix(4.47,y,.935),wall+.116]);
    skin([back,outline],0x988369,'bone',false,sign<0);
    const bridge=[local([0,3.80,.87]),...outer.slice(19)];
    const nasal=bridge.map(([x,y])=>[x*.84,mix(3.994,y,.84),wall+.61]);
    skin([bridge,nasal,[local([0,3.994,.53])]],0x241d1b,'rock',false,sign>0);
    const incisor=local([0,3.652,.931]);
    skin([[outer[18],incisor],[outer[19],bridge[0]]],bone,'bone',false,sign<0);
    const shelf=[...outer.slice(16,19),incisor];
    skin([shelf,shelf.map(([x,y])=>[x,y,wall+.145])],0x725740,'bone',false,sign<0);
  }

  // Curving ramus and chin, with a dark recessed mouth behind the teeth.
  const jaw=[
    [0,2.918,.74,    0,3.294,.89],
    [.24,2.96,.689,  .234,3.298,.85],
    [.46,3.058,.58,  .473,3.302,.74],
    [.802,3.218,.42, .59,3.322,.60],
    [.915,3.525,.375,.702,3.576,.46],
    [.96,3.963,.411, .772,3.923,.39],
  ];
  const mandible=f=>[...jaw.slice(1).reverse().map(([x,y,z,u,v,w])=>[-x,y,z,-u,v,w]),...jaw]
    .map(([x,y,z,u,v,w])=>[mix(x,u,f),mix(y,v,f),wall+mix(z,w,f)+Math.sin(f*Math.PI)*.106]);
  const jawline=f=>refine(mandible(f),1,9);
  const bottom=jawline(0),top=jawline(1);
  const returnEdge=row=>row.map(([x,y])=>[x,y,wall+.145]);
  skin([returnEdge(bottom),bottom,jawline(.42),top,returnEdge(top)],0xb6a388,'bone',false,true);
  skin([returnEdge(top),returnEdge(top).map(([x])=>[x,4.13,wall+.145])],deep,'rock',false,true);
  for(let i=-4;i<4;i++)for(const upper of [true,false]){
    const t=(i+.5)/4, x=.559*t, z=wall+.878-.236*t*t-(upper?0:.027);
    const y=(upper?3.559:3.367)-.019*t*t;
    const angle=-.74*t, h=(upper?.112:.093)+.009*Math.sin(5*i);
    const tooth=(dy,s)=>{
      const w=(.07+.014*t*t)*s;
      const pts=low?[[-w,-.078],[w,-.078],[w,.066],[-w,.066]]:
        [[-w,-.079],[w,-.079],[w,.036],[.77*w,.066],[-.77*w,.066],[-w,.036]];
      return pts.map(([u,v])=>[x+u*Math.cos(angle)-v*Math.sin(angle),y+h*dy,z+u*Math.sin(angle)+v*Math.cos(angle)-.017*dy*dy]);
    };
    const rows=low?[tooth(-1,.8),tooth(1,.9)]:
      [tooth(-1,.72),tooth(-.68,.97),tooth(.66,1),tooth(1,.79)];
    rows.push([[x,y+h,z]]);
    skin(rows,(i===2&&!upper)?0xb99d74:0xe4d5b2,'bone');
    skin([rows[0],[[x,y-h,z]]],0x998166,'bone',true,true);
  }

  // Tapered corbels, rebated capitals and gilt reeds on the two jambs.
  for(const side of [-1,1]){
    const x=side*1.962;
    const course=([y,r,d])=>[
      [x-r,y,-12.55],[x-r,y,wall+d-.062],[x-r+.056,y,wall+d],
      [x+r-.056,y,wall+d],[x+r,y,wall+d-.062],[x+r,y,-12.55]
    ];
    const courses=[[2.635,.088,.095],[2.954,.211,.38],[3.072,.27,.45],[3.20,.27,.45],
      [3.263,.208,.392],[5.662,.171,.342],[5.751,.223,.425],[5.885,.277,.463],
      [6.008,.277,.463],[6.196,.09,.084]];
    skin(courses.map(course),0x736959,'rock',false,true);
    for(const edge of [courses[0],courses.at(-1)]){
      skin([course(edge),[[x,edge[0],wall]]],0x736959,'rock',true,edge===courses[0]);
    }
    const reed=(u,w,c)=>put(new THREE.BoxGeometry(w,2.42,.036)
      .rotateX(-.021).translate(x+u,4.46,wall+.374),c,'gold');
    for(const y of [3.152,5.936])box(x,y,wall+.461,.501,.038,.027,brass);
    reed(0,.073,bronze);
    const reedFace=y=>wall+.392-(y-4.46)*.021;
    for(const y of [3.597,5.355])kite(x,y,reedFace(y),0,.126,.318,.07,brass);
    if(!low){
      for(const s of [-1,1])reed(.104*s,.018,brass);
      for(const y of [3.597,5.355])kite(x,y,reedFace(y)+.06,0,.049,.117,.036,slate,'gem');
    }
  }

  // Frame all 21 sockets together on the existing stone slab. The lip stays
  // outside the octahedra, including the back corners by the lamp standards.
  for(const z of [-11.724,-11.214])box(.01,1.257,z,2.183,.021,.021,brass);
  if(!low)for(let i=0;i<21;i++){
    const bezel=(r,h)=>series(8,j=>[
      -.95+i%7*.32+Math.sin(tau*j/8)*r,1.25+h,
      -11.63+Math.floor(i/7)*.16+Math.cos(tau*j/8)*r
    ]);
    skin([bezel(.078,.001),bezel(.069,.009),bezel(.059,.005)],bronze,'gold',true,true);
  }
  for(const s of [-1,1]){
    box(.01+1.08*s,1.257,-11.469,.023,.021,.498,brass);
    for(const y of [1.432,2.084])box(1.05*s,y,-11.95,.364,.057,.364,bronze);
    kite(1.05*s,1.754,-11.776,0,.114,.269,.039,brass);
    box(1.112*s,.718,-11.75,.028,.606,.799,slate,'metal');
    for(const y of [.43,1.006])box(1.117*s,y,-11.75,.032,.034,.845,brass);
  }
  box(0,.72,-11.239,2.096,.548,.031,slate,'metal');
  for(const y of [.441,.999])box(0,y,-11.213,2.139,.039,.044,brass);
  box(0,.357,-11.175,2.53,.011,.03,bronze);
  box(0,1.168,-11.144,2.452,.031,.016,bronze);
  for(let j=-4;j<=4;j++){
    const x=j*.23;
    kite(x,.72,-11.219,0,.113,.242,.061,brass);
    kite(x,.72,-11.157,0,.056,.119,.026,j===0?0x47cbb6:slate,j===0?'jade':'gem');
    if(!low&&j<4)for(const s of [-1,1])kite(x+.115,.72+s*.168,-11.209,0,.051,.068,.024,bronze);
  }
}
