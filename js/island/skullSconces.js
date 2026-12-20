// A matched pair of chandlers' fire baskets. The iron arms are socketed into
// the rock. Each bowl hangs from three lugs on a common shackle above the fire.
import * as THREE from 'three';

export function addSconces(emit,low=false){
  const V=THREE.Vector3, tau=2*Math.PI;
  const iron=0x42403c, black=0x282929, chain=0x655a4c, brass=0xc5904e;
  const bronze=0x835334, edge=0xa87645, patina=0x3b544e;
  const wrap=(n,fn)=>Array.from({length:n},(_,i)=>fn(tau*i/n,i));
  const parts=[];
  function surface(rows,c,k='bronze',wrapRows=false) {
    const index=[],p=[];
    const n=rows[0].length;
    for(const row of rows)for(const q of row)p.push(q.x,q.y,q.z);
    for(let j=0;j<rows.length-Number(!wrapRows);j++){
      const a=j*n,b=(j+1)%rows.length*n;
      for(let i=0;i<n;i++) {
        const next=(i+1)%n;
        if(rows[j+1]?.length===1)index.push(a+i,a+next,b);
        else index.push(a+i,a+next,b+i,b+i,a+next,b+next);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.setIndex(index);g.computeVertexNormals();
    parts.push([g,c,k]);
  }
  const radial=(a,y,r)=>new V(r*Math.sin(a),y,r*Math.cos(a));
  const turning=(n,profile,c,k)=>surface(profile.map(([y,r])=>r?
    wrap(n,a=>radial(a,y,r)):[new V(0,y,0)]),c,k);
  const block=(x,y,z,w,h,d,c,k='iron')=>{
    parts.push([new THREE.BoxGeometry(w,h,d).translate(x,y,z),c,k]);
  };
  const spindle=(x,y,z,r,d,c,k='iron')=>{
    parts.push([new THREE.CylinderGeometry(r,r,d,6).rotateX(Math.PI/2).translate(x,y,z),c,k]);
  };
  // A closed elliptical link. Each section follows the normal of the
  // ellipse rather than scaling the thickness with the length of the link.
  function link(centre,along,across,length,width,gauge,n,c){
    const normal=new V().crossVectors(along,across);
    surface(wrap(n,a=>{
      const point=centre.clone().addScaledVector(along,length*Math.cos(a)).addScaledVector(across,width*Math.sin(a));
      const out=along.clone().multiplyScalar(Math.cos(a)*width).addScaledVector(across,Math.sin(a)*length).normalize();
      return wrap(low?3:4,b=>point.clone().addScaledVector(out,gauge*Math.cos(b)).addScaledVector(normal,-gauge*Math.sin(b)));
    }),c,'iron',true);
  }

  // Heavy iron wall shoe with through pins, a braced arm and a collar.
  block(0,3.26,-1.082,.36,1.17,.20,iron);
  block(0,3.26,-.975,.27,1.10,.04,bronze,'bronze');
  for(const y of [2.81,3.74]) {
    for(const s of [-1,1])spindle(s*.106,y,-1.21,.042,.62,edge,'bronze');
  }
  block(0,3.738,-.506,.142,.137,1.29,iron);
  block(0,3.738,-.881,.202,.188,.139,edge,'bronze');
  block(0,3.738,.099,.172,.161,.071,bronze,'bronze');
  if(!low){
    block(0,3.786,-.345,.15,.021,.838,brass,'bronze');
    spindle(0,3.738,.14,.048,.061,brass,'bronze');
  }
  // A forged knee under the arm. The two ends enter the shoe and beam.
  const knee=low?[[2.94,-1.14],[3.42,-.76],[3.74,-.24]]:
    [[2.94,-1.14],[3.14,-.898],[3.34,-.82],[3.50,-.69],[3.603,-.51],[3.66,-.305],[3.74,-.24]];
  surface(knee.map(([y,z])=>[
    new V(-.043,y-.046,z+.042),new V(.043,y-.046,z+.042),
    new V(.043,y+.046,z-.042),new V(-.043,y+.046,z-.042)
  ]),iron,'iron');
  link(new V(0,3.609,0),new V(0,1,0),new V(1,0,0),.107,.094,.022,low?6:10,iron);

  // Cast cauldron, separately turned bands and a stepped drop finial.
  const N=low?10:18;
  turning(N,low?[[1.74,.085],[1.84,.29],[2.025,.441],[2.21,.495]]:
    [[1.74,.085],[1.801,.23],[1.87,.327],[1.954,.408],[2.035,.452],[2.14,.48],[2.21,.495]],bronze);
  turning(N,low?[[2.17,.481],[2.2,.518],[2.253,.512],[2.248,.426],[2.20,.403],[2.19,0]]:
    [[2.163,.477],[2.181,.509],[2.204,.514],[2.246,.514],[2.258,.494],[2.25,.426],[2.204,.409],[2.19,0]],edge);
  turning(low?6:10,low?[[1.55,.018],[1.66,.131],[1.76,.105]]:
    [[1.55,.018],[1.59,.066],[1.66,.118],[1.715,.074],[1.73,.135],[1.777,.159]],edge);
  surface([wrap(low?6:10,a=>radial(-a,1.55,.018)),[new V(0,1.545,0)]],edge);
  if(!low) {
    turning(N,[[2.019,.438],[2.059,.47],[2.154,.492],[2.171,.479]],patina);
    turning(N,[[1.852,.291],[1.87,.346],[1.899,.369]],brass);
  }

  // The two forward pendants frame the fire. The third balances the
  // cauldron at the back. Simplify just the link silhouettes on phones.
  for(const a of [Math.PI/3,Math.PI,-Math.PI/3]){
    const foot=radial(a,2.261,.50),head=radial(a,3.545,.048);
    const along=head.clone().sub(foot).normalize(), tangent=new V(Math.cos(a),0,-Math.sin(a));
    const cross=new V().crossVectors(along,tangent), span=head.distanceTo(foot);
    const band=(y,r,w)=>[radial(a-w,y,r),radial(a+w,y,r),radial(a+w,y,r-.051),radial(a-w,y,r-.051)];
    surface([band(1.87,.34,.095),band(1.961,.43,.086),band(2.051,.484,.079),
      band(2.232,.547,.086),band(2.296,.514,.07),[radial(a,2.306,.49)]],edge);
    const stud=radial(a,2.17,.529);
    parts.push([new THREE.OctahedronGeometry(.041).rotateY(a).translate(stud.x,stud.y,stud.z),brass,'bronze']);
    if(low){
      surface([foot,head].map(p=>wrap(5,t=>p.clone().addScaledVector(tangent,.023*Math.cos(t)).addScaledVector(cross,.023*Math.sin(t)))),chain,'iron');
    }else{
      const count=6;
      for(let j=0;j<count;j++){
        const centre=foot.clone().lerp(head,(j+.5)/count);
        link(centre,along,j%2?cross:tangent,span/count*.566,.053,.0165,8,j%2?iron:chain);
      }
    }
  }

  // Raised compass badge on a verdigris ground. Its face follows the
  // flare of the bowl, so the metal relief is legible from the path.
  const badge=(a,r,d)=>new V(r*Math.sin(a),2.028+.881*r*Math.cos(a)-.473*d,.453+.473*r*Math.cos(a)+.881*d);
  const disc=(profile,c)=>surface(profile.map(([r,d])=>r?
    wrap(low?8:16,a=>badge(-a,r,d)):[badge(0,0,d)]),c);
  disc([[.17,-.065],[.166,.031],[.143,.038]],brass);
  disc([[.145,.034],[0,.034]],patina);
  surface([wrap(16,(a,i)=>badge(-a,i%2?.042:i%4?.092:.143,.036)),[badge(0,0,.095)]],brass);

  // Slag over a recessed bed of glowing coals. Fire is supplied by the gate.
  turning(N,[[2.217,.415],[2.232,0]],0xdc4511,'ember');
  const stones=low?6:12;
  for(let i=0;i<stones;i++){
    const a=i*2.4, p=radial(a,2.22,.305*Math.sqrt((i+.5)/stones));
    const r=.098+.016*Math.cos(a*1.63);
    const g=new THREE.OctahedronGeometry(r,0).scale(1.12,.59,.92).rotateZ(.32*Math.sin(a)).rotateY(a).translate(p.x,p.y,p.z);
    parts.push([g,i%4?black:0xff7722,i%4?'iron':'ember']);
  }
  for(const [g,c,k] of parts){
    g.deleteAttribute('uv');
    emit(g.clone().translate(-5.63,0,9.17),c,k);
    emit(g.translate(5.63,0,9.17),c,k);
  }
}
