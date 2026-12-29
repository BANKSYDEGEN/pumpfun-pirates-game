// The public approach departs the existing yellow trail at its foothill
// shoulder and ends at the unchanged treasure cave interaction threshold.
// It only paints the existing slope; the cave room, altar and region stay put.
export const SKULL_FOOTPATH=Object.freeze({id:'skull_public_approach',pave:false,grade:false,hw:2.6,pts:Object.freeze([
  [120.50511275736729,143.50183002754474],[116,146.25],[112,147.7],[107.5,148.2],[103.7,148.5],
  [100,150],[96.3,151.9],[94.1,154.0],[93.8,159.4],[94,166],[94,172.8],[92.2,176.3],[90,180],
].map(Object.freeze))});

// Three foot routes converge on the north stair. Coordinates are island
// metres. Keep the crest on the native 4 m grid, including the post pad.
export const YELLOW_PEAK=Object.freeze({x:92,y:144,z:288});
const track=(id,pts)=>({id:'yellow_'+id,pave:false,grade:false,hw:2.8,pts});
export const peakPaths=[
  track('west',[[63,150],[60,156],[54,168],[48,183],[48,197],[52,212],
    [55,230],[58,244],[61,257],[70,268],[78,275],[84,277],[88.66,282]]),
  track('cave',[[94,166],[85,163],[74,162],[64,164],[54,168]]),
  // The mouth's existing ledge reaches the first fork on solid stone.
  track('east',[[111,200],[117,198],[123,198],[129,205],[132,219],
    [138,234],[145,250],[148,264],[145,272],[135,278],[121,282],
    [109,280],[101,276],[94,276],[88.66,282]]),
  track('south',[[40,540],[38,526],[39,512],[45,502],[52,494],
    [47,484],[46,474],[52,463],[60,453],[61,446],[57,438],[57,429],
    [64,417],[73,410],[74,402],[72,391],[74,379],[75,368],[66,362],
    [56,358],[53,349],[60,338],[72,326],[78,314],[79,300],[78,289],
    [79,281],[84,277],[88.66,282]])
];

const ease=(a,b,x)=>{
  const u=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return u*u*(3-2*u);
};
const mix=(a,b,t)=>a+(b-a)*t;
function profile(knots,v){
  for(let i=1;i<knots.length;i++){
    const [x,a]=knots[i-1],[y,b]=knots[i];
    if(v<=y)return mix(a,b,Math.max(0,(v-x)/(y-x)));
  }
  return knots.at(-1)[1];
}
const wGrade=[[150,105.4],[168,106.3],[186,111],[204,113],[224,119.6],
  [246,128.6],[260,135.1],[272,142.2],[276,144]];
const sGrade=[[302,144],[310,140.8],[332,126.8],[355,111.5],[376,99.3],
  [394,88.8],[416,76.9],[438,62.8],[459,48.1],[472,38],[492,24.7],
  [508,14.6],[526,7.8],[540,3.7]];

