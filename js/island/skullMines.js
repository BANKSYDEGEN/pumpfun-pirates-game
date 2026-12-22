import * as THREE from 'three';
// Spine station, side (+1 east), length, bend, drop, chamber radii and ores.
const cuts=[
 ['Rust Hollow',23,1,14,2.7,2.3,5.5,5.9,'iron','iron'],
 ['White Grotto',45,-1,17,-3.4,3.4,5.1,6.5,'saltpeter','saltpeter'],
 ['Split Lode',73,1,19,4.1,3.3,6.8,5.5,'iron','saltpeter'],
 ['Black Anvil',96,-1,15,3.1,3.6,6.1,6.3,'gold','iron'],
 ['Lantern Deep',122,1,20,-4.6,4.3,6.7,6.8,'saltpeter','iron'],
 ['Gilt Vault',145,-1,12,-2.5,3.1,5.3,6.0,'gold','gold']
];
const up=([x,y,z],h)=>[x,y+h,z],mix=(p,q,t)=>p.map((x,i)=>x+(q[i]-x)*t);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
export function cutMines(spans,triangle,wall,lamps,gems){
  return cuts.map(([title,station,side,L,bend,drop,R,W,k1,k2],i)=>{
    const key='mine_'+(i+1);
    const p=spans[station-1],q=spans[station];
    const door=side>0?[p.b,p.d,q.d]:[p.a,p.c,q.c];
    p.open=q.open=side;
    const [a,o,b]=door,n=distance(a,b),dx=(b[0]-a[0])/n,dz=(b[2]-a[2])/n;
    // u runs into the chamber. v follows the main passage southward.
    const at=(u,v,h)=>[o[0]+side*dz*u+dx*v,o[1]+h,o[2]-side*dx*u+dz*v];
    const room=(u,v,h=0)=>at(L+R+u,bend+v,h-drop);
    const rows=[door],custom=[],obstacles=[],path=[o];
    const count=Math.ceil(L/1.55);
    for(let j=1;j<=count;j++){
      const t=j/count,u=L*t,e=t*t*(3-2*t),v=bend*e+.115*Math.sin(t*Math.PI*2)**3;
      const w=1.86+.18*Math.sin(t*Math.PI)+.08*Math.sin(3.1*u);
      const row=[-1,0,1].map(s=>at(u,v+s*w,-drop*e+s*(b[1]-a[1])*.5*Math.max(0,1-u/4)));
      const prev=rows.at(-1);
      for(const k of [0,1]){
        triangle(prev[k],row[k],row[k+1]);triangle(prev[k],row[k+1],prev[k+1]);
      }
      for(const k of [0,2])wall(prev[k],row[k]);
      rows.push(row);path.push(row[1]);
    }
    const end=rows.at(-1),center=room(0,0);
    const rim=[end[0],...[
      [-.87,-.61],[-.47,-.94],[.02,-1],[.55,-.93],[.91,-.64],
      [1,0],[.92,.67],[.58,.91],[.04,1],[-.54,.91],[-.88,.6]
    ].map(([u,v],j)=>room(u*R,v*W*(1+.045*Math.sin(i+3*j)))),end[2],end[1]];
    for(let j=0;j<rim.length;j++){
      const a=rim[j],b=rim[(j+1)%rim.length];
      triangle(center,a,b);
      if(j<rim.length-2)wall(a,b);
    }
    const crest=6.25+(i%3)*.47;
    const place=(list,p,r=0)=>{list.push(p);if(r)obstacles.push([p,r]);};
    const middle=rows[Math.round(count*.53)];
    place(lamps,mix(middle[1],middle[i%2?0:2],.69));
    place(lamps,room(R*.84,0));
    place(lamps,room(-R*.42,W*.76));
    place(gems,room(-R*.19,-W*.88),.72);
    place(gems,room(R*.43,W*.84),.62);
    const nodes=[k1,k2].map((kind,j)=>{
      const sign=j?1:-1,pos=room(R*.68,sign*W*.44);
      const stand=room(R*.68-1.98,sign*W*.44);
      obstacles.push([pos,1.31]);
      return {id:'skull_'+(i+1)+'_'+(j+1),kind,pos,stand,left:3};
    });
    const cart=room(-R*.23,(i%2?-1:1)*W*.54);
    obstacles.push([cart,1.29]);
    for(const j of [1,Math.floor(count*.52),count-1]){
      const row=rows[j];custom.push(row);
      for(const k of [0,2])obstacles.push([mix(row[1],row[k],.965),.46]);
    }
    path.push(center);
    return {key,title,station,side,rows,door,center,room,rim,crest,cart,nodes,custom,obstacles,path,R,W,index:i};
  });
}
export function insideMineProp(mines,x,y,z){
  for(const m of mines){
    if(Math.abs(z-m.center[2])>25||Math.abs(y-m.center[1])>8)continue;
    for(const [p,r] of m.obstacles)if(y>=p[1]-.75&&y<p[1]+2.65&&(p[0]-x)**2+(p[2]-z)**2<r*r)return true;
  }
  return false;
}
// Share the same sloping mesh with the walk surface and both rock jambs.
export function carveMine(m,low,bed,rock,roof,quad){
  const {rows,rim,center,crest}=m;
  const crown=up(center,crest);
  const cap=(p,j)=>up(p,j===0||j===rows.length-1?3.62:3.92+.14*Math.sin(2.43*j));
  function panel(a,b,p,q){
    const pa=mix(a,p,.52),pb=mix(b,q,.52);
    const push=t=>[t[0]+(t[0]-center[0])*.025,t[1],t[2]+(t[2]-center[2])*.025];
    const u=a===rim[0]?pa:push(pa),v=b===rim.at(-2)?pb:push(pb);
    quad(rock,a,b,v,u);quad(rock,u,v,q,p);
  }
  for(let j=1;j<rows.length;j++){
    const a=rows[j-1],b=rows[j];
    for(const k of [0,1]){
      quad(bed,up(a[k],.025),up(b[k],.025),up(b[k+1],.025),up(a[k+1],.025));
      const top=(row,i,s)=>s===1?cap(row[s],i):up(row[s],3.62);
      quad(roof,top(a,j-1,k),top(a,j-1,k+1),top(b,j,k+1),top(b,j,k));
    }
    for(const k of [0,2]){
      const side=(p,s)=>{
        const c=rows[s][1],h=s===0||s===rows.length-1?0:.09+.048*Math.cos(2.6*s);
        return [p[0]+(p[0]-c[0])*h,p[1]+1.68,p[2]+(p[2]-c[2])*h];
      };
      const p=a[k],q=b[k],u=side(p,j-1),v=side(q,j);
      quad(rock,p,q,v,u);quad(rock,u,v,up(q,3.62),up(p,3.62));
    }
  }
  const high=rim.map((p,j)=>up(p,j===0||j>=rim.length-2?3.62:4.15+.38*Math.sin(3.4*j+m.index)));
  const inner=high.map((p,j)=>up(mix(p,crown,.38),.55+.19*Math.cos(2.7*j)));
  for(let j=0;j<rim.length;j++){
    const k=(j+1)%rim.length;
    bed.push(...up(center,.025),...up(rim[j],.025),...up(rim[k],.025));
    if(j<rim.length-2)panel(rim[j],rim[k],high[j],high[k]);
    quad(roof,high[j],high[k],inner[k],inner[j]);
    roof.push(...inner[j],...inner[k],...crown);
  }
}

