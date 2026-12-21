import * as THREE from 'three';

// The two V7 feet have different heel, ankle and toe profiles. Sections are
// [height, centre X, half width, back Z, front Z, outward sweep] in mm.
// They include the wetsuit sock. The rigid sole follows the shin on this rig.
const HIM = [
  [-14,157,82,-98,166,14],[-8,157,92,-106,174,14],[8,157,92,-106,174,14],
  [34,157,91,-106,173,14],[51,154,84,-105,152,13],[66,148,75,-101,111,11],
  [84,141,68,-96,78,8],[102,134,62,-91,46,4],[122,132,59,-87,32,1]
];
const HER = [
  [-13,156,60,-71,157,9],[-7,156,70,-78,165,9],[7,156,70,-78,165,9],
  [25,156,70,-78,164,9],[40,154,64,-75,139,8],[55,152,57,-71,103,6],
  [74,149,53,-66,66,3],[92,146,51,-63,44,1],[112,144,49,-62,35,0]
];
const BLACK=0x101b25, SLATE=0x2b424f, SUN=0xf7b434, AQUA=0x29c5c7;
const pow=x=>Math.sign(x)*Math.abs(x)**.75;

export function addFin(k,female,low,side) {
  // One mirror at the very end also reverses the face winding.
  const parts=new Map();
  function sheet(nx,ny,sample,color,reverse=false) {
    if(!parts.has(color))parts.set(color,{xyz:[],idx:[]});
    const {xyz,idx}=parts.get(color),base=xyz.length/3;
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const [x,y,z]=sample(i,j);
      xyz.push(side*x*.001,y*.001,z*.001);
      if(!i||!j)continue;
      const d=base+j*(nx+1)+i,c=d-1,b=d-nx-1,a=b-1;
      if(reverse!==(side<0))idx.push(a,b,c,c,b,d);
      else idx.push(a,c,b,c,d,b);
    }
  }
  const rings=female?HER:HIM,n=low?12:20;
  function section(i,[y,x,w,back,front,sweep]) {
    const a=i*Math.PI*2/n,s=pow(Math.sin(a)),c=pow(Math.cos(a));
    // The big toe turns inward just beyond the ball of the foot.
    const toe=Math.max(0,s),flat=Math.min(1,Math.max(0,(80-y)/39));
    const ball=(female?18:24)*Math.max(0,c)*Math.max(0,1-3*(s-.46)**2);
    return [x+w*c+sweep*s+flat*(ball-22*toe**3),y,(back+front+(front-back)*s)*.5];
  }
  function loft(rows,c){sheet(n,rows.length-1,(i,j)=>section(i,rows[j]),c);}
  loft(rings.slice(0,3),BLACK);
  loft(rings.slice(2),SLATE);
  // Flat underside. Offset the centre of each fan to the middle of the insole.
  const sole=rings[0],g=new THREE.BufferGeometry(),a=[side*sole[1],sole[0],(sole[3]+sole[4])/2],idx=[];
  for(let i=0;i<n;i++){
    const [x,y,z]=section(i,sole);a.push(side*x,y,z);
    const j=1+(i+1)%n;idx.push(0,side>0?i+1:j,side>0?j:i+1);
  }
  g.setAttribute('position',new THREE.Float32BufferAttribute(a,3));g.setIndex(idx);
  g.scale(.001,.001,.001);g.computeVertexNormals();k.add(g,BLACK,'rubber');

  const [h,cx,r,back,front]=rings[8],cz=(back+front)/2;
  const band=(y,extra)=>[h+y,cx,r+extra,back-extra,front+extra*1.3+Math.max(0,-y)*.57,1];
  // Webbing, contrast woven piping and a raised heel tab.
  loft([band(-25,5),band(-23,10),band(-1,8),band(3,4),band(3,-11)],BLACK);
  loft([band(-21,11),band(-15,11)],SUN);
  const box=(x,y,z,w,height,d,col,m='rubber')=>k.add(
    new THREE.BoxGeometry(w*.001,height*.001,d*.001).translate(side*x*.001,y*.001,z*.001),col,m);
  const bx=cx+r+10;
  box(cx,h-12,back-8,21,45,10,BLACK);
  box(cx,h+6,back-14,19,6,8,AQUA);
  box(bx,h-11,cz,12,35,45,0xd99644,'metal');
  box(bx+6,h-11,cz,5,24,33,BLACK);
  box(bx+9,h-11,cz,5,20,6,0xbbced0,'metal');
  if(!low){
    // The saddle runs over the instep and stops just short of the sole.
    for(const [l,b] of [[0,BLACK],[2,AQUA]]) {
      sheet(8,5,(i,j)=>{
        const row=rings[2+j],f=(i/8-.5)*(b===BLACK?.64:.15)+.5;
        return section(f*n*.5,[row[0],row[1],row[2]+3+l,row[3],row[4]+3+l,row[5]]);
      },b);
    }
    for(const y of [2,3,4]){
      // Raised transverse grips, each conforming to the changing instep.
      sheet(8,2,(i,j)=>{
        const [a,b]=[rings[y],rings[y+1]];
        const row=a.map((v,i)=>v+(b[i]-v)*(.45+j*.16));
        row[4]+=6+(j===1?4:0);row[2]+=4;
        return section(n*(.148+.204*i/8),row);
      },BLACK);
    }
    for(let j=0;j<5;j++)box(156,-14,18+21*j,female?105:138,6,8,SLATE);
  }

  // Cant the blade down from the foot pocket, then cup its edges and
  // scoop out the tip. The two propulsion rails extend past the centre.
  const root=female?160:165, half=female?72:90;
  const ts=low?[0,.23,.58,.9,.95,1]:[0,.12,.22,.38,.58,.76,.9,.95,1];
  const us=low?[-1,-.88,-.68,-.33,0,.33,.68,.88,1]:
    [-1,-.946,-.875,-.73,-.62,-.5,-.4,-.26,-.14,0,.14,.26,.4,.5,.62,.73,.875,.946,1];
  function blade(u,t,top) {
    const m=Math.abs(u),spread=Math.sin(1.76*t);
    const run=t-Math.pow(t,4)*(.20*Math.exp(-m*m*19)+.044*(1-m)+.07*Math.max(0,m-.87)/.13);
    const x=root+29*t+u*(half+(female?39:40)*spread-6*t**5);
    const y=5-178*run-136*run*run+14*m*m*spread;
    const z=(female?90:97)+(female?287:306)*run-119*run*run;
    const rail=m>.87?(.95-Math.abs(m-.93)*5)*(13-6*t):0;
    const ridge=!low&&m>.39&&m<.51?4*(1-t*.5):0;
    const d=(top?1:-1)*(8.7-5.5*t+rail+ridge);
    return [x,y+d*(.83-.63*run),z+d*(.41+.59*run)];
  }
  const end=ts.length-1,N=us.length-1;
  function stripe(first,last,start,stop,top,col){
    sheet(last-first,stop-start,(i,j)=>blade(us[first+i],ts[start+j],top),col,!top);
  }
  for(const top of [true,false]){
    for(let i=0;i<N;i++){
      const u=Math.abs((us[i]+us[i+1])*.5);
      const col=u>.95?BLACK:u>.85?SUN:u>.70?BLACK:u>.53?SLATE:u>.38?SUN:u>.22?BLACK:0x176572;
      if(!low&&u>.61&&u<.74) {
        // Open through-ports feed the underside of each power rail.
        stripe(i,i+1,0,2,top,col);
        stripe(i,i+1,4,end-2,top,col);
        if(top)for(const e of [0,1]){
          sheet(1,1,(a,b)=>blade(us[i+a],ts[2+2*e],!!b),BLACK,!e);
          sheet(1,2,(a,b)=>blade(us[i+e],ts[2+b],!!a),BLACK,!e);
        }
      } else stripe(i,i+1,0,end-2,top,col);
      stripe(i,i+1,end-2,end-1,top,u>.85?SUN:AQUA);
      stripe(i,i+1,end-1,end,top,BLACK);
    }
  }
  for(const edge of [0,1]){
    sheet(N,1,(i,j)=>blade(us[i],edge,!!j),BLACK,!!edge);
    sheet(1,end,(i,j)=>blade(edge?1:-1,ts[j],!!i),BLACK,!!edge);
  }
  for(const [color,{xyz,idx}] of parts) {
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    g.setIndex(idx);g.computeVertexNormals();
    k.add(g,color,'rubber');
  }
}
