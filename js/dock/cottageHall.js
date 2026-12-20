// Land residence. Everything is cut in room-local metres with the front
// door towards +Z. Keeping helpers local avoids cross-visit GPU ownership.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const {sin,cos,PI,abs,hypot}=Math, tau=2*PI;
export function cottageKit(g,low) {
  const parts=new Map();
  const piece=(id,fn)=>{
    if(!parts.has(id))parts.set(id,fn());
    return parts.get(id);
  };
  function geo(mat,geometry,x=0,y=0,z=0,ry=0,rx=0,rz=0) {
    const mesh=new T.Mesh(geometry,mat);
    mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,rz,'YXZ');
    g.add(mesh);return mesh;
  }
  function box(mat,x,y,z,w,h,d,ry=0,rx=0,rz=0) {
    const o=geo(mat,piece('cube',()=>new T.BoxGeometry()),x,y,z,ry,rx,rz);
    o.scale.set(w,h,d);return o;
  }
  function orb(mat,x,y,z,a,b=a,c=a) {
    const o=geo(mat,piece('orb',()=>new T.SphereGeometry(1,low?6:10,low?4:7)),x,y,z);
    o.scale.set(a,b,c);return o;
  }
  function cyl(mat,x,y,z,rt,rb,h,n=12,ry=0,rx=0,rz=0) {
    const max=Math.max(rt,rb);
    const o=geo(mat,piece([rt/max,rb/max,n].join(':'),()=>new T.CylinderGeometry(rt/max,rb/max,1,n)),x,y,z,ry,rx,rz);
    o.scale.set(max,h,max);return o;
  }
  const axis=new T.Vector3(0,1,0);
  function bar(mat,a,b,r,n=8) {
    const delta=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a));
    const o=cyl(mat,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,r,r,delta.length(),n);
    o.quaternion.setFromUnitVectors(axis,delta.normalize());return o;
  }
  function torus(mat,x,y,z,r,s,rx=0,ry=0,rz=0,n=24) {
    return geo(mat,new T.TorusGeometry(r,s,low?4:6,n),x,y,z,ry,rx,rz);
  }
  return {geo,box,orb,cyl,bar,torus};
}

// One draw per static finish. Never bake the position of the fire, a light,
// the player's wall map, a named gameplay anchor or an Ultra linen panel.
const separate=new Set(['hs-flame','hs-ember','hs-blanket','hs-blanket-trim','hs-pillow','hs-sheet']);
export function finishCottage(group) {
  const bins=new Map();
  for(const o of group.children) {
    if(!o.isMesh || o.name || o.material.transparent || separate.has(o.material.userData.key)) continue;
    const key=o.material;
    if(!bins.has(key))bins.set(key,[]);
    bins.get(key).push(o);
  }
  for(const [m,items] of bins) {
    if(items.length<2)continue;
    const shapes=items.map(o=>{
      o.updateMatrix();
      let geo=o.geometry.clone();
      if(!geo.attributes.normal)geo.computeVertexNormals();
      if(!geo.attributes.uv)geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(geo.attributes.position.count*2),2));
      if(!geo.index)geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i));
      geo.applyMatrix4(o.matrix);
      return geo;
    });
    const merged=mergeGeometries(shapes,false);
    if(!merged)continue;
    for(const o of items)group.remove(o);
    const batch=new T.Mesh(merged,m);
    batch.name='residence_'+m.userData.key;
    group.add(batch);
  }
}