// All the beams, rail chairs and cart hardware go into the gallery batch.
const oreColors={iron:[0xb44828,0xef8150,0x903420],saltpeter:[0xa8cbda,0xefeddf,0xbdd9e2],gold:[0xffc332,0xd69015,0xffdf6a]};
const offset=(m,p,u,v,h)=>m.room(u,v,h).map((k,i)=>k-m.center[i]+p[i]);
export function dressMine(emit,m,low,faces){
  const wood=0x805232,oak=0x98613b,iron=0x575758;
  function beam(a,b,w,d,c=wood,s='wood'){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],L=Math.hypot(dx,dy,dz);
    const g=new THREE.BoxGeometry(w,d,L+.017)
      .rotateX(-Math.atan2(dy,Math.hypot(dx,dz))).rotateY(Math.atan2(dx,dz)).translate(...mix(a,b,.5));
    emit(g,c,s);
  }
  for(const row of m.custom){
    const top=k=>up(row[k],3.16);
    beam(top(0),top(2),.32,.31,oak);
    for(const k of [0,2]){
      const a=mix(row[1],row[k],.965),b=up(a,3.15);
      beam(up(a,-.05),b,.26,.28);
      beam(up(a,2.19),mix(b,top(1),.44),.17,.19,oak);
      for(const h of [.16,2.84])beam(up(a,h),up(a,h+.13),.29,.31,iron,'metal');
      if(!low)for(const h of [.22,2.91])emit(new THREE.IcosahedronGeometry(.055).translate(...up(mix(a,row[1],.085),h)),0xb1a27e,'metal');
    }
  }
  const rail=(row,k,d,h)=>up(mix(row[1],row[k],d/distance(row[1],row[k])),h);
  const track=m.rows.slice(2);
  track.push([m.room(-m.R+.95,-1.8),m.room(-m.R+.95,0),m.room(-m.R+.95,1.8)]);
  for(let i=0;i<track.length;i++){
    const a=track[i],b=track[i+1];
    beam(rail(a,0,.75,.043),rail(a,2,.75,.043),.19,.062,i%2?wood:oak);
    if(!b)break;
    for(const k of [0,2])beam(rail(a,k,.48,.097),rail(b,k,.48,.097),.06,.077,0x8b8170,'metal');
    if(!low){
      const mid=a.map((v,k)=>mix(v,b[k],.5));
      beam(rail(mid,0,.7,.043),rail(mid,2,.7,.043),.16,.058,wood);
    }
  }
  const P=(u,v,h)=>offset(m,m.cart,u,v,h);
  const side=m.room(0,1);
  const yaw=Math.atan2(side[0]-m.center[0],side[2]-m.center[2]);
  beam(P(-.79,0,.43),P(.79,0,.43),1.06,.17,wood);
  for(const s of [-1,1]){
    for(const u of [-.5,.5]){
      for(const [r,w,c] of [[.28,.12,0x5d5750],[.11,.18,0xb38349]]){
        emit(new THREE.CylinderGeometry(r,r,w,low?8:14).rotateX(Math.PI/2).rotateY(yaw)
          .translate(...P(u,s*.49,.31)),c,'metal');
      }
      beam(P(u,s*.52,.48),P(u,s*.64,1.28),.095,.07,iron,'metal');
    }
    for(let i=0;i<4;i++){
      const h=.58+i*.19,v=s*(.51+.03*i),x=s*(.75+.035*i);
      beam(P(-Math.abs(x),v,h),P(Math.abs(x),v,h),.078,.176,i%2?oak:wood);
      beam(P(x,-Math.abs(v),h),P(x,Math.abs(v),h),.085,.177,wood);
    }
    beam(P(-.9,s*.61,1.28),P(.9,s*.61,1.28),.105,.075,iron,'metal');
  }
  for(let i=0;i<(low?7:14);i++){
    const p=P(.48*Math.sin(i*4.7),.32*Math.cos(i*2),1.05+.13*Math.cos(i));
    emit(new THREE.DodecahedronGeometry(.29).rotateZ(i).translate(...p),i%4?0x514945:oreColors[m.nodes[i%2].kind][0]);
  }
  for(const n of m.nodes){
    const solids=[];
    faces.set(n,solids);
    const rock=(u,v,h,x,y,z,a,c)=>{
      const g=new THREE.DodecahedronGeometry(1,low?0:1)
        .scale(x,y,z).rotateX(a).rotateZ(.21).translate(...offset(m,n.pos,u,v,h));
      if(solids.length<4)solids.push(g.attributes.position);
      emit(g,c,'rock');
    };
    rock(.08,0,.49,1.03,1.03,.99,.27,0x685952);
    rock(.18,.12,1.13,.8,.98,.79,.8,0x514944);
    rock(.02,-.69,.24,.62,.71,.54,-.43,0x5b5552);
    rock(.21,.74,.21,.58,.62,.59,.4,0x77716b);
    if(!low)for(let k=0;k<10;k++){
      const a=k*2.4,r=1.04+.06*Math.cos(k);
      rock(Math.sin(a)*r,Math.cos(a)*r,.075,.19,.16,.15,a,0x70655e);
    }
  }
}
// Three equally sized groups. Draw one less per successful gather.
export function emitOre(emit,m,n,low,faces){
  // Cast into the actual outcrop once during construction. Every facet
  // intersects its host rock even when the coarse rock shape is loaded.
  const colors=oreColors[n.kind],count=low?9:16;
  const a=new THREE.Vector3(),b=a.clone(),c=a.clone(),hit=a.clone(),point=a.clone();
  const forward=new THREE.Vector3(...m.room(1,0)).sub(new THREE.Vector3(...m.center)).normalize();
  const yaw=Math.atan2(forward.x,forward.z),ray=new THREE.Ray(new THREE.Vector3(),forward);
  for(let j=0;j<3;j++)for(let i=0;i<count;i++){
    const t=i/(count-1),p=j+t,ang=p*12.7+m.index;
    const h=.33+.421*p+.065*Math.sin(ang),v=(p-1.5)*.26+.13*Math.sin(p*5)+.094*Math.cos(ang);
    ray.origin.set(...offset(m,n.pos,-2,v,h));
    let d=Infinity;
    for(const pos of faces)for(let k=0;k<pos.count;k+=3){
      a.fromBufferAttribute(pos,k);b.fromBufferAttribute(pos,k+1);c.fromBufferAttribute(pos,k+2);
      if(ray.intersectTriangle(a,b,c,false,hit)){
        const dist=hit.distanceToSquared(ray.origin);
        if(dist<d){d=dist;point.copy(hit)}
      }
    }
    if(!Number.isFinite(d))throw Error('Missing ore surface at '+n.id);
    const r=.083+.038*Math.cos(2.79*i+j);
    const g=n.kind==='saltpeter'?new THREE.OctahedronGeometry(r):new THREE.IcosahedronGeometry(r);
    g.scale(.79,n.kind==='saltpeter'?1.75:1.4,.84).rotateZ(.75*Math.cos(ang)).rotateY(yaw)
     .translate(point.x,point.y,point.z);
    emit(g,colors[(i+j)%3],i%4===2?'metal':'gem');
  }
}
