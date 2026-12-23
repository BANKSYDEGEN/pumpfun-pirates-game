// Old island ceibas. Geometry is indexed in a single draw, including the
// vines. Stable growth addresses keep every fork in place as detail changes.
import * as T from 'three';
import {landmarkTreePaint} from '../forestCanopy.js';
const tau=Math.PI*2,{sin,cos,PI}=Math;
const V=(x,y,z)=>new T.Vector3(x,y,z),up=V(0,1,0);
const radial=(a,r,y)=>V(r*cos(a),y,r*sin(a));
const sat=x=>Math.max(0,Math.min(1,x));
const between=(a,b,u)=>a.clone().lerp(b,u);
const bend=(a,b,u,az,rise,offset)=>between(a,b,u).add(radial(az,offset,rise));
const phase={red:0,blue:2.143,yellow:4.57};

export function* roostTree(t,low,far,clock){
  const azimuth=phase[t.side]??0,seed=Math.floor(azimuth*183);
  const fine=!low&&!far,position=[],normal=[],color=[],uv=[],kind=[],sway=[],index=[];
  function rand(k){
    let x=Math.imul(seed+k+83,0x7feb352d);
    x=Math.imul(x^(x>>>14),0x846ca68b);
    return ((x^(x>>>16))>>>0)/4294967296;
  }
  function vertex(p,n,u,v,mat,w,r,g,b){
    position.push(p.x,p.y,p.z);normal.push(n.x,n.y,n.z);uv.push(u,v);
    kind.push(mat);sway.push(w);color.push(r,g,b);
  }
  function strip(a,b){index.push(a,a+1,b,a+1,b+1,b);}
  const flex=p=>.43*sat((p.y-23)/9+.024*Math.hypot(p.x,p.z));
  // Transport the grain along each swept limb. The deeply fissured lower
  // trunk and climbing vines stay inside the stairwell's collision cylinder.
  function wood(path,radii,sides,key,shaft=false,moss=false){
    let tangent=V(1,0,0),distance=0,row;
    for(let j=0;j<path.length;j++){
      const p=path[j],a=Math.max(0,j-1),b=Math.min(path.length-1,j+1);
      if(j)distance+=path[j-1].distanceTo(p);
      const axis=path[b].clone().sub(path[a]),slope=(radii[a]-radii[b])/axis.length();
      axis.normalize();
      if(Math.abs(tangent.dot(axis))>.96)tangent.copy(up);
      tangent.addScaledVector(axis,-axis.dot(tangent)).normalize();
      const side=axis.clone().cross(tangent),start=kind.length;
      for(let i=0;i<=sides;i++){
        const angle=tau*(i%sides)/sides+azimuth;
        const a=angle+(shaft?.014*sin(p.y*.9+angle*4)+.016*sin(p.y*.31-angle*3):.07*j);
        const rib=.52*sin(a*9-p.y*.39)+.32*cos(a*15+p.y*.72)+.16*sin(a*5+p.y*.87);
        const d=tangent.clone().multiplyScalar(cos(a)).addScaledVector(side,sin(a));
        const radius=radii[j]*(1+rib*(shaft?.035:.093));
        const q=p.clone().addScaledVector(d,radius);
        const n=d.addScaledVector(axis,slope).normalize();
        const exposure=shaft?.57+.39*sat(p.y/2.4)+.19*rib:.83+.17*n.y+.10*rand(key+i%sides);
        const lichen=shaft?sat(2.6*sin(a*3+p.y*.45)*cos(a*7-p.y*.79)-1.53):0;
        const u=i/sides*(shaft?6:Math.min(2,Math.max(.25,radii[0]*3)))+.011*sin(p.y+angle*2);
        vertex(q,n,u,distance/(shaft?3.42:2.55)+key*.31,0,flex(q),
          exposure*(moss?.41:1.13-.45*lichen),exposure*(moss?.84:1.05+.29*lichen),exposure*(moss?.37:.96-.32*lichen));
        if(j&&i)strip(row+i-1,start+i-1);
      }
      row=start;
    }
    for(let i=1;i<sides-1;i++)index.push(row,row+i,row+i+1);
  }
  // Bow and fold each atlas spray around its own midrib. The normals
  // describe whole leaf clusters, including cooler shaded undersides.
  function spray(origin,az,elev,length,width,key,detail=false,vine=false){
    const dir=radial(az,cos(elev),sin(elev)),roll=(rand(key+2)-.5)*2.44;
    const across=radial(az+PI/2,1,0).applyAxisAngle(dir,roll);
    const lift=radial(az,-sin(elev),cos(elev));
    const cols=fine&&detail?2:1,rows=fine?2:1,start=kind.length;
    const mat=1+Math.floor(rand(key+4)*4),warm=rand(key+6),w=flex(origin);
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const f=j/rows,s=i/cols-.5;
      const p=origin.clone().addScaledVector(dir,f*length)
        .addScaledVector(across,s*width)
        .addScaledVector(lift,length*(.62*f*(1-f)-.15*f*Math.abs(s)));
      if(vine){
        const r=Math.hypot(p.x,p.z),scale=1.979/r;p.x*=scale;p.z*=scale;
      }
      const sun=vine?.56:sat((p.y-26)*.16+Math.hypot(p.x,p.z)*.033);
      const k=(.43+sun*.42+.20*f)*(.72+.45*rand(key+7));
      const n=vine?V(p.x,.15,p.z).normalize():V(p.x*.058,.29+.94*sun,p.z*.058)
        .addScaledVector(dir,.42).addScaledVector(across,.69*s).normalize();
      vertex(p,n,i/cols,f,mat,vine?.038*f:w+(1-w)*f*(.74+.26*warm),
        k*(.66+.51*warm+.10*sun),k*(.90+.11*sun),k*(1.38-.37*warm-.2*sun));
      if(j&&i){const a=start+(j-1)*(cols+1)+i-1;strip(a,a+cols+1);}
    }
  }
  const heights=far?[-4,0,9,18,23,25.2]:Array.from({length:fine?32:17},(_,i)=>i===0?-4:25.15*(i-1)/(fine?30:15));
  wood(heights.map(y=>V(0,y,0)),heights.map(y=>1.889-.26*sat((y-22)/3)),far?12:low?24:58,57,true);
  if(!far){
    // Recessed flutes, braided climbing roots and small epiphytes follow
    // the trunk. No protruding buttresses on the walking side of the rail.
    for(let i=0;i<(fine?12:6);i++){
      const a=azimuth+tau*i/(fine?12:6),path=[],r=[];
      const count=fine?22:12;
      for(let j=0;j<=count;j++){
        const y=-.26+23.84*j/count,k=i*218+j*7;
        const ang=a+.23*sin(y*.49+a)+.15*cos(y*.26+i);
        const thick=(i%3===0?.055:.027)+.084*(1-sat(y/2));
        path.push(radial(ang,1.966-thick,y));r.push(thick);
        if((j+i)%3===1&&y>0){
          const base=radial(ang,1.972,y);
          for(const sign of [-1,1])spray(base,ang+sign*1.57,-.54-rand(k)*.7,.78+.59*rand(k+4),.72,k+sign,true,true);
        }
      }
      wood(path,r,fine?5:3,620+i,false,true);
    }
    yield;
  }
  const crown=[V(0,23.1,0),V(0,25.1,0),radial(azimuth,.59,27.4),
    radial(azimuth-.48,1.31,29.3),radial(azimuth+.12,1.38,31.14),radial(azimuth+.32,1.77,33.13)];
  wood(crown,[1.72,1.52,1.21,.863,.52,.18],far?6:low?9:16,90);
  function cluster(hub,az,scale,key){
    const count=far?4:low?7:11;
    for(let j=0;j<count;j++){
      const k=key+j*29;
      const yaw=az+j*2.39996+(rand(k)-.5)*.74;
      const pitch=[.3,-.39,1.04,.59,-.08,.82,-.57,.4,1.32,.12,-.2][j]+(rand(k+1)-.5)*.46;
      const size=scale*(far?1.27:low?1.09:j>4?.68:.96)*(.77+.39*rand(k+3));
      spray(hub,yaw,pitch,size,size*(.82+rand(k+8)*.46),k,j%3===0);
    }
  }
  // Thirteen uneven scaffold limbs, twisting secondary forks, hanging
  // lianas and three nested layers of leaf tips above the fighting deck.
  for(let i=0;i<13;i++){
    const high=i>=8,k=1671+i*619,sign=i%2?1:-1;
    const az=azimuth+(high?(i-8)*tau/5+.43:i*tau/8)+(rand(k)-.5)*.39;
    const base=high?between(crown[2],crown[3],rand(k+1)):V(0,23.96+rand(k+1)*1.22,0);
    const dist=high?4.92+rand(k+2)*2.87:8.52+rand(k+2)*3.39;
    const tip=radial(az,dist,(high?29.31:25.86)+rand(k+3)*2.99);
    const delta=az+sign*PI/2,size=(high?.49:.77)*(.85+.29*rand(k+5));
    const heel=bend(base,tip,.24,delta,.31,-.34);
    const fork=bend(base,tip,.49,delta,.37,.6);
    const elbow=bend(base,tip,.74,delta,-.41,1.14);
    if(far)wood([base,fork,tip],[size,size*.65,.11],4,k);
    else wood([base,heel,fork,elbow,tip],[size,size*.88,size*.62,size*.39,.09],low?5:9,k);
    if(!high&&!far){
      // Ribbed fork collars taper into the trunk above the highest walkway.
      const foot=radial(az-.16,1.72,21.72+.44*rand(k+16));
      const hook=radial(az-.08,1.99,23.53+.42*rand(k+28));
      wood([foot,hook,heel,between(heel,fork,.36)],[.135,.413,.51,.22],low?5:8,k+61);
      if(fine){
        const knee=between(fork,elbow,.73);
        const twig=bend(elbow,tip,.76,delta,.02,-1.41*sign);
        const stem=bend(knee,twig,.56,az,.71,.32);
        wood([knee,stem,twig],[.19,.103,.037],5,k+88);
        for(let n=0;n<13;n++){
          const a=az+n*2.39996;
          const base=between(stem,twig,n/12);
          spray(base,a,-.74+rand(k+n)*1.77,1.42+rand(k+23+n),1.44,k+593+n);
        }
      }
    }
    cluster(tip,az,high?3.01:3.47,k+34);
    for(let j=0;j<4;j++){
      const key=k+2173+j*315,origin=j%2?elbow:fork;
      const yaw=az+sign*[-1.11,.97,.8,-.79][j];
      const end=origin.clone().add(radial(yaw,1.91+rand(key)*1.48,[1.83,1.06,2.69,.48][j]+rand(key+1)*.56));
      const knee=bend(origin,end,.51,yaw+PI/2,.13,.48);
      if(far)wood([origin,end],[size*.39,.08],3,key);
      else wood([origin,knee,end],[size*.42,.16,.054],low?4:6,key);
      cluster(end,yaw,j===2?3.02:2.72,key+612);
      if(fine){
        // Thin terminal shoots break up the large, still masses at the rim.
        const tip=end.clone().add(radial(yaw+.38,2.31,.38+rand(key+24)*.63));
        wood([end,tip],[.075,.021],3,key+701);
        for(let n=0;n<7;n++){
          spray(between(end,tip,.46+n*.09),yaw+n*2.4,-.42+1.48*rand(key+n),
            1.26+.64*rand(key+36+n),1.47,key+105+n);
        }
      }
      if(fine)for(const s of [-1,1]){
        const bud=knee.clone().add(radial(yaw+1.1*s,1.35+rand(key+s),.71*rand(key)));
        wood([knee,bud],[.117,.031],4,key+s);
        cluster(bud,yaw+s,1.38,key+188*s);
      }
      if(!far&&!high&&j===1){
        const drop=Math.min(2.91,Math.min(elbow.y,end.y)-22.85);
        const path=[],radii=[];
        for(let n=0;n<=10;n++){
          const u=n/10;
          const p=bend(elbow,end,u,az,-drop*4*u*(1-u),.21*sin(u*tau));
          path.push(p);radii.push(.036+.014*sin(u*PI));
          if(fine&&n%2===1)spray(p,az+n,-1.11,.73,.64,key+n);
        }
        wood(path,radii,4,key+7,false,true);
      }
    }
    if(i%3===2)yield;
  }
  cluster(crown[5],azimuth,3.18,923);
  for(let i=0;i<4;i++){
    const a=azimuth+i*PI/2;
    const p=radial(a,2.88,31.56+1.36*rand(302+i));
    wood([crown[3],p],[.43,.086],low?4:6,793+i);cluster(p,a,2.91,1099+i*347);
  }
  const g=new T.BufferGeometry();g.setIndex(index);
  for(const [name,values,items] of [['position',position,3],['normal',normal,3],['uv',uv,2],
      ['color',color,3],['aMat',kind,1],['aSway',sway,1]]){
    g.setAttribute(name,new T.Float32BufferAttribute(values,items));
  }
  g.computeBoundingSphere();g.boundingSphere.radius+=.36;
  const {material,depth}=landmarkTreePaint(clock,low,far);
  const tree=new T.Mesh(g,material);
  tree.name=t.id+'_ceiba';tree.userData.noMerge=true;
  tree.receiveShadow=!far;tree.castShadow=fine;
  if(depth)tree.customDepthMaterial=depth;
  return tree;
}
