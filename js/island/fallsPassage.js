// Island metres. The old pearl chest is at (-206,-196.8); the doorway
// sits in the next 4 m terrain cell, on its right looking into the hill.
import {gallerySurvey,buildPortal,portalSurface} from './skullDescent.js';

export const FALLS_DOOR={x:-202,y:21,z:-198.86};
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

// Only lift the two vertices of the uphill face. Keep the horizontal
// chamber floor and the original waterfall simulation samples untouched.
// One 4 m cell at full resolution and one quarter of a Low cell.
export function openGrottoCell(indices,first,pos,append){
  const edge=new Map(),walls=[];
  function lift(id){
    if(!edge.has(id))edge.set(id,append(pos[id*3],25.84,-200));
    return edge.get(id);
  }
  for(let k=first;k<indices.length;k+=3){
    const a=indices[k],b=indices[k+1],c=indices[k+2];
    const x=(pos[3*a]+pos[3*b]+pos[3*c])/3,z=(pos[3*a+2]+pos[3*b+2]+pos[3*c+2])/3;
    if(x<=-204||x>=-200||z<=-204||z>=-200)continue;
    for(let i=k;i<k+3;i++){
      const p=indices[i],u=pos[3*p];
      if(pos[p*3+2]!==-200)continue;
      const q=lift(p);
      for(const v of [a,b,c])if(pos[3*v]===u&&pos[3*v+2]===-204){
        if(u===-204)walls.push(p,q,v);else walls.push(p,v,q);
      }
      indices[i]=q;
    }
  }
  indices.push(...walls);
}