// Build once during island generation. A broad asymmetric shoulder carries
// the east traverse. Smooth the cut banks into the old ridge before fitting
// the crown over the hall. Both lower mine lips keep their own profiles.
export function fitPeak(read,write,curve,step,mainSide=null){
  const tracks=peakPaths.map(p=>{
    const points=curve(p.pts,false,3),edges=[];let length=0;
    for(let k=1;k<points.length;k++){
      const [x,z]=points[k-1],dx=points[k][0]-x,dz=points[k][1]-z;
      const d=Math.hypot(dx,dz);
      if(d>0)edges.push({x,z,dx,dz,d,offset:length});
      length+=d;
    }
    // Measure height stations along the switchbacks. A world-Z grade
    // banks every diagonal corner toward the cliff on the south route.
    const grade=p.id==='yellow_south'?sGrade:p.id==='yellow_west'?wGrade:null;
    const stations=grade?.map(([z,h])=>{
      const e=edges.find(e=>(z-e.z)*(z-e.z-e.dz)<=0 && Math.abs(e.dz)>1e-6);
      return [e?e.offset+e.d*(z-e.z)/e.dz:length,h];
    }).sort((a,b)=>a[0]-b[0]);
    return {id:p.id,edges,length,stations};
  });
  const width=51,depth=105,baseX=0,baseZ=136;
  const heights=new Float64Array(width*depth),pin=new Float32Array(heights.length);
  for(let j=0;j<depth;j++)for(let i=0;i<width;i++){
    const x=baseX+i*step,z=baseZ+j*step,q=j*width+i;
    const h=heights[q]=read(x,z);
    if(i===0||j===0||i===width-1||j===depth-1||h<2.1)continue;
    const west=ease(148,160,z)*(1-ease(66,79,x));
    const shelf=ease(112,116,x)*ease(182,196,z)*(1-ease(202,210,z)*(1-ease(116,126,x)));
    const upper=ease(216,242,z);
    const preserve=Math.max(west,shelf,upper)*(1-ease(514,534,z))*
      ease(22,39,x)*(1-ease(162,197,x))*(1-ease(365,380,z)*ease(121,148,x));
    const feeder=ease(153,160,z)*(1-ease(166,174,z))*(1-ease(82,94,x));
    const trunk=mainSide?ease(6.6,12,Math.abs(mainSide(x,z))):1;
    const approach=ease(29,34,x)*(1-ease(46,55,x))*ease(490,508,z)*(1-ease(531,541,z));
    const weight=Math.max(preserve,feeder,approach)*trunk;
    if(weight<=0)continue;
    const radius=Math.hypot(x-YELLOW_PEAK.x,z-YELLOW_PEAK.z);
    const dome=(a,b,c,d)=>Math.exp(-(((x-a)/c)**2+((z-b)/d)**2));
    const ridge=h+upper*(28*dome(96,288,56,59)-27*dome(86,249,40,31)
      +42*dome(142,265,38,58)+11*dome(72,335,39,55));
    let target=ridge,priority=0;
    for(const {id,edges,length,stations} of tracks){
      let best=48*48,along=0;
      for(const edge of edges){
        const u=x-edge.x,v=z-edge.z;
        if(Math.abs(u)>52||Math.abs(v)>52)continue;
        const t=Math.min(1,Math.max(0,(u*edge.dx+v*edge.dz)/(edge.d*edge.d)));
        const d=(u-edge.dx*t)**2+(v-edge.dz*t)**2;
        if(d<best){best=d;along=edge.offset+edge.d*t;}
      }
      const distance=Math.sqrt(best);
      const east=id==='yellow_east',south=id==='yellow_south',cave=id==='yellow_cave';
      const bank=cave?13:east?44:south?30:28;
      if(distance>=bank)continue;
      const blend=1-ease(cave?5.8:7.6,bank,distance);
      const level=east?profile([[0,107.1],[14,106.8],[42,114.3],[76,124.9],[98,132.8],
        [length-21,143.6],[length-14,144]],along)
        :cave?106.3-4.2*(1-along/length):profile(stations,along);
      // Gentle drainage at the edges, wider, irregular shoulders beyond.
      const road=level-Math.min(distance,5)*.006;
      if(blend>priority){
        target=mix(ridge,road,blend);
        priority=blend;
      }
    }
    const pad=1-ease(14.3,34,radius);
    target=mix(target,YELLOW_PEAK.y,pad);
    // Preserve the existing outcrop directly above the skull tunnel.
    const neck=ease(4,18,Math.hypot(x-90,z-250));
    heights[q]=mix(h,target,weight*neck);
    pin[q]=weight*neck*(1-pad)*(1-priority*.94);
  }
  // Fair both sides of each bench with a short, bounded diffusion pass.
  // This retains the natural stone ribs outside the trail, with no floating
  // path mesh, collider override or change to the player's slope limit.
  for(let round=0;round<5;round++){
    const prev=heights.slice();
    for(let q=width+1;q<heights.length-width-1;q++)if(pin[q]){
      const near=(prev[q-1]+prev[q+1]+prev[q-width]+prev[q+width])*.25;
      heights[q]=mix(prev[q],near,.86*pin[q]);
    }
  }
  for(let j=1;j<depth-1;j++)for(let i=1;i<width-1;i++){
    const x=baseX+i*step,z=baseZ+j*step,h=heights[j*width+i];
    if(Math.abs(h-read(x,z))>.0001)write(x,z,h);
  }
}

// The carving looks north. Its highest point is 31.46 m above the hall.
// Bring the spine forward over the chamber and roll the rock down on each
// side of the face, staying inside the two paths and the east tunnel exit.
export function fitSkullSpur(s,read,write,step){
  const crest=[[184,33.9],[188,35.7],[196,38.2],[208,38.4],[220,37.3],[236,35.9],[248,35]];
  for(let z=168;z<248;z+=step)for(let x=52;x<108;x+=step){
    const u=x-s.x,d=z-s.z;
    const fold=.86*Math.sin(.33*u+.12*d)+.54*Math.sin(.43*d-.17*u);
    const flank=u<0 ? 1-ease(16,35+.1*d,-u) : 1-ease(11.4,18,u);
    const cheek=ease(6,14,Math.abs(u));
    // Draw the bed back behind the deep eye sockets. The exposed strata
    // below bridge the last few metres over the brow without raising the sill.
    const lip=mix(ease(-4,4.6,d),ease(u<0?-16:-10,1,d+fold),cheek);
    const weight=flank*lip*(1-ease(29,60,d));
    if(weight<=0)continue;
    const h=read(x,z),top=s.y+profile(crest,z)+fold-.014*(u+1.8)**2;
    const y=mix(h,Math.max(h,top),weight);
    if(y>h+.0001)write(x,z,y);
  }
}

