// Town coordinates, metres. These courses go into the existing coast mesh.
// Collision and stonework share the same end stations. No per-frame meshes.
import * as THREE from 'three';
import { PLAZA_EXT, VILLAGE_ROADS, villageRoadY, RUM_HILL_EDGE } from './village.js';
import { pathGeometry, PARCEL } from '../tavern/parcel.js';

const slate=0xa39f95, blue=0xa59f95, ivory=0xbdbaaf, gilt=0xb0a99a;
const stones=[0xb6b4ad,0xbdbab1,0xc4c0b5,0xc3c0b7,0xb0aea5,0xbab7ad];


// Register a strip along local +x. The signed cross offset is -local z.
// Reuse the foot deck index for player, crew, pets and camera probes.
function strip(h,id,a,b,c,d,height){
  const {T,addDeck}=h,z=(c+d)/2,w=(d-c)/2;
  const ends=[T(a,z),T(b,z)], [x0,z0]=T(a,c),[x1,z1]=T(b,d);
  addDeck({id,hw:w+.00001,path:ends,ps:[0,b-a],
    bb:[Math.min(x0,x1)-.00001,Math.max(x0,x1)+.00001,Math.min(z0,z1)-.00001,Math.max(z0,z1)+.00001],
    yAt:s=>height(a+s,z), yAtO:(s,o)=>height(a+s,z-o)});
}

// Tint is per stone. Pack by existing island surface layer so trim, planks
// and cobble share the original wetness, shadow, snow and distance passes.
function batch({k,T}) {
  const bins=new Map();
  function tri(m,col,a,b,c) {
    if(!bins.has(m))bins.set(m,{points:[],colors:[]});
    const {points,colors}=bins.get(m);
    for(const [u,v,y] of [a,b,c]){
      const [x,z]=T(u,v);points.push(x,y,z);colors.push(col);
    }
  }
  function quad(m,col,a,b,c,d){tri(m,col,a,b,c);tri(m,col,a,c,d)}
  function rect(x0,x1,z0,z1,grade,off,col,m=11){
    const p=(x,z)=>[x,z,grade(x,z)+off];
    quad(m,col,p(x0,z0),p(x0,z1),p(x1,z1),p(x1,z0));
  }
  function flush(){
    for(const [mat,{points,colors}] of bins){
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));g.computeVertexNormals();
      const piece=k.add(g,(_,i)=>colors[i],{mat,outline:false});
      // Retag only raised stone courses, keeping exact batch keys, range
      // offsets, geometry and pivots so existing Build Mode edits still apply.
      if(mat===11 && piece?.attributes?.aMat){
        const {normal:n,aMat:a}=piece.attributes;
        for(let i=0;i<a.count;i++)if(n.getY(i)>.91)a.setX(i,10);
      }
    }
    bins.clear();
  }
  return {tri,quad,rect,flush};
}

// Light and dark halves are cut from one triangle fan. The ring abuts
// the points, avoiding stacks of concentric coplanar discs.
function rose({tri,quad},x,z,r,grade,offset=.024) {
  const n=32;
  const p=(i,w)=>{const a=i*Math.PI*2/n,u=x+Math.sin(a)*r*w,v=z+Math.cos(a)*r*w;
    return [u,v,grade(u,v)+offset]};
  const center=p(0,0);
  for(let i=0;i<n;i++){
    const arc=(a,b,t)=>quad(11,t,p(i,a),p(i,b),p(i+1,b),p(i+1,a));
    arc(.79,.84,gilt);arc(.84,.95,i%4===0?ivory:slate);arc(.95,1,ivory);
    const radius=j=>j%4===0?(j%8===0?.79:.59):.22;
    const a=p(i,radius(i)),b=p(i+1,radius(i+1));
    tri(11,i%4<2?ivory:gilt,center,a,b);
    if(radius(i)<.79)tri(11,blue,a,p(i,.79),p(i+1,.79));
    if(radius(i+1)<.79)tri(11,blue,a,p(i+1,.79),b);
  }
}

