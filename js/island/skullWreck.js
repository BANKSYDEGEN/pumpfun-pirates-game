// Buried stern of the wreck. Heights are relative to the cave's sloping bed.
// The centre of the transom bows out towards the tunnel, with a list to port.
import * as THREE from 'three';
import { skullTunnelFloor as floor } from './skullCaveArt.js';

export function addWreck(emit, low = false) {
  const PI=Math.PI, v=(x,h,z)=>new THREE.Vector3(x,floor(z)+h,z);
  const p=(x,h,d=0)=>v(x,h+.094*x,-41.12+.14*(h-1.5)-.089*x*x+d);
  const oak=0x70402a, tar=0x291d1a, iron=0x393539, brass=0xc49146, gilt=0xf1cd78;
  const grain=[0x62331f,0x8e5433,0x75452d,0x925a3b,0x6a3b27];
  const paint=[0x264449,0x294e50,0x31484a,0x284245,0x203b3e];
  const groups=new Map();
  function face(c,k,a,b,f,g) {
    const id=k+c;
    if(!groups.has(id)) groups.set(id,{c,k,verts:[]});
    const verts=groups.get(id).verts;
    for(const t of g?[a,b,f,a,f,g]:[a,b,f]) verts.push(t.x,t.y,t.z);
  }
  function spar(a,b,w,t,c=oak,k='wood') {
    const m=b.clone().lerp(a,.5), dir=b.clone().sub(a);
    const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.clone().normalize());
    const g=new THREE.BoxGeometry(w,dir.length(),t);
    emit(g.deleteAttribute('uv').applyQuaternion(q).translate(m.x,m.y,m.z),c,k);
  }
  // All trim and glazing follow the curvature of the actual planking.
  function ribbon(points,d,width,c,k='wood',depth=0) {
    const section=points.map(([x,h],i)=>{
      const a=points[Math.max(0,i-1)], b=points[Math.min(points.length-1,i+1)];
      const scale=width*.5/Math.hypot(b[1]-a[1],b[0]-a[0]);
      const dx=(a[1]-b[1])*scale, dh=(b[0]-a[0])*scale;
      return [p(x-dx,h-dh,d),p(x+dx,h+dh,d),p(x-dx,h-dh,d-depth),p(x+dx,h+dh,d-depth)];
    });
    for(let i=1;i<section.length;i++) {
      const [a,b,e,f]=section[i-1],[g,h,j,l]=section[i];
      face(c,k,a,g,h,b);
      if(depth) {face(c,k,b,h,l,f); face(c,k,e,j,g,a);}
    }
  }
  const count=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i));
  const sweep=x=>.019*x*x;
  const breadth=h=>2.16+.93*(1-Math.exp(-1.56*(h+.23)))+.085*h;
  function wale(span,h,w,d,c,k='wood',rise=0) {
    ribbon(count(low?8:16,f=>{
      const x=span*(2*f-1);
      return [x,h+sweep(x)+rise*Math.pow(1-Math.abs(x)/span,2)];
    }),d,w,c,k,low?0:Math.min(.19,d+.015));
  }
  // Each course returns around the corner into a flared quarter and disappears
  // into the rock. Open seams are backed by a continuous dark caulking surface.
  const rows=low?11:17, span=low?8:14;
  function plank(h,u,d) {
    const x=breadth(h)*u; return p(x,h+sweep(x),d);
  }
  for(let i=0;i<rows;i++){
    const a=2.75*i/rows-.265,b=2.75*(i+1)/rows-.265;
    const coat=a>.91?paint:grain;
    for(let j=0;j<span;j++){
      const s=2*j/span-1,t=2*(j+1)/span-1;
      const c=coat[(i*3+Math.floor((j+i%4)/5))%5];
      const A=plank(a,s,0),B=plank(a,t,0),C=plank(b,t,0),D=plank(b,s,0);
      const E=plank(b-.009,t,.007),F=plank(b-.009,s,.007);
      face(c,'wood',A,B,E,F);
      face(tar,'wood',F,E,C,D);
      if(!low && (i*3+j)%3===0){
        const M=A.clone().lerp(F,.49),N=B.clone().lerp(E,.44);
        M.z+=.007; N.z+=.007;
        face(tar,'wood',M,N,M.clone().setY(M.y+.009));
      }
    }
    for(const side of [-1,1]){
      const heel=h=>{
        const x=side*(breadth(h)+.72);
        return v(x,h+.094*x+sweep(x),-44.29);
      };
      const A=plank(a,side,0),B=heel(a),C=heel(b),D=plank(b,side,0);
      face(coat[i%5],'wood',A,B,C,D);
      if(!low) spar(D,C,.023,.025,tar);
    }
  }
  // Cap the quarterdeck all the way back to the rock, closing the silhouette
  // from high and oblique camera angles.
  for(let i=0;i<span;i++){
    const a=i*2/span-1,b=(i+1)*2/span-1;
    const back=u=>{
      const x=u*(breadth(2.485)+.72);
      return v(x,2.485+.094*x+sweep(x),-44.29);
    };
    face(grain[i%5],'wood',plank(2.485,a,0),plank(2.485,b,0),back(b),back(a));
  }
  for(const side of [-1,1]){
    const points=count(low?4:7,t=>{
      const y=2.55*t-.18,x=side*breadth(y);return [x,y+sweep(x)];
    });
    ribbon(points,.102,.235,tar,'wood',.19);
    ribbon(points,.122,.068,brass,'gold');
    for(const x of [1.18,2.12,2.64]) {
      const post=side*x;
      const rib=[[post*.72,-.21],[post*.9,.32+sweep(post)],[post,1.09+sweep(post)]];
      ribbon(rib,.07,.14,oak,'wood',.095);
      if(!low) ribbon(rib,.078,.027,0x9c6842);
    }
    for(const x of [.545,1.635,2.75]){
      const j=side*x,s=sweep(x);
      ribbon([[j,1+s],[j,2.36+s]],.095,.132,tar,'wood',.117);
      ribbon([[j,1.09+s],[j,2.24+s]],.102,.051,brass,'gold');
      if(!low) for(const h of [1.11,2.18]) {
        ribbon([[j-.106,h+s],[j+.106,h+s]],.135,.065,gilt,'gold',.071);
      }
    }
  }
  // Gallery, double mouldings and a broken rudder with wrought pintles.
  wale(2.93,.65,.105,.089,tar);
  wale(3.145,1.015,.182,.174,tar);
  wale(3.15,1.065,.045,.19,gilt,'gold');
  wale(3.156,.963,.042,.19,brass,'gold');
  wale(3.27,2.35,.218,.165,tar,'wood',.20);
  wale(3.29,2.393,.062,.179,brass,'gold',.20);
  wale(3.23,2.264,.037,.175,gilt,'gold',.20);
  spar(p(0,-.27,.22),p(.025,1.0,.17),.34,.41,tar);
  spar(p(-.13,-.19,.29),p(.012,.92,.305),.163,.21,oak);
  for(const h of [.24,.735]) {
    spar(p(-.183,h,.408),p(.193,h,.408),.105,.05,iron,'metal');
    for(const side of [-1,1]) {
      ribbon([[side*.17,h],[side*.86,h+.047]],.112,.093,iron,'metal',low?0:.049);
      if(!low) for(const x of [.4,.74]) {
        const a=p(side*x,h+.02,.13);
        emit(new THREE.IcosahedronGeometry(.028).deleteAttribute('uv').translate(a.x,a.y,a.z),brass,'gold');
      }
    }
  }
  // Fanlights, bronze bezels, and narrow dark dividers over inset amber glass.
  for(let i=-2;i<=2;i++){
    const x=1.09*i,b=1.185+sweep(x),h=b+.603;
    const arch=r=>[[x+r,b],...count(low?6:10,t=>[x+r*Math.cos(PI*t),h+.81*r*Math.sin(PI*t)]),[x-r,b]];
    const glass=arch(.369);
    for(let j=1;j<glass.length;j++) {
      face(i===-2?0xe88a35:0xffb858,'ember',p(x,b,.049),p(...glass[j-1],.049),p(...glass[j],.049));
    }
    ribbon(arch(.412),.071,.135,tar,'wood',low?0:.076);
    ribbon(arch(.421),.089,.061,brass,'gold');
    if(!low) ribbon(arch(.376),.076,.021,gilt,'gold');
    for(const dx of [-.122,.122]) {
      ribbon([[x+dx,b],[x+dx,h+.283]],.069,.038,tar);
    }
    for(const dy of [.28,.595]) {
      ribbon([[x-.377,b+dy],[x,b+dy],[x+.377,b+dy]],.078,.041,tar);
    }
    for(const side of [-1,1]) ribbon([[x,h],[x+side*.276,h+.215]],.08,.029,tar);
    ribbon([[x-.47,b],[x,b],[x+.47,b]],.121,.09,brass,'gold',low?0:.13);
  }

  // Upper rail sheared away above the outer gallery. Split planks project
  // into the cave at uneven angles, revealing the old rib behind them.
  for(const side of [-1,1]){
    const countPosts=side<0?6:4;
    for(let i=0;i<countPosts;i++) {
      const x=side*(.51+i*.38),y=2.43+sweep(x)+.095/(x*x+.3);
      const tilt=side*(.048+(i===countPosts-1?.098:0));
      spar(p(x,y-.065,.048),p(x+tilt,y+.353,.048),.098,.115,oak);
      if(!low) spar(p(x,y+.054,.054),p(x+tilt*.6,y+.128,.054),.151,.151,brass,'gold');
    }
    const points=count(low?4:9,t=>{
      const x=side*(.22+(countPosts*.38+.14)*t);
      return [x,2.783+sweep(x)+.095/(x*x+.3)];
    });
    ribbon(points,.097,.117,tar,'wood',.165);
    ribbon(points,.108,.041,brass,'gold');
    // The carved volutes grow from the centre plaque into the quarter arches.
    const scroll=[[.27,2.58],[.56,2.49],[.9,2.39],[1.23,2.37],[1.46,2.46],
      [1.48,2.57],[1.374,2.614],[1.279,2.56],[1.344,2.496]];
    ribbon(scroll.map(([x,y])=>[side*x,y]),.206,.058,gilt,'gold',low?0:.048);
    for(let i=0;i<5;i++){
      const x=side*(2.79+i*.022),y=1.14+.209*i+sweep(x);
      const A=p(x,y,.103),B=p(x,y+.185,.103);
      const len=.72+.27*Math.cos(2*i+side),lift=.29*Math.sin(3+i*.65+side);
      const point=(t,h)=>p(x+side*t,y+h+t*lift,.103+t*(.67+.25*Math.cos(i+side)));
      const D=point(len,0),E=point(len-.235,.069);
      const F=point(len-.136,.184),G=point(len-.008,.129);
      face(grain[i],'wood',A,D,E,B);
      face(grain[i],'wood',B,E,F);
      face(0xb78556,'wood',E,G,F);
      const behind=q=>q.clone().setZ(q.z-.065);
      face(0x9f6b43,'wood',A,behind(A),behind(D),D);
      face(tar,'wood',B,behind(B),behind(F),F);
      if(!low){
        face(0xc18b5c,'wood',D,behind(D),behind(E),E);
        face(0xab6f3a,'wood',E,behind(E),behind(G),G);
        face(tar,'wood',G,behind(G),behind(F),F);
      }
    }
  }
  // Eight-pointed mariner's compass with alternating relief facets.
  const polar=(t,r,d)=>p(r*Math.cos(t),2.695+r*Math.sin(t),d);
  const segments=low?16:32;
  for(let i=0;i<segments;i++){
    const t=2*PI*i/segments,a=2*PI*(i+1)/segments;
    face(tar,'wood',polar(t,.427,.069),polar(a,.427,.069),polar(a,.427,.228),polar(t,.427,.228));
    face(brass,'gold',polar(t,.427,.228),polar(a,.427,.228),polar(a,.376,.255),polar(t,.376,.255));
    face(0x15373a,'wood',polar(t,.376,.255),polar(a,.376,.255),p(0,2.695,.255));
  }
  for(let i=0;i<8;i++){
    const t=i*PI/4,tip=polar(t,i%2?.308:.45,.282),center=p(0,2.695,.406);
    face(gilt,'gold',tip,polar(t+PI/8,.128,.269),center);
    face(0xaa692e,'gold',center,polar(t-PI/8,.128,.269),tip);
  }
  // Cables hang under their own weight and disappear into the sediment.
  function cable(points,r=.028) {
    const path=new THREE.CatmullRomCurve3(points.map(args=>p(...args)));
    emit(new THREE.TubeGeometry(path,low?9:18,r,low?4:6,false).deleteAttribute('uv'),0x987045,'rope');
  }
  cable([[-2.52,2.97,.1],[-2.4,2.38,.23],[-1.68,1.66,.236],[-.84,1.67,.21],[-.55,2.44,.196]]);
  cable([[-2.52,2.97,.1],[-2.79,2.47,.26],[-2.85,1.015,.47],[-2.4,.37,.82],[-2.1,-.05,1.21]],.039);
  cable([[1.38,2.903,.129],[1.62,2.24,.21],[2.64,1.05,.32],[2.898,.18,.95],[2.97,-.36,1.185]],.032);
  if(!low) cable([[1.38,2.904,.127],[1.81,2.239,.21],[2.48,1.901,.243],[2.85,1.674,.32]],.021);
  for(const side of [-1,1]) for(let i=0;i<(low?6:15);i++){
    const t=i*5.13+side,x=side*(1.24+2.56*Math.abs(Math.sin(t))),z=-41.84+.93*Math.sin(i*1.71);
    const s=(i<6?.29:.126)*(.84+.54*Math.cos(t*1.33));
    const rock=(i<6?new THREE.DodecahedronGeometry(s):new THREE.IcosahedronGeometry(s))
      .scale(1.31,1+.59*Math.cos(t),.91);
    emit(rock.deleteAttribute('uv').rotateY(t).translate(x,floor(z)+s*.32,z),[0x6f6658,0x68675d,0x4b514e][i%3],'rock');
  }
  for(const {c,k,verts} of groups.values()){
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
    geo.computeVertexNormals();
    emit(geo,c,k);
  }
}