// Local space of the skull, with +Z facing the approach. A closed limestone
// shelf joins the summit to the carved forehead and continues into both
// shoulders. Its collision and visible rock share the same triangles.
export function addSkullShelf(T,gate,index){
  const pos=[],ink=[],info=[],ix=[];
  const n=64,rows=17;
  for(let i=0;i<=n;i++){
    const x=-14+33*i/n,a=Math.abs(x),s=x<0?-1:1;
    const ridge=.69*Math.sin(.46*x)+.49*Math.sin(1.43*x+.42)+.17*Math.cos(3.7*x);
    const off=ease(6,15,a),wing=ease(8,s<0?14:19,a);
    const y=27.3-.037*x*x-9.6*off+.72*ridge;
    const top=37.8-.012*x*x-(s<0?16:9)*wing+.42*ridge;
    const nose=9.7+ridge*.76+off*2.2-(s<0?10:6)*wing;
    // From the recessed soffit to the upper slope. Carry the rear
    // INTO the native hillside, not a vertical exposed cap at z=-9.
    const section=[[-8,.20],[1,.03],[nose-2.4,0],[nose-.68,.065],
      [nose,.20],[nose-.82,.31],[nose-.42,.38],[nose-1.18,.51],
      [nose-2.33,.56],[3.1,.81],[-3.8,1],[-8,.87],[-12,.67],[-16,.46],[-20,.27],[-24,.06],[-24,-.20]];
    for(let j=0;j<rows;j++){
      const [z,v]=section[j],b=Math.sin(1.24*x+.31*j)+.47*Math.sin(x*3.69+j*1.52);
      // Above the drip line, match the open slope. Surface 9 samples the
      // same weathering map as the cave without its deep interior shadow.
      const light=[.14,.23,.34,.6,.9,.62,.94,.94,.99,1,1,.97,.94,.91,.88,.85,.79][j];
      const c=new T.Color(0x817562).lerp(new T.Color(0x808172),.39*ease(6,10,j+ridge-.12*a))
        .multiplyScalar(light*(1+.13*b));
      pos.push(x,mix(y,top,v)+(j>=9?.09:.23)*b,z+.32*b);
      ink.push(c.r,c.g,c.b);info.push(255,255,9);
      if(i){
        const p=i*rows+j,q=i*rows+(j+1)%rows;
        ix.push(p-rows,p,q,p-rows,q,q-rows);
      }
    }
  }
  for(let j=1;j<rows-1;j++){
    const p=n*rows;
    ix.push(0,j,j+1,p,p+j+1,p+j);
  }
  // Bedding breaks into offset ribs beside the carving. Root the lower
  // courses below the slope, with a clear aisle to either side of the jaw.
  function rib(cx,cz,w,depth,base,peak,lean){
    const start=pos.length/3,count=14,levels=[0,.26,.49,.55,.78,.93,1];
    for(let i=0;i<levels.length;i++){
      const f=levels[i],r=[1.05,1,.94,.86,.93,.83,.49][i];
      for(let j=0;j<count;j++){
        const angle=j*Math.PI*2/count;
        const crack=.5*Math.sin(j*2.2+cx)+.36*Math.cos(3*j+f*3.4+cx);
        const x=cx+f*lean+w*Math.cos(angle)*(r+.10*crack);
        const z=cz-2.4*f+depth*Math.sin(angle)*(r+.13*crack);
        const y=mix(base,peak,f)+.44*crack-.31*(x-cx)+.18*Math.sin(1.22*x);
        const c=new T.Color(0x887865).lerp(new T.Color(0x676e3c),ease(.76,1,f)*.76)
          .multiplyScalar((.87+.13*crack)*(i===2?.69:1));
        pos.push(x,y,z);ink.push(c.r,c.g,c.b);info.push(255,255,2);
        if(i){
          const p=start+i*count+j,q=start+i*count+(j+1)%count;
          ix.push(p-count,p,q,q,q-count,p-count);
        }
      }
    }
    const end=start+(levels.length-1)*count;
    for(let j=1;j<count-1;j++)ix.push(start,start+j,start+j+1,end,end+j+1,end+j);
  }
  rib(-12.6,4,2.3,5.8,-4,20.9,1.15);
  rib(-11.9,3.2,2.9,4.6,5,28.6,1.6);
  rib(13.9,3.7,4.4,6.1,-4,23.8,-2.1);
  rib(12,3.9,2.8,4.4,6,29.3,-.9);
  rib(19.5,2.4,6.1,6.8,-4,18,-3.2);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(ink,3));
  g.setAttribute('aWeather',new T.Uint8BufferAttribute(info,3,true));
  g.setIndex(ix);g.computeVertexNormals();g.computeBoundingSphere();
  index?.add(g,true);
  const shelf=new T.Mesh(g,gate.group.getObjectByName('skull_bone').material);
  shelf.name='skull_hillside';shelf.userData.noMerge=true;
  shelf.castShadow=shelf.receiveShadow=true;gate.group.add(shelf);
  return shelf;
}