// Form the mouth out of the same wet stone as the first arch. The outer
// course bites into the grotto wall while the inner edge meets the first span.
function collar(rock,bed,quad){
  // A thin weathered facing blends the inherited grotto and the new bore.
  // Leave the chest, mushrooms and interaction space where they were.
  const facing=(x0,x1,h)=>{
    const n=Math.ceil((x1-x0)*1.7);
    let prev;
    for(let j=0;j<=8;j++){
      const row=[];
      for(let i=0;i<=n;i++){
        const x=x0+(x1-x0)*i/n;
        const y=h+(6.62-h)*j/8;
        row.push([x,y,-.116-.047*Math.sin(1.51*x+y*5)-.045*Math.cos(2.74*x-y)]);
        if(i&&j)quad(rock,prev[i-1],prev[i],row[i],row[i-1]);
      }
      prev=row;
    }
  };
  facing(-3.7,-2,-.08);facing(2,11.8,-.08);facing(-2,2,3.62);
  for(const [edge,side] of [[-3.56,1],[11.56,-1]]){
    let prev;
    for(let j=0;j<=8;j++){
      const row=[];
      for(let i=0;i<=12;i++){
        const z=.05-i*.77,h=j*.82-.08;
        const u=edge+side*(.08+.065*Math.sin(j*3.45+z*1.2)+.04*Math.sin(z*3.31+h));
        row.push([u,h,z]);
        if(i&&j)quad(rock,prev[i-1],prev[i],row[i],row[i-1]);
      }
      prev=row;
    }
  }
  quad(bed,[-3.64,.025,0],[11.66,.025,0],[11.66,.025,-8.52],[-3.64,.025,-8.52]);
  quad(bed,[-3.64,.025,-8.52],[11.66,.025,-8.52],[11.66,-.012,-9.27],[-3.64,-.012,-9.27]);
  const rim=[[2,-.08],[2,.48],[2,1.47],[2,2.28],[2,2.86],[2,3.62],
    [1.42,3.62],[.88,3.62],[.43,3.62],[0,3.62]];
  const lip=[[1.96,-.08],[1.92,.37],[1.98,1.32],[1.91,2.1],[1.82,2.64],
    [1.59,3.05],[1.22,3.26],[.87,3.47],[.4,3.49],[0,3.52]];
  for(const sign of [-1,1]){
    let last;
    for(let i=0;i<rim.length;i++){
      const [x,y]=lip[i],n=i===rim.length-1?0:Math.sin(i*2.7+sign);
      const ledge=i>4?(i-4)*.314:0,dx=Math.cos(ledge),dy=Math.sin(ledge);
      const row=[[rim[i][0]*sign,rim[i][1],.012],
        [x*sign,y,-.36-.09*n],[(x+dx*(.39+.14*n))*sign,y+dy*(.53+.14*n),-.55-.15*n],
        [(x+dx*(.9+.15*n))*sign,y+dy*(1+.27*n),-.04-.1*n],
        [(x+dx*(1.1+.08*n))*sign,y+dy*(1.45+.32*n),.35]];
      if(i===rim.length-1)for(const p of row)p[0]=0;
      if(last)for(let j=1;j<row.length;j++)quad(rock,last[j-1],last[j],row[j],row[j-1]);
      last=row;
    }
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
  passage('spine',[[-202,origin.z],[-202,-207],[-207,-221],[-210,-239],
    [-208,-259],[-205,-277],[-207,-302],[-206,-316],[-206,-322]],
    ends(origin),[rim[0],rim[1]],7.35,true,null,[[58,1.65,13]]);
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
  // Light the two rough jambs independently. This warm pool lets players
  // approaching the chest from the left read the dark tunnel as a doorway,
  // not another solid wall; no additional dynamic lamp or collider.
  const lights=[...northMouths.map(m=>toLocal([m.x,m.y+3.35,m.z-1.2])),[.45,3.86,-6.8],[3.32,1.16,-.72,1],[7.79,.8,-1.21,-1],[-1.95,2.15,-.43,1]];
  const close=(x,z)=>z<=origin.z+.01&&z>=-560.01&&x>=-327&&x<=179;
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
    if(!Number.isFinite(y))return null;
    const h=bed(x,z,pad);
    return h!==null&&y>=h-1.12&&y<=h+3.18?h:null;
  }
  function crown(x,z){
    if(z< -518)for(const m of northMouths){
      const d=z-m.z,s=m.x-x;
      if(d>0&&d<4&&Math.abs(s)<4)return portalSurface(turned(m),d,s,rotate(read));
    }
    return null;
  }
  function throat(x,z,y,pad){
    if(z>=origin.z-.01&&z<origin.z+2.1&&Math.abs(x-origin.x)<2-pad&&Math.abs(y-origin.y)<3.21)return true;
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
    if(!Number.isFinite(y)||y<2||y>31||z> -195||z< -564||x< -332||x>184)return null;
    const moving=Number.isFinite(px)&&Number.isFinite(pz);
    if(jamb(x,z,y)&&(!moving||!jamb(px,pz,y)))return true;
    const was=moving&&level(px,pz,y)!==null,now=level(x,z,y)!==null;
    if(!was&&!now)return null;
    if(now){
      if(moving&&!was&&!throat(px,pz,y,.42))return true;
      if(level(x,z,y,.43)===null)return true;
      return prop(x,z)&&(!was||!prop(px,pz));
    }
    return !throat(x,z,y,.43);
  }
  function camera(x,y,z,X,Y,Z){
    if(z> -186||z< -571||x< -340||x>190||y<2||y>34)return null;
    const room=(u,v,w)=>w>origin.z+.02&&w<=-188&&u> -213.45&&u< -198.55&&v>=21.07&&v<26.58;
    const within=(u,v,w)=>{
      const h=bed(u,w,.17);
      return h!==null&&v>h+.105&&v<h+3.42;
    };
    const outside=(u,w)=>northMouths.some(m=>w<m.z&&Math.abs(u-m.x)<9);
    const inside=within(x,y,z),atRoom=room(x,y,z),near=outside(x,z);
    if(!inside&&!atRoom&&!near)return null;
    const n=Math.ceil(Math.hypot(X-x,Y-y,Z-z)/.105);
    let entered=inside;
    for(let i=1;i<=n;i++){
      const t=i/n,u=x+(X-x)*t,v=y+(Y-y)*t,w=z+(Z-z)*t;
      if(Math.abs(w-origin.z)<.68&&Math.abs(u-origin.x)<2.2&&v>origin.y+3.38&&v<origin.y+4.95)return (i-1)/n;
      if(within(u,v,w)){entered=true;continue;}
      if(room(u,v,w)||atRoom&&w> -188)continue;
      if(outside(u,w)&&!jamb(u,w,v))continue;
      if(near&&!entered&&!jamb(u,w,v))continue;
      return (i-1)/n;
    }
    return entered||atRoom?1:null;
  }
  return {origin,name:'falls_passage',collar,mines:[],spans,lamps,gems,hub,rim,routes,lights,
    floor,bed,level,block,prop,crown,camera};
}