// Parametric arch, swept fanlight, tied linen and actual three-dimensional
// mouldings. Plane UVs run continuously across the curve of the opening.
function opening(kit,x,z,yaw,width,y0,y1,crown,glass,door=false) {
  const {g,m,low}=kit, local=new T.Group(), {box,geo,bar,orb,torus}=cottageKit(local,low);
  const r=width/2,n=low?12:24;
  const pt=(u,v,d)=>[u,v,d];
  const arc=(a,p=0,d=.19)=>pt((r+p)*cos(a),y1+(crown+p)*sin(a),d);
  const face=new T.Shape();
  face.moveTo(-r,y0);face.lineTo(r,y0);
  for(let i=0;i<=n;i++)face.lineTo(...arc(i*PI/n).slice(0,2));
  face.closePath();
  const cut=new T.ShapeGeometry(face),pos=cut.attributes.position;
  for(let i=0;i<pos.count;i++)cut.attributes.uv.setXY(i,.5+pos.getX(i)/width,(pos.getY(i)-y0)/(y1+crown-y0));
  geo(glass,cut,0,0,.142);
  function mould(mat,p,w,d) {
    const q=[],uv=[],idx=[];
    for(let i=0;i<=n;i++) {
      for(const dr of [p,p+w]) { q.push(...arc(PI*i/n,dr,d));uv.push(i/n,(dr-p)/w); }
      const j=2*i;if(i)idx.push(j-2,j-1,j,j,j-1,j+1);
    }
    const shape=new T.BufferGeometry();
    shape.setAttribute('position',new T.Float32BufferAttribute(q,3));
    shape.setAttribute('uv',new T.Float32BufferAttribute(uv,2));shape.setIndex(idx);
    shape.computeVertexNormals();geo(mat,shape);
    for(const s of [-1,1])box(mat,s*(r+p+w/2),(y0+y1)/2,d-.05,w,y1-y0,.10);
  }
  mould(m.timber,-.028,.17,.195);
  mould(m.woodL,.008,.085,.221);
  mould(m.gold,-.015,.024,.238);
  mould(m.brass,.105,.019,.224);
  box(m.woodD,0,y1,.187,width,.08,.093);
  box(m.brass,0,y1+.013,.238,width+.055,.014,.012);
  for(let i=1;i<8;i++)bar(m.woodL,[0,y1,.184],arc(i*PI/8,0,.184),.017,5);
  orb(m.gold,0,y1,.221,.078,.078,.031);
  if(door) {
    for(let i=-4;i<=4;i++)box(m.wood,i*width/9,(y0+y1)/2,.167,width/9-.009,y1-y0-.02,.042);
    for(const s of [-1,1]){
      for(const y of [.54,1.9]) {
        box(m.iron,s*.54,y,.212,.57,.072,.045);
        for(let j=0;j<3;j++)orb(m.brass,s*(.35+j*.2),y,.243,.021);
        box(m.iron,s*.24,y,.212,.102,.102,.042,0,0,PI/4);
      }
      box(m.iron,s*.84,1.3,.207,.046,2.26,.032);
    }
    box(m.gold,.34,1.33,.232,.19,.25,.052,0,0,PI/4);
    orb(m.brass,.34,1.34,.282,.079);
    torus(m.gold,.34,1.22,.308,.117,.021);
  } else {
    for(let j=-1;j<=1;j++)box(m.woodD,j*width*.25,(y0+y1)*.5,.178,.036,y1-y0,.047);
    box(m.woodD,0,(y0+y1)*.5,.179,width,.038,.047);
    box(m.woodD,0,y0-.045,.191,width+.44,.102,.34);
    box(m.brass,0,y0-.085,.341,width+.45,.018,.035);
    // Linen held open by a double brass tie. The hem and piping are
    // continuous along the same contour, even at reduced detail.
    for(const s of [-1,1]) {
      const fabric=(u,t)=>{
        const wave=.5+.5*cos(u*PI*8);
        const size=.095+.245*(1-Math.exp(-17*(t-.36)**2))+.09*t;
        return [s*(r+.105-u*size+.032*sin(t*PI*2)),y0-.23+(y1+crown-y0+.04)*t-.043*(1-wave)*(1-t),
          .296+.077*wave+.055*sin(t*PI*3)+.017*cos(PI*2*t+u*5)];
      };
      const a=[],uv=[],idx=[], nx=low?10:20, ny=low?9:17;
      for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
        a.push(...fabric(i/nx,j/ny));uv.push(i/nx,j/ny);
        if(i&&j){const k=j*(nx+1)+i;idx.push(k-nx-2,k-nx-1,k,k-nx-2,k,k-1);}
      }
      const gauze=new T.BufferGeometry();
      gauze.setAttribute('position',new T.Float32BufferAttribute(a,3));gauze.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      gauze.setIndex(idx);gauze.computeVertexNormals();geo(m.curtain,gauze);
      for(let i=0;i<ny;i++)bar(m.gold,fabric(1,i/ny),fabric(1,(i+1)/ny),.012,4);
      const y=fabric(.5,.36)[1];
      for(const d of [0,.041])bar(m.gold,[s*(r-.013),y+d,.358],[s*(r+.12),y+.04+d,.304],.022);
      if(!low){
        bar(m.brass,[s*r,y,.358],[s*(r-.08),y-.17,.366],.009);
        orb(m.gold,s*(r-.08),y-.17,.366,.028);
        box(m.gold,s*(r-.08),y-.239,.366,.051,.118,.041);
      }
    }
  }
  // Bake only the local frame into room coordinates.
  local.rotation.y=yaw; local.position.set(x,0,z);local.updateMatrix();
  for(const o of [...local.children]) { o.applyMatrix4(local.matrix);g.add(o); }
}