export function buildHarborPaving(h) {
  const {k,PV,CO,BT,low,H,T}=h;
  const Y=PV.STREET_Y, flat=()=>Y, {bwY}=PV, start=PV.SLAB.lx1;
  const layer=batch(h),{rect,quad,flush}=layer;
  let seed=934;
  const stone=()=>stones[(seed=Math.imul(seed,1664525)+1013904223>>>0)%stones.length];
  // All mitres meet at common stations, with no raised edging.
  function course(a,b,c,d,grade,vertical=false,pitch=1.34,off=.014){
    const n=Math.ceil((b-a)/(low?pitch*1.6:pitch));
    for(let i=0;i<n;i++){
      const u=a+(b-a)*i/n+.012,v=a+(b-a)*(i+1)/n-.012;
      if(vertical)rect(c,d,u,v,grade,off,stone());else rect(u,v,c,d,grade,off,stone());
    }
  }
  const detail=(id,fn)=>k.detail('harbor_'+id,()=>{fn();flush()});
  // Ashlar return from the plaza to the east fork. The former depression at
  // (105,0) was deeper than a walker's step and exposed the end of the mole.
  const foot=BT.RAMP.y0, edge=CO.MOLE_JOIN.lx0, board=bwY(edge);
  const east=x=>x<edge?Y+(board-Y)*(x-start)/(edge-start):Math.max(foot+.021,CO.moleJoinY(x,board));
  const knee=edge+(CO.MOLE.lx-edge)*(board-foot-.021)/(board-foot);
  const eastPlate=(id,a,b,c,d,y)=>{
    strip(h,id,a,b,c,d,y);
    rect(a,b,c,d,y,0,0xc9bfae,10);
    // Close the exposed north face along the low sand. No collision on trim.
    const pt=(x,l)=>[x,c,y(x,c)-l];
    quad(11,0x8e806d,pt(a,0),pt(b,0),pt(b,1.2),pt(a,1.2));
  };
  detail('east_landing',()=>{
    eastPlate('kraken_frontage',start,103,-22,-6,flat);
    const sections=[start,edge,knee,116,120];
    for(let i=1;i<sections.length;i++){
      const a=sections[i-1],b=sections[i],c=a>=116?-4:-6;
      // Fade the small joint between the flush shopfront and the fork.
      // Piecewise planar, along exactly the same diagonal as rect().
      const y=(x,z)=>{
        const u=(x-a)/(b-a), v=(z+6)/2;
        return Y+(east(b)-Y)*Math.min(u,v)+(east(a)-Y)*Math.max(0,v-u);
      };
      if(c===-6)eastPlate('fork_return_'+i,a,b,c,-4,y);
      eastPlate('fork_'+i,a,b,-4,0,east);
      course(a,b,-.61,-.24,east);
      course(a,b,-3.96,-3.56,east);
    }
    course(-21.94,-6,102.49,102.92,flat,true);
    rect(102.36,102.46,-22,-6,flat,.015,slate);
  });
  if(PV.VILLAGE_ON)detail('village_quay',()=>{
    const {lx0:a,lx1:b,lz1:c}=PLAZA_EXT;
    // Cut at the actual boardwalk grade break. Interpolate each stone bed
    // on its two triangles so the deck follows the draw mesh even sideways.
    const stop=PV.BOARDWALK.lxS, n=Math.ceil((stop-a)/2), pitch=(stop-a)/n;
    const y=(x,z)=>{
      const v=1-z/c;
      if(x>=stop)return Y+(bwY(stop)-Y)*v;
      const p=a+Math.floor((x-a)/pitch)*pitch, u=(x-p)/pitch;
      return Y+(bwY(p+pitch)-Y)*Math.min(u,v)+(bwY(p)-Y)*Math.max(0,v-u);
    };
    strip(h,'village_quay',a,b,c,0,y);
    for(let i=0;i<=n;i++){
      const u=i===n?stop:a+i*pitch,v=i===n?b:a+(i+1)*pitch;
      rect(u,v,c,0,y,0,0xb9b7ae,11);
      rect(u+.01,v-.01,c+.08,-.47,y,.012,stone());
      rect(u+.01,v-.01,-.41,-.07,y,.013,slate);
    }
    const top=(x,z)=>villageRoadY(x,z)??Y;
    for(const r of VILLAGE_ROADS){
      // Do not carry the south Rum Row edging across either lane mouth.
      // Its north verge is part of the same street and needs no second line.
      if(r.ax==='x'&&r.lz1<-115)continue;
      const vertical=r.ax==='z', a=vertical?r.lz0:r.lx0,b=vertical?r.lz1:Math.min(r.lx1,RUM_HILL_EDGE);
      const [l,u]=vertical?[r.lx0,r.lx1]:[r.lz0,r.lz1];
      const gates=vertical?[]:VILLAGE_ROADS.filter(q=>q.lz0===r.lz1).sort((p,q)=>p.lx0-q.lx0);
      const knots=vertical?[PLAZA_EXT.lz0-1.25]:[...r.K.map(([x])=>x),-12];
      function edge(first,last,e){
        // Never bridge a change of grade with a straight trim stone.
        let p=first;
        for(const t of [...knots,last]){
          if(t<=p || t>last)continue;
          course(p,t,e,e+.4,top,vertical,!vertical && p >= -12 ? .65 : 1.6,.019);
          p=t;
        }
      }
      edge(a,b,l+.63);
      let p=a;
      for(const q of gates){
        edge(p,q.lx0,u-1.03);
        p=q.lx1;
      }
      edge(p,b,u-1.03);
    }
  });
  detail('market_promenade',()=>{
    // Cross street through the clear line between palms and market lanterns.
    // Interrupt the bands at the main routes rather than paint over crossings.
    const cuts=PV.VILLAGE_ON?[-146,-120,-113,-71,-64,2.5,9.5,92.2,98.9,102.31]:[-54,2.5,9.5,92.2,98.9,102.31];
    for(let i=1;i<cuts.length;i+=2){
      const a=cuts[i-1],b=cuts[i];
      for(const s of [-1,1]){
        const z=-15.5+s*3.05;
        course(a,b,z-.24,z+.24,flat,false,1.53);
        rect(a,b,z+s*.36-.056,z+s*.36+.056,flat,.015,slate);
      }
    }
    const gates=[6,95.55,...(PV.VILLAGE_ON?[-116.5,-67.75]:[])];
    for(const x of gates){
      for(const s of [-1,1]){
        const p=x+s*3.05;
        course(-12, x<-54?-2:-.78,p-.24,p+.24,flat,true);
        course(x===6?-51:x>90?-39.7:-27.4,-19,p-.24,p+.24,flat,true);
      }
      rose(layer,x,-15.5,x===6?3:2.02,flat);
    }
    for(const x of [47,73.2]){
      for(const s of [-1,1])course(-29.55,-19,x+s*2.2-.18,x+s*2.2+.18,flat,true);
    }
    // Worn coping stones finish against the boardwalk without intersecting
    // the top of the original seawall.
    course(-54,99,-.75,-.06,flat,false,1.31,.017);
  });
  detail('pier_sills',()=>{
    for(const j of PV.JETTIES){
      const top=()=>j.y;
      for(const z of [9.2,PV.JETTY.lz1-1.15]){
        rect(j.lx-5.7,j.lx+5.7,z-.24,z+.24,top,.024,0x927558,27);
        for(const s of [-1,1])rect(j.lx-5.7,j.lx+5.7,z+s*.27-.023,z+s*.27+.023,top,.025,0x8f7559,0);
        for(let i=-5;i<=5;i++)rect(j.lx+i-.045,j.lx+i+.045,z-.045,z+.045,top,.035,0x9c8366,0);
      }
      for(const s of [-1,1]){
        const x=j.lx+s*4.9;
        for(let i=0;i<8;i++){
          const z=9.56+i*6;
          rect(x-.12,x+.12,z,z+5.93,top,.022,i%2?0x907659:0x8f7357,27);
        }
      }
    }
  });
  detail('light_walk',()=>{
    const cx=CO.MOLE.lx;
    const y=(x,z)=>CO.moleRunY(z);
    for(const s of [-1,1]){
      const l=cx+s*2.12;
      for(const [a,b] of [[8,16],[16,CO.MOLE.lz1-9.12]]){
        course(a,b,l-.28,l+.28,y,true,1.57,.017);
        rect(l-.053+s*.38,l+.053+s*.38,a,b,y,.018,slate);
      }
    }
    for(const z of [31,67,101])rose(layer,cx,z,1.23,y);
  });
  detail('battery_treads',()=>{
    // Uphill surface is native graded terrain, including the eased last cell.
    const y=(x,z)=>H(...T(x,z));
    for(let x=BT.RAMP.lx0;x<BT.RAMP.lx1;x+=2){
      for(const s of [-1,1]){
        const z=s*3.05;
        rect(x+.015,x+1.985,z-.42,z+.42,y,.022,stone());
        rect(x,x+2,z+s*.54-.07,z+s*.54+.07,y,.023,slate);
      }
    }
  });
  detail('kraken_sills',()=>{
    // Each mitre follows the same diagonal as the tavern's stone path.
    // A single long quad would cut below the walkable face through the bend.
    for(const {positions:p,topCount} of pathGeometry()){
      const mix=(j,k,t)=>[p[j]+(p[k]-p[j])*t+PARCEL.lx,p[j+2]+(p[k+2]-p[j+2])*t+PARCEL.lz,p[j+1]+(p[k+1]-p[j+1])*t+PARCEL.y+.016];
      for(let i=0;i<topCount;i+=6){
        const start=t=>mix(i,i+3,t), split=t=>mix(i+6,i+3,t), end=t=>mix(i+6,i+9,t);
        for(const [a,b,col] of [[.02,.092,ivory],[.105,.123,slate],[.877,.895,slate],[.908,.98,ivory]]){
          quad(11,col,start(a),start(b),split(b),split(a));
          quad(11,col,split(a),split(b),end(b),end(a));
        }
      }
    }
  });
}
