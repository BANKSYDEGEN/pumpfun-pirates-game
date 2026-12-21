// Shared growth plan for all three levels of detail. Each variant is built once
// and instanced. Leaves use the full UV square, with their stem at (.5, 0).
import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';

const TAU=2*Math.PI;
const forms=[
  // crown height, lower fork, spread, lean, azimuth, branching pattern
  [13.9, 4.95, 2.84, .44, .12, 2.40],
  [11.9, 4.31, 3.43, .34, 1.17, 1.06],
  [13.1, 4.63, 3.12, .89, 2.63, 2.31],
];
const v=(x,y,z)=>new Vector3(x,y,z);
const polar=(a,r,y)=>v(Math.cos(a)*r,y,Math.sin(a)*r);
const sat=x=>Math.min(1,Math.max(0,x));
const mix=(a,b,f)=>a.clone().lerp(b,f);

export function forestGeometry(variant=0,tier=0){
  const form=Math.max(0,Math.min(2,variant|0));
  const [height,fork,spread,lean,phase,turn]=forms[form];
  const near=tier===0, far=tier>=2;
  const positions=[],indices=[],uv=[],normals=[],colors=[],layers=[],weights=[];
  // Hash by branch and socket, independent of which detail is emitted.
  function rand(k){
    let h=Math.imul((form+19)*274079 + k,0x6d2b79f5);
    h=Math.imul(h^(h>>>16),0x7feb352d);
    return ((h^(h>>>15))>>>0)/4294967296;
  }
  function point(p,n,u,t,mat,sway,r,g,b){
    positions.push(p.x,p.y,p.z);normals.push(n.x,n.y,n.z);
    uv.push(u,t);layers.push(mat);weights.push(sway);colors.push(r,g,b);
    return layers.length-1;
  }
  function strip(a,b){indices.push(a,a+1,b, a+1,b+1,b);}
  const flex=p=>Math.min(.41,Math.max(0,p.y-4.35)*.041+Math.hypot(p.x,p.z)*.036);
  // Swept continuous tubes with parallel transported UV seams. Radius changes
  // tilt the normals over the root flare. The last thin limb can end at a point.
  function wood(path,radius,n,key,isTrunk=false){
    let tangent=v(1,0,0),d=0,row;
    const circumference=isTrunk?2:Math.min(1,Math.max(.28,radius[0]*3.8));
    for(let j=0;j<path.length;j++){
      const p=path[j],prev=Math.max(0,j-1),next=Math.min(path.length-1,j+1);
      if(j)d+=path[j-1].distanceTo(p);
      const start=layers.length, shade=isTrunk ? .52+.43*sat((p.y+.08)/1.82) : .80;
      if(!radius[j]){
        const id=point(p,tangent,.5,d/1.89,0,flex(p),.69,.67,.64);
        for(let i=0;i<n;i++)indices.push(row+i,row+i+1,id);
        return;
      }
      const line=path[next].clone().sub(path[prev]);
      const slope=(radius[prev]-radius[next])/line.length();
      const axis=line.normalize();
      tangent.addScaledVector(axis,-tangent.dot(axis)).normalize();
      const bitangent=axis.clone().cross(tangent);
      for(let i=0;i<=n;i++){
        const a=(i%n)*TAU/n+.42*phase;
        const radial=tangent.clone().multiplyScalar(Math.cos(a)).addScaledVector(bitangent,Math.sin(a));
        const vein=rand(key+i%n), flute=(isTrunk?.07:.06)*(vein-.5)+.041*Math.sin(3*a+j*.19);
        const pos=p.clone().addScaledVector(radial,radius[j]*(1+flute));
        const normal=radial.clone().addScaledVector(axis,slope).normalize();
        const ao=shade*(.91+vein*.15)*(.86+.14*sat(1+normal.y));
        point(pos,normal,i/n*circumference+phase,d/1.89+key*.013,0,flex(p),ao*1.03,ao,ao*.96);
        if(j&&i>0)strip(row+i-1,start+i-1);
      }
      row=start;
    }
    // Close the trunk inside the crown.
    if(isTrunk)for(let i=1;i<n-1;i++)indices.push(row,row+i,row+i+1);
  }

  const crownBase=height-2.62;
  const trunkAt=h=>{
    const u=sat((h-3.9)/(crownBase-3.9));
    return polar(phase+u*.55,u*lean,h).add(polar(phase+1.54,.056*Math.sin(h*.87)*sat(h*.7),0));
  };
  const trunkLevels=near ? [-1.08,.19,.79,1.79,fork,fork+1.6,crownBase-1.45,crownBase] :
    far ? [-1.08,fork,crownBase] : [-1.08,.24,1.62,fork,crownBase-1.9,crownBase];
  const trunkRadii=near ? [.82,.747,.67,.595,.519,.41,.271,.096] :
    far ? [.73,.514,.08] : [.82,.74,.593,.52,.315,.096];
  wood(trunkLevels.map(trunkAt),trunkRadii,near?12:far?5:8,17,true);

  if(near){
    // Thin, tapering fins blend into the lower trunk. Extend below the
    // planting plane to hide the downhill edge when the ground is sloped.
    for(let i=0;i<5;i++){
      const a=phase+TAU*i/5+rand(22+i)*.36, r=.94+.23*rand(36+i);
      const dir=polar(a,1,0),across=polar(a-Math.PI/2,1,0);
      const base=layers.length;
      const rows=[[-.89,r+.065,.28],[.31,r,.24],[.85,.84,.203],[1.69+rand(i)*.59,.54,.09]];
      for(const [y,reach,w] of rows)for(const side of [-1,0,1]){
        const p=polar(a,side===0?reach:.483,y).addScaledVector(across,w*side);
        const normal=dir.clone().addScaledVector(across,side*1.6).normalize();
        const c=.49+.30*sat(y+.15)+(side===0?.14:0);
        point(p,normal,(side+1)*.19,y*.49,0,0,c,c*.95,c*.88);
      }
      for(let j=0;j<3;j++)for(let s=0;s<2;s++)strip(base+3*j+s,base+3*j+s+3);
    }
  }

  // Each fan grows from a branch endpoint. The rolled lateral axis and bowed
  // central spine expose foliage from underneath, from the side and from above.
  function spray(base,az,elev,length,width,k,fold=false){
    const roll=(rand(k+2)-.5)*1.89;
    const tangent=polar(az,Math.cos(elev),Math.sin(elev));
    const side=polar(az+Math.PI/2,1,0).applyAxisAngle(tangent,roll);
    const bend=polar(az,-Math.sin(elev),Math.cos(elev));
    const col=near&&fold?2:1, rows=near?2:1;
    const mat=1+Math.floor(rand(k+1)*4), mult=.91+rand(k+3)*.16;
    const rise=.108+.094*rand(k+5), sway=flex(base);
    const start=layers.length;
    for(let j=0;j<=rows;j++){
      const f=j/rows;
      for(let i=0;i<=col;i++){
        const across=i/col-.5;
        const p=base.clone().addScaledVector(tangent,length*f)
          .addScaledVector(side,across*width*(.78+.26*f))
          .addScaledVector(bend,length*(4*f*(1-f)*rise-.14*Math.abs(across)*f));
        const r=Math.hypot(p.x,p.z);
        const exposure=sat((p.y-(height-6))*.175+.12*r-.18);
        const shade=(.53+.45*exposure+.118*f)*mult;
        // Curved cluster normals keep the lighting continuous between sprays.
        const n=v(p.x*.16,.58+(p.y-height+3)*.14,p.z*.16)
          .addScaledVector(side,across*.33).addScaledVector(tangent,.16).normalize();
        point(p,n,i/col,f,mat,sway+(1-sway)*f*(.77+.23*rand(k+7)),
          shade*(.91+.13*exposure),shade,shade*(1.07-.15*exposure));
        if(i&&j){
          const a=start+(j-1)*(col+1)+i-1;
          strip(a,a+col+1);
        }
      }
    }
  }
  for(let i=0;i<6;i++){
    const k=200+i*400,a=phase+i*turn+.29*(rand(k)-.5);
    const upper=i>=3;
    const origin=trunkAt(fork+.53*i);
    const reach=spread*(upper?.77:.98)*(.91+rand(k+1)*.16);
    const tipHeight=height-(upper?4.28:5.47)+rand(k+2)*.82;
    const hub=polar(a,reach,tipHeight).addScaledVector(polar(phase,lean,0),.54);
    const mid=mix(origin,hub,.55).add(polar(a+1.5,(rand(k+4)-.5)*.42,.36));
    const shoulder=mix(origin,mid,.59).add(polar(a,-.17,.17));
    const thick=(upper?.234:.298)+rand(k+7)*.049;
    if(near)wood([origin,shoulder,mid,hub],[thick,thick*.82,thick*.54,.049],5,k);
    else if(far)wood([origin,hub],[thick,0],3,k);
    else wood([origin,mid,hub],[thick,thick*.57,.044],4,k);

    if(far){
      for(let j=0;j<4;j++){
        const angle=a+[-.93,.86,.21,2.35][j];
        spray(hub,angle,[.41,.09,1.14,.75][j],j===2?3.54:3.12,3.58,k+j*34+12);
      }
      continue;
    }
    for(let j=0;j<3;j++){
      const sign=j-1, seed=k+j*83+43;
      const axis=a+sign*(.78+.28*rand(seed));
      const bud=sign ? mid.clone().add(polar(axis,1.57+rand(seed+2)*.43,
        hub.y-mid.y+(sign===1?.43:-.27)+rand(seed+3)*.48)) : hub;
      if(sign){
        const kink=mix(mid,bud,.56).add(polar(axis-.8,.19,.25));
        if(near)wood([mid,kink,bud],[.133,.09,.028],4,seed);
        else wood([mid,bud],[.13,.032],3,seed);
      }
      // Interleave low draping leaves with upright sunlit tips.
      const pitches=[-.20,.38,1.08,.75,.16];
      const turns=[.11,-.79,.35,1.28,2.25];
      for(let b=0;b<(near?5:4);b++){
        const id=seed+11*b;
        const length=(b===2?2.82:2.37)*(.86+.22*rand(id+6))*(near?1:1.08);
        const width=length*(.91+.27*rand(id+5))*(near?1:1.08);
        spray(bud,axis+turns[b]+(rand(id+8)-.5)*.64,pitches[b]+(rand(id+9)-.5)*.51,length,width,id,b===0);
      }
    }
    if(near)for(let b=0;b<2;b++){
      spray(mid,a+(b?1.28:-1.43),b?.18:.79,1.92,2.03,k+b*22+302);
    }
  }
  // A compact upper leader bridges the inner fork and the outer boughs.
  const apex=trunkAt(crownBase), count=near?12:far?5:8;
  for(let i=0;i<count;i++){
    const k=4000+i*21;
    const up=i===0?1.45:(i%2? .41: .82)+rand(k)*.38;
    const l=i===0?2.68:2.63+rand(k+6)*.63;
    spray(apex,phase+i*2.4,up,l,far?4.23:3.04,k,i%3===0);
  }
  const g=new BufferGeometry();
  g.setIndex(indices);
  for(const [name,arr,width] of [['position',positions,3],['normal',normals,3],
    ['uv',uv,2],['color',colors,3],['aSway',weights,1],['aMat',layers,1]]){
    g.setAttribute(name,new Float32BufferAttribute(arr,width));
  }
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}