function crownLight(kit) {
  const {m,low,PEAK,cyl,bar,torus,orb}=kit;
  const y=4.04,r=.89,n=low?6:10;
  bar(m.iron,[0,y,0],[0,PEAK-.12,0],.031);
  for(const k of [-.15,.23,1.25,1.36])cyl(m.brass,0,y+k,0,.094,.122,.061,10);
  for(const [rad,w,h,mat] of [[r,.064,0,m.woodD],[r+.011,.018,.052,m.gold],[r+.011,.02,-.051,m.gold],[.26,.035,0,m.brass]])
    torus(mat,0,y+h,0,rad,w,PI/2,0,0,low?28:48);
  for(let i=0;i<n;i++) {
    const a=i*tau/n, x=cos(a)*r,z=sin(a)*r;
    if(i%2===0)bar(m.brass,[0,y+1.29,0],[x,y+.075,z],.017,6);
    bar(m.iron,[x*.29,y,z*.29],[x,y,z],.026,5);
    cyl(m.gold,x,y+.085,z,.105,.045,.083,10);
    cyl(m.cream,x,y+.206,z,.043,.051,.191,9);
    orb(m.glow,x,y+.349,z,.032,.072,.032);
    if(!low) {
      bar(m.brass,[x,y-.04,z],[x,y-.134,z],.009);
      orb(m.gold,x,y-.157,z,.024);
    }
  }
  orb(m.brass,0,y-.13,0,.15,.13,.15);
  orb(m.glow,0,y-.31,0,.128,.199,.128);
  cyl(m.gold,0,y-.495,0,.102,.037,.069);
}

