// Island metres. The daily pearl chest remains at (-206,21,-196.8).
import {gallerySurvey,buildPortal,portalSurface} from './skullDescent.js';

export const FALLS_DOOR={x:-206,y:21,z:-216};
export const northMouths=[
  {name:'west',x:-324,z:-560,y:3.8,into:1,north:true},
  {name:'east',x:176,z:-524,y:26.2,into:1,north:true}
];
const turned=m=>({name:m.name,x:m.z,z:-m.x,y:m.y,into:1});
const rotate=read=>(x,z)=>read(-z,x);
export function northPortal(m,read,vertex,face){
  buildPortal(turned(m),rotate(read),(x,y,z,w,s)=>vertex(-z,y,x,w,s),face);
}
export function gradeNorth(read,write){
  for(const m of northMouths){
    const {x,z,y}=m;
    for(let side=-4;side<=4;side+=4){
      const u=x+side;
      write(u,z,y);
      const land=read(u,z-4);
      if(m.name==='east'){
        // Ease the steep approach from the landing back into the hillside.
        for(const [d,drop] of [[4,.92],[8,3.8],[12,7.29],[16,10.78],[20,14.27]])
          write(u,z-d,y-drop-side*.0625);
      }else write(u,z-4,Math.max(y-1.5,Math.min(land,y+.55)));
      for(let d=4;d<=16;d+=4){
        const target=y+7.6+Math.min(2,(d-4)*.2);
        write(u,z+d,Math.max(read(u,z+d),target));
      }
    }
    if(m.name==='west')for(const s of [-1,1])for(let d=0;d<=12;d+=4){
      const u=x+8*s;
      write(u,z+d,Math.max(read(u,z+d),y+3.6+.28*d));
    }
  }
}
export function northTile(x,z,d){
  return northMouths.some(m=>x<m.x+8&&x+d>m.x-8&&z<m.z+9&&z+d>m.z-9);
}
export function northCut(x,z){
  return northMouths.some(m=>Math.abs(x-m.x)<4&&z>m.z&&z<m.z+4);
}
export function northClear(x,z){
  return z< -509 && northMouths.some(m=>Math.abs(x-m.x)<5.4&&z>m.z-(m.name==='east'?25:15)&&z<m.z+6);
}

// Keep the original terrain, water simulation and saved edit values
// addressable. Only the visible inside lip and the separate walk layer
// use the cave grade. A saved edit at -200 can refer to a 60 m cliff.
export function vaultGround(x,z,read){
  if(z< -200||z>=-180||x< -216||x> -196)return null;
  if(z<=-188)return 21;
  // A continuous submerged shelf eases swimmers onto dry limestone.
  return 21+(read(x,-180)-21)*(z+188)/8;
}

// The south-facing side of the cliff stops at the crown. Keep the
// downhill vertices on the floor, even where the two share an XZ.
export function openGrottoCell(indices,first,pos,append){
  const edge=new Map(),walls=[];
  for(let k=first;k<indices.length;k+=3){
    const face=indices.slice(k,k+3);
    const x=face.reduce((d,p)=>d+pos[3*p],0)/3;
    const z=face.reduce((d,p)=>d+pos[3*p+2],0)/3;
    if(x<=-216||x>=-196||z<=-204||z>=-200)continue;
    for(let i=k;i<k+3;i++){
      const p=indices[i],u=pos[3*p];
      if(pos[p*3+2]!==-200)continue;
      if(!edge.has(p))edge.set(p,append(u,32.4,-200));
      const q=edge.get(p);
      if(u===-216||u===-196)for(const v of face){
        if(pos[3*v]!==u||pos[3*v+2]>=-200)continue;
        if(u===-216)walls.push(p,q,v);else walls.push(p,v,q);
      }
      indices[i]=q;
    }
  }
  indices.push(...walls);
}

