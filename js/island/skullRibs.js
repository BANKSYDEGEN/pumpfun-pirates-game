import * as THREE from 'three';

// A pair of braced frames built from salvaged ship knees. The spring line
// sits above the player. Each sill fits inside its own .94 m foundation.
export function addRibs(emit,low=false) {
  const V=THREE.Vector3, {sin,cos,PI,cosh}=Math;
  const iron=0x354145, patina=0x50605b, stud=0xbb8755;
  const rope=0xb08a5d, hawser=0x96744d;
  const stations=[1.5,-5.98], foot=5.85, spring=2.62;
  const timbers=[0x765039,0x694530,0x5f412e,0x6e4934];
  const chamfer=[[1,.77],[.76,1],[-.76,1],[-1,.77],
    [-1,-.77],[-.76,-1],[.76,-1],[1,-.77]];
  const square=[[1,1],[-1,1],[-1,-1],[1,-1]];
  // Each section describes centre, roll, half-width and half-depth.
  // Split the long edges for a sharp bevel but share normals along the bend.
  function sweep(rows,color,kind='wood',bevel=!low) {
    const contour=bevel?chamfer:square, n=contour.length;
    const v=[],ix=[];
    const point=([x,y,z,a,w,d],i)=>{
      const [u,b]=contour[i%n];
      return [x+cos(a)*w*u,y+sin(a)*w*u,z+d*b];
    };
    for(let i=0;i<n;i++)for(let j=0;j<rows.length;j++) {
      const a=v.length/3;
      v.push(...point(rows[j],i),...point(rows[j],i+1));
      if(j)ix.push(a-2,a,a-1,a-1,a,a+1);
    }
    for(const end of [false,true]) {
      const base=v.length/3, row=rows[end?rows.length-1:0];
      for(let i=0;i<n;i++)v.push(...point(row,i));
      for(let i=1;i<n-1;i++)ix.push(base,base+i+(end?1:0),base+i+(end?0:1));
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
    g.setIndex(ix); g.computeVertexNormals(); emit(g,color,kind);
  }
  function spike(x,y,z,r,len,front,color) {
    const g=new THREE.CylinderGeometry(.86*r,r,len,low?4:6,1,true);
    const cap=new THREE.CircleGeometry(.86*r,low?4:6);
    g.rotateX(front*PI/2).translate(x,y,z);
    if(front<0)cap.rotateY(PI);
    cap.translate(x,y,z+front*len*.5);
    emit(g,color,'metal');emit(cap,color,'metal');
  }
  function tube(points,r,n,color=rope,sides=low?4:5) {
    const curve=new THREE.CatmullRomCurve3(points,false,'centripetal');
    emit(new THREE.TubeGeometry(curve,n,r,sides,false),color,'rope');
  }
  // Solve a(cosh(span / 2a) - 1) = sag for a hanging line with level ends.
  function hanging(from,to,sag,r,color) {
    const ratio=2*sag/from.distanceTo(to), points=[];
    let k=2*ratio;
    for(let i=0;i<4;i++) k-=(cosh(k)-1-k*ratio)/(Math.sinh(k)-ratio);
    for(let i=0;i<=10;i++) {
      const t=i*.1, p=from.clone().lerp(to,t);
      p.y-=sag*(cosh(k)-cosh((2*t-1)*k))/(cosh(k)-1);
      points.push(p);
    }
    tube(points,r,low?8:16,color);
  }
  // The eye is forged through a bolt along Z. A bitter end passes through
  // its bottom and disappears into the ferrule on the back of the timber.
  function eye(x,y,z,front) {
    spike(x,y,z+front*.325,.06,.105,front,iron);
    emit(new THREE.TorusGeometry(.087,.020,low?3:4,low?7:8)
      .rotateY(PI/2).translate(x,y-.07,z+front*.364),stud,'metal');
    return new V(x,y-.141,z+front*.373);
  }
  function bend(s,z,a,w=.245,d=.28) {
    return [s*(2.55+3.30*cos(a)),spring+4.00*sin(a),z,s*a,w,d];
  }
  const tieAngle=.553, ropeEnds=[[],[]];
  for(let j=0;j<2;j++) {
    const z=stations[j], inward=j?1:-1;
    const top=x=>[x,6.78,z,-PI/2,.247,.255];
    // The end grain runs back into solid rock on each side.
    sweep([top(-6.77),top(6.77)],timbers[2-j]);
    const over=[];
    for(const side of [-1,1]){
      const id=2*j+(side>0?1:0), x=side*foot;
      const section=(y,w,d,s=0)=>[x+s,y,z,0,w,d];
      const off=side*(j?.018:-.019);
      sweep([section(.014,.457,.449),section(.10,.463,.452),section(.52,.410,.413,off),
        section(.59,.359,.37,off)],id%3===0?0x666761:0x746f62,'rock',true);
      sweep([section(.532,.447,.451),section(.64,.444,.443),section(.685,.379,.382)],
        0x8b806c,'rock',true);
      // A single bent profile keeps the arch and the upright firmly joined.
      const curve=[section(.646,.272,.295),section(1.36,.244,.282),section(2.03,.244,.282)];
      const steps=low?6:11;
      for(let i=0;i<=steps;i++)curve.push(bend(side,z,i*PI/(2*steps)));
      sweep(curve,timbers[id]);
      // Short outer struts transfer the ends of the ceiling tie to the knees.
      sweep([section(spring,.178,.204),section(5.20,.168,.186,side*.167),
        section(6.66,.195,.19,side*.113)],timbers[(id+1)%4]);
      sweep([[side*5.98,5.31,z,side*.71,.133,.158],
        [side*4.71,6.66,z,side*.71,.145,.161]],0x65412d);
      for(const [h,b,w] of [[.81,.105,.286],[2.48,.09,.268],[5.35,.076,.213]]) {
        const dx=h>4?side*.156:0, depth=h<1?.312:h>4?.209:.302;
        sweep([section(h-b,w,depth,dx),section(h+b,w,depth,dx)],iron,'metal');
        if(!low||h<3)spike(x+dx,h,z+depth,.046,.039,1,stud);
        if(!low)spike(x+dx,h,z-depth,.044,.033,-1,stud);
      }
      for(const a of [tieAngle,1.13]) {
        sweep([bend(side,z,a-.026,.268,.301),bend(side,z,a+.026,.268,.301)],patina,'metal');
        const [cx,cy]=bend(side,z,a);
        if(a===tieAngle)ropeEnds[side>0?1:0].push(eye(cx,cy,z,inward));
        if(a!==tieAngle||(!low&&inward<0))spike(cx,cy,z+.306,.043,.039,1,stud);
        if(!low&&a!==tieAngle)spike(cx,cy,z-.306,.04,.039,-1,stud);
      }
      // Wrap the lashing around the chamfered timber rather than a circle
      // that would either cut the corners or stand away from the faces.
      const wrapY=1.54+.079*((id*7)%4);
      for(let k=0;k<(low?2:3);k++) {
        const pts=[];
        for(let i=0;i<=8;i++) {
          const [u,b]=chamfer[i%8];
          pts.push(new V(x+u*.261,wrapY+.055*k+.017*u,z+b*.301));
        }
        tube(pts,.032,low?9:12,k===1?hawser:rope,low?3:4);
      }
      if(!low) {
        tube([new V(x-.052,wrapY-.004,z+.305),new V(x-.028,wrapY+.079,z+.35),
          new V(x+.016,wrapY+.137,z+.305),new V(x+.061,wrapY+.087,z+.339),
          new V(x+.058,wrapY-.04,z+.324),new V(x+.078,wrapY-.25-.041*id,z+.289)],.026,8,hawser);
      }
      const hook=side*3.48;
      const bandAt=x=>[x,6.74,z,-PI/2,.299,.296];
      sweep([bandAt(hook-.083),bandAt(hook+.083)],iron,'metal');
      over.push(eye(hook,6.67,z,1));
    }
    hanging(over[0],over[1],j?.414:.53,.033,hawser);
  }
  for(let s=0;s<2;s++) {
    const [a,b]=ropeEnds[s];
    hanging(a,b,s?1.155:.76,.038,rope);
    if(!low&&s===0)hanging(a,b,1.322,.025,hawser);
  }
}