export function cottageHall(kit,makeGableGeo) {
  const {W,D,H,PEAK,m,low,box,bar,geo,g}=kit;
  const half=D/2,side=W/2,rise=PEAK-H,pitch=Math.atan2(rise,half);
  const len=hypot(half,rise);
  // Pitched roof and timber ribs, with an open central bay for the light.
  for(const s of [-1,1]){
    box(m.woodL,0,H+rise/2,s*half/2,W+.13,.123,len+.15,0,s*pitch);
    geo(m.plaster,makeGableGeo(W,D,H,PEAK,s));
    for(let j=1;j<=6;j++){
      const t=j/7;
      box(j===4?m.woodD:m.timber,0,PEAK-rise*t-.095,s*half*t,W,j===4?.14:.053,j===4?.12:.041,0,s*pitch);
    }
    for(const x of [-side+.118,-1.565,1.565,side-.118]) {
      box(m.timber,x,H+rise/2-.17,s*half/2,.211,.197,len,0,s*pitch);
      box(m.woodL,x,H+rise/2-.28,s*half/2,.123,.039,len,0,s*pitch);
      box(m.timber,x,2.11,s*(half-.205),.218,4.22,.237);
      for(const y of [.45,1.27,3.43,3.86])box(m.brass,x,y,s*(half-.205),.237,.045,.25);
      // A curved knee brace from post to purlin.
      const at=t=>[x,H-.76+1.01*sin(t*PI/2)+.29*t,s*(half-.175-1.4*(1-cos(t*PI/2)))];
      for(let j=0;j<7;j++)bar(m.woodD,at(j/7),at((j+1)/7),.096,7);
    }
  }
  box(m.woodD,0,PEAK-.148,0,W,.254,.224);
  for(let j=0;j<4;j++){
    const len=j%2?D:W,a=j*PI/2,X=j===1?-side:j===3?side:0,Z=j===0?-half:j===2?half:0;
    const panel=(mat,u,y,d,w,h,b)=>box(mat,X+u*cos(a)+d*sin(a),y,Z+d*cos(a)-u*sin(a),w,h,b,a);
    panel(m.plaster,0,H*.5,0,len+.08,H,.155);
    panel(m.woodD,0,.683,.084,len,1.29,.084);
    for(const [h,width,height,mat] of [[.247,.196,.188,m.timber],[.391,.18,.047,m.woodL],[1.204,.164,.081,m.woodL],[1.278,.21,.073,m.woodD],[1.318,.218,.022,m.brass],[3.92,.19,.18,m.woodD],[3.835,.193,.016,m.brass]]) {
      panel(mat,0,h,width-.045,len,height,.09);
    }
    const num=Math.round(len/.922),step=len/num;
    for(let i=0;i<num;i++){
      const u=-len/2+(i+.5)*step;
      panel(m.panel,u,.792,.135,step-.11,.683,.036);
      if(!low) {
        for(const k of [-1,1]){
          panel(m.woodL,u+k*(step/2-.086),.792,.161,.023,.642,.016);
          panel(m.woodL,u,.792+.31*k,.161,step-.162,.023,.016);
        }
      }
    }
  }
  const span=Math.min(2.88,side-2.64);
  for(const k of [-1,1]) {
    const x=k*(side*.5+.72);
    opening(kit,x,-half,0,span,1.421,2.91,.69,k<0?m.skyA:m.skyB);
    const z=k<0?-.155:.15;
    opening(kit,k*side,z,-k*PI/2,2.24,1.56,2.96,.62,k<0?m.skyB:m.skyA);
    // Daylight falls across the parquet. Keep this below the rug.
    geo(m.sun,new T.PlaneGeometry(2.74,3.7),x-.55,.147,-half+2.14,-.31,-PI/2);
  }
  crownLight(kit);
  const door=new T.Group();door.name='house_exit';
  opening({...kit,g:door},0,0,0,1.67,.016,2.27,.646,m.panel,true);
  door.position.set(0,.14,half);door.rotation.y=PI;
  finishCottage(door);g.add(door);
  return door;
}

export function seaChest(m,low) {
  const chest=new T.Group();chest.name='house_chest';
  const {box,orb,geo,bar,torus}=cottageKit(chest,low);
  box(m.timber,0,.388,0,1.47,.642,.948);
  for(let j=0;j<7;j++) box(m.woodL,(j-3)*.205,.4,.473,.199,.536,.038);
  for(const y of [.104,.706]) {
    box(m.iron,0,y,0,1.52,.089,1.00);
    box(m.brass,0,y+.031,0,1.534,.016,1.016);
  }
  // Barrel-vault lid and three formed straps.
  const arc=(x,r,a)=>[x,.75+r*sin(a),r*cos(a)];
  geo(m.woodD,new T.CylinderGeometry(.475,.475,1.46,low?12:18,1,false,0,PI),0,.75,0,0,0,PI/2);
  for(const x of [-.616,0,.616]) {
    box(m.iron,x,.414,.489,.101,.56,.043);
    for(const y of [.196,.38,.586])orb(m.gold,x,y,.518,.027,.027,.017);
    const n=low?8:16;
    for(let i=0;i<n;i++) {
      const a=(i+.5)*PI/n;
      box(m.brass,...arc(x,.484,a),.092,1.54/n,.025,0,-a);
    }
  }
  for(const side of [-1,1]) {
    const x=side*.752;
    box(m.brass,x,.477,0,.055,.126,.266);
    torus(m.iron,x,.405,0,.116,.022,0,PI/2);
    if(!low)for(let j=0;j<10;j++)bar(m.brass,arc(x,.468,j*PI/10),arc(x,.468,(j+1)*PI/10),.014);
  }
  box(m.gold,0,.64,.52,.25,.25,.047,0,0,PI/4);
  orb(m.iron,0,.66,.561,.043,.043,.017);
  box(m.iron,0,.615,.56,.048,.087,.02);
  torus(m.brass,0,.64,.557,.121,.014);
  finishCottage(chest);
  return chest;
}