// Each survey station gives distance from the tunnel, left/right wall
// offsets and vault height. The gallery frame looks north along +Z.
// The exact same rows define the floor, collision edges and roof.
const stations=[
  [28,5.95,5.95,6.65],[26,7.13,7.42,7.55],[23,8.52,8.13,8.28],
  [20,8.76,9.42,9.1],[17.5,9.45,9.1,9.82],[16,9.62,9.54,10.12],
  [13,11.65,11.27,10.96],[10,12.8,12.15,11.4],[7,11.75,12.33,10.2],
  [5,9.93,10.36,8.68],[3.7,7.26,7.64,7.77],[2.8,4.08,4.08,5.82],
  [1.6,3.35,3.35,4.86],[0,2.5,2.5,3.62]
];

function entranceHall(triangle,wall){
  const rows=stations.map(([d,l,r,h])=>[[-r,0,-d],[l,0,-d],h]);
  for(let i=1;i<rows.length;i++){
    const [a,b]=rows[i-1],[c,d]=rows[i];
    triangle(a,c,d);triangle(a,d,b);wall(a,c);wall(b,d);
  }
  const lamps=[[-5.7,0,-22.65],[6.4,0,-19.5],[-8.9,0,-10.7],[8.5,0,-8.6],[-4.34,0,-4.12],[4.34,0,-4.12]];
  const gems=[[7.42,0,-24],[-8.18,0,-16.6],[10.27,0,-12.65],[-10.26,0,-7.27]];
  const lights=[[0,4.1,-27.2,2],[0,5.6,-16.5,2],[0,4.2,-6.8,2]];
  return {rows,lamps,gems,lights,build:carveHall};
}

function carveHall({rows},low,rock,bed,roof,quad){
  // Broad slabs, a broken spring line and fluted keystone. The last ring
  // is flat so its entire perimeter coincides with the first tunnel ring.
  const ring=(a,b,h,i)=>{
    const points=[],z=a[2],n=low?8:14;
    const corner=Math.min(h*.34,(h-3.62)*.8);
    const top=h-corner,flush=i===rows.length-1;
    const side=(x,s)=>{
      const rim=[[x,.025,z]];
      for(const t of (low?[.27,.7]:[.12,.33,.57,.76,.89])){
        const swell=flush?0:.12+.38*(.5+.5*Math.sin(i*2.61+t*21.1+s*1.9));
        rim.push([x+s*swell,.025+(top-.025)*t,z]);
      }
      return rim;
    };
    points.push(...side(a[0],-1));
    for(let j=0;j<=n;j++){
      const u=j/n,v=Math.sin(Math.PI*u),t=flush?u:.5-.5*Math.cos(Math.PI*u);
      const ripple=(.19*Math.sin(i*2.72+j*2.06)+.23*Math.cos(i*1.13-j*1.46))*v;
      points.push([a[0]+(b[0]-a[0])*t,top+corner*v+(flush?0:ripple),z]);
    }
    points.push(...side(b[0],1).reverse());
    return points;
  };
  let previous;
  for(let i=0;i<rows.length;i++){
    const [a,b,h]=rows[i],row=ring(a,b,h,i);
    if(i){
      const [u,v]=rows[i-1];
      const p=([x,,z])=>[x,.025,z];
      quad(bed,p(u),p(a),p(b),p(v));
      for(let k=1;k<row.length;k++)
        quad(k>row.length*.29&&k<row.length*.71?roof:rock,
          previous[k-1],row[k-1],row[k],previous[k]);
    }else{
      quad(bed,[a[0],.025,a[2]],[b[0],.025,b[2]],[b[0],-.13,b[2]],[a[0],-.13,a[2]]);
      // Flare the front rim into the existing cliff behind the water.
      let old;
      for(let k=0;k<row.length;k++){
        const [x,y,z]=row[k];
        const band=[[x,y,z],[x*1.13,y*1.18-.1,z-.64-.25*Math.sin(k*1.81)],
          [x*1.47,y*1.51-.19,z-.43],[x*2.53,y*2.22-.35,z+1.65]];
        if(old)for(let t=1;t<band.length;t++)quad(rock,old[t-1],band[t-1],band[t],old[t]);
        old=band;
      }
      // Cap the overhang all the way back into the untouched hill.
      for(let k=0;k<12;k++){
        const cap=(i,d)=>[(i-6)*2.55,13.7+.6*Math.cos(i*1.41)+d*.21,-27+d];
        quad(rock,cap(k,0),cap(k+1,0),cap(k+1,15),cap(k,15));
      }
    }
    previous=row;
  }
}

export function createFallsPassage(read){
  const origin=FALLS_DOOR;
  const {toLocal,floor,triangle,wall,passage,routes,spans,lamps,gems}=gallerySurvey(origin);
  const fork=[-206,11.6,-326],hub=toLocal(fork);
  const rim=[[2,4],[-2,4],[-4,2],[-4,-2],[-2,-4],[2,-4],[4,-2],[4,2]]
    .map(([x,z])=>toLocal([fork[0]+x,fork[1],fork[2]+z]));
  for(let i=0;i<8;i++){
    const a=rim[i],b=rim[(i+1)%8];triangle(hub,a,b);
    if(i!==0&&i!==2&&i!==6)wall(a,b);
  }
  const ends=m=>[2,-2].map(s=>toLocal([m.x+s,m.y,m.z]));
  const [west,east]=northMouths;
  // The first leg ducks under the lake bed. The two northern branches
  // have independent grades so neither breaks through Crimson Trail.
  const hall=entranceHall(triangle,wall);
  passage('spine',[[origin.x,origin.z],[-206,-222],[-210.4,-229],[-212.3,-237],[-209.4,-247],
    [-208,-259],[-205,-277],[-207,-302],[-206,-316],[-206,-322]],
    hall.rows.at(-1).slice(0,2),[rim[0],rim[1]],7.35,true,null,[[58,1.65,13]]);
  passage('west',[[-210,-326],[-216,-327],[-223,-340],[-219,-352],
    [-213,-361],[-213,-384],[-216,-405],[-211,-418],[-225,-424],
    [-249,-439],[-264,-446],[-277,-448],[-280,-464],[-293,-480],
    [-302,-502],[-312,-513],[-313,-536],[-320,-546],[-324,-552],[-324,-560]],
    [rim[3],rim[2]],ends(west),7.8,true,null,[[64,2.1,14],[141,1.45,12],[224,1.72,12]]);
  passage('east',[[-202,-326],[-193,-326],[-181,-329],[-166,-332],
    [-154,-322],[-129,-323],[-97,-328],[-81,-334],[-69,-331],
    [-46,-331],[-26,-340],[1,-340],[16,-346],[32,-347],
    [37,-355],[38,-365],[42,-370],[51,-367],[71,-365],[95,-375],[120,-383],
    [145,-399],[149,-406],[139,-420],[139,-446],[142,-470],
    [132,-489],[138,-497],[153,-508],[169,-512],[176,-516],[176,-524]],
    [rim[7],rim[6]],ends(east),7.6,true,(u,a,b)=>{
      const t=Math.max(0,(u-.66)/.34);
      return a+(b-a)*t*t*(3-2*t)-2.4*Math.sin(Math.PI*u)**2;
    },[[90,1.85,14],[202,2,14],[342,1.7,13],[436,1.94,13]]);
  for(const s of spans){wall(s.a,s.c);wall(s.b,s.d);}
  for(const sign of [-1,1])lamps.push(toLocal([fork[0]+1.52*sign,fork[1],fork[2]-3.28]));
  gems.push(toLocal([fork[0],fork[1],fork[2]-3.55]));
  lamps.push(...hall.lamps);gems.push(...hall.gems);
  const lights=[...northMouths.map(m=>toLocal([m.x,m.y+3.35,m.z-1.2])),...hall.lights];
  const close=(x,z)=>z<=-187.99&&z>=-560.01&&x>=-327&&x<=179;
  const sockets=new Map();
  const cell=(x,z)=>Math.floor(x/4)+256*Math.floor(z/4);
  for(const p of lamps){
    const x=origin.x-p[0],z=origin.z-p[2];
    for(const j of [-.65,.65])for(const i of [-.65,.65]){
      const key=cell(x+i,z+j);
      if(!sockets.has(key))sockets.set(key,new Set());
      sockets.get(key).add(p);
    }
  }
  function prop(x,z){
    if(z> -216){
      if((x+206)**2+(z+196.8)**2<1.16**2)return true;
      for(const p of hall.gems)if((origin.x-x-p[0])**2+(origin.z-z-p[2])**2<.85**2)return true;
    }
    const ps=sockets.get(cell(x,z));
    if(ps)for(const p of ps)if((origin.x-x-p[0])**2+(origin.z-z-p[2])**2<.59**2)return true;
    return false;
  }
  function bed(x,z,pad=0){
    if(!close(x,z))return null;
    const h=floor(origin.x-x,origin.z-z,pad);
    return h===null?null:h+origin.y;
  }
  function level(x,z,y,pad=0){
    if(!Number.isFinite(y))return z>=-200&&z<=-188?bed(x,z,pad):null;
    const h=bed(x,z,pad);
    return h!==null&&y>=h-1.12&&y<=h+(z> -213?5:3.18)?h:null;
  }
  function crown(x,z){
    if(z< -518)for(const m of northMouths){
      const d=z-m.z,s=m.x-x;
      if(d>0&&d<4&&Math.abs(s)<4)return portalSurface(turned(m),d,s,rotate(read));
    }
    return null;
  }
  function throat(x,z,y,pad){
    if(z>=-188.01&&z< -185.8&&Math.abs(x-origin.x)<5.95-pad&&Math.abs(y-origin.y)<4.5)return true;
    return z< -520&&northMouths.some(m=>z<=m.z+.01&&z>m.z-2.1&&Math.abs(x-m.x)<1.86-pad&&Math.abs(y-m.y)<3.21);
  }
  function jamb(x,z,y){
    return z< -519&&northMouths.some(m=>{
      const d=z-m.z,s=Math.abs(x-m.x);
      return d>=-1.35&&d<=3.9&&s>=1.48&&s<4.6&&y>=m.y-1.3&&y<=m.y+4.38;
    });
  }
  // null delegates to the island's surface collision. Only an actual
  // threshold can connect the two layers, even directly under a cliff.
  function block(x,z,px,pz,y){
    if(!Number.isFinite(y)||y<2||y>31||z> -185||z< -564||x< -332||x>184)return null;
    const moving=Number.isFinite(px)&&Number.isFinite(pz);
    if(jamb(x,z,y)&&(!moving||!jamb(px,pz,y)))return true;
    const was=moving&&level(px,pz,y)!==null,now=level(x,z,y)!==null;
    if(!was&&!now){
      // No climbing through the solid shoulders at the water line.
      if(z<=-188&&z>=-200&&Math.abs(x+206)<10.05&&y<26.1&&y>17.4)return true;
      return null;
    }
    if(now){
      if(moving&&!was&&!throat(px,pz,y,.42))return true;
      if(level(x,z,y,.43)===null)return true;
      return prop(x,z)&&(!was||!prop(px,pz));
    }
    return !throat(x,z,y,.43);
  }
  function camera(x,y,z,X,Y,Z){
    if(z> -178||z< -571||x< -340||x>190||y<2||y>34)return null;
    const within=(u,v,w)=>{
      const h=bed(u,w,.25);
      return h!==null&&v>h+.105&&v<h+(w> -212.5?5.42:w> -215?3.96:3.42);
    };
    const shore=(u,w)=>w> -188&&w<=-174&&Math.abs(u+206)<5.78+(w+188)*.55;
    const outside=(u,w)=>northMouths.some(m=>w<m.z&&Math.abs(u-m.x)<9);
    const inside=within(x,y,z),near=outside(x,z),wet=shore(x,z)&&y<26.5;
    if(!inside&&!wet&&!near)return null;
    const n=Math.ceil(Math.hypot(X-x,Y-y,Z-z)/.105);
    let entered=inside;
    for(let i=1;i<=n;i++){
      const t=i/n,u=x+(X-x)*t,v=y+(Y-y)*t,w=z+(Z-z)*t;
      if(within(u,v,w)){entered=true;continue;}
      if(shore(u,w)&&v<26.55)continue;
      if(outside(u,w)&&!jamb(u,w,v))continue;
      if(near&&!entered&&!jamb(u,w,v))continue;
      return wet&&!entered&&w> -188?null:(i-1)/n;
    }
    return entered?1:null;
  }
  return {origin,name:'falls_passage',hall,mines:[],spans,lamps,gems,hub,rim,routes,lights,
    floor,bed,level,block,prop,crown,camera};
}
