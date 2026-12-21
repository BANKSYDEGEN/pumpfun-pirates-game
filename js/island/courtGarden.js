// All vegetation is built in island metres. Plants are consolidated by
// streamable area and bed, never one Object3D or material per leaf.
import * as T from 'three';
import { COURT_DETAIL, FINISH, coat, finishMaterial } from './courtFinish.js';
import { addPalm } from './courtPalms.js';
import { addPlant } from './courtUnderstory.js';
import { addVine } from './courtFlowers.js';

const materials=[],pi=Math.PI;
const clock={value:0};
function greens(low){
  const i=low?0:1;
  if(materials[i])return materials[i];
  const src=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.83});
  const mat=finishMaterial(src,low,undefined,true);
  const surface=mat.onBeforeCompile;
  mat.onBeforeCompile=(shader,renderer)=>{
    surface(shader,renderer);
    shader.uniforms.courtWind=clock;
    shader.vertexShader='uniform float courtWind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      // One continuous displacement across all joined edges. Rigid stems
      // stay still and only the leaf tips catch the second flutter.
      float tip=step(7.5,aCourt.z)*(1.-step(10.5,aCourt.z))*clamp(aCourt.y,0.,1.);
      float wind=sin(dot(position.xz,vec2(.65,.44))+courtWind*1.08+position.y*.55);
      transformed.xz+=vec2(.015,.009)*wind*tip*tip;
    `);
  };
  return materials[i]=mat;
}
export function bindFoliage(mesh,low){
  mesh.material=greens(low);
  mesh.onBeforeRender=()=>{clock.value=(performance.now()*.001)%4096;};
}
export function garden(){
  const xyz=[],rgb=[],surface=[],tint=new T.Color();
  function tri(a,b,c,hex,kind){
    const id=FINISH[kind]??15;
    tint.setHex(hex);
    for(const p of [a,b,c]){
      xyz.push(p[0],p[1],p[2]);
      rgb.push(Math.round(tint.r*255),Math.round(tint.g*255),Math.round(tint.b*255));
      surface.push(p[3]??p[0],p[4]??p[1],id);
    }
  }
  function quad(a,b,c,d,color,kind){tri(a,b,c,color,kind);tri(a,c,d,color,kind);}
  function finish(root,name,low){
    if(!xyz.length)return;
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('color',new T.Uint8BufferAttribute(rgb,3,true));
    geo.setAttribute('aCourt',new T.Float32BufferAttribute(surface,3));
    geo.computeVertexNormals();
    const n=geo.attributes.normal.array;
    geo.setAttribute('normal',new T.BufferAttribute(Int8Array.from(n,v=>Math.round(v*127)),3,true));
    geo.computeBoundingSphere();
    const mesh=new T.Mesh(geo,greens(low));
    mesh.name='court_'+name;
    mesh.userData.botany=true;mesh.userData.noMerge=true;
    mesh.castShadow=!low;mesh.receiveShadow=true;
    bindFoliage(mesh,low);
    root.add(mesh);return mesh;
  }
  return {tri,quad,finish};
}
// The same builder emits the flowers at the exact socket of every
// planter in each rotated stair frame. The kit owns their lifetime.
export function plantBox(k,matrix,low,s,o,y,sign,seed){
  if(!COURT_DETAIL||typeof k.build!=='function')return false;
  const pos=new T.Vector3(s,y,o).applyMatrix4(matrix);
  const yaw=Math.atan2(matrix.elements[8],matrix.elements[10])+(sign===1?0:pi);
  const beds=k.courtBeds??(k.courtBeds=[]);
  beds.push({pos,yaw,seed});
  k.finishBeds=group=>{
    const g=garden();
    for(const {pos:p,yaw:a,seed:t} of beds)addVine(g,p.x,p.y,p.z,a,1.35,.79,t,low);
    g.finish(group,'flower_boxes',low);
    // Crown Stair is part of the larger arena kit. Only mark its own
    // triangle runs, leaving the arena, shops and spectators untouched.
    const entry=group.userData.kitItems?.get('coli_castle_stair');
    if(entry){
      const ranges=new Map();
      for(const [mesh,start,count] of entry.ranges)if(!mesh.userData.outline){
        if(!ranges.has(mesh))ranges.set(mesh,[]);
        ranges.get(mesh).push([start,count]);
      }
      for(const [mesh,spans] of ranges)coat(mesh,low,'crown',spans);
    }
    k.courtBeds=null;
  };
  return true;
}

// Slide the foliage back from the edge where the path changes direction.
// The plant origins are sampled on grade, including the outer stair bank.
const bluff=[[-426.5,-67.8,7.2],[-421.6,-68.8,8.8],[-414.4,-66.6,6.8],[-405.6,-68.6,8.6],[-399.3,-68.1,8.1]];
const valley=[[-436.9,-101.8,8.2],[-429.4,-110.6,8.8],[-422.3,-115.8,7.1],[-423.7,-122.3,9.1],[-409.2,-106.4,7.2],[-402.5,-101.7,9.1]];
export function treeBases(){return [...bluff,...valley];}
function rng(seed){
  let n=seed;return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
}
function bed(g,H,x,z,h,seed,low,count,near){
  const rnd=rng(seed*3749+883);
  const type=['fern','grass','ti','bromeliad','ginger','grass','banana'];
  for(let j=0;j<count;j++){
    const t=j*2.39996+seed,d=j===0?0:(.32+.78*rnd())*h;
    const u=x+d*Math.cos(t),v=z+d*Math.sin(t);
    const i=j===0?6:Math.floor(rnd()*6),k=type[i];
    const size=[.82,.43,1.03,.62,1.22,.49,2.04][i]*h*(.69+.44*rnd());
    if(low&&j>=4)break;
    const y=H(u,v);
    if(y<.35)continue;
    addPlant(g,k,u,y-.028,v,size,seed*83+j,low||!near||j>5);
  }
}
export function* hillGardens(root,H,low,C){
  if(!COURT_DETAIL)return;
  const layers=[bluff,valley];
  for(let j=0;j<layers.length;j++){
    const g=garden();
    for(const [i,[x,z,h]] of layers[j].entries()){
      const y=H(x,z);
      if(y<=.55)continue;
      addPalm(g,x,y,z,h,87+i*37+j,low||i===3);
      bed(g,H,x,z,1.17,i*17+j+3,low,10,true);
      if(i%2===1)yield;
    }
    if(!j){
      for(let i=0;i<20;i++){
        const x=-426.45+i*1.47,z=-69.37+1.03*Math.sin(i*2.8);
        bed(g,H,x,z,1.1+.26*Math.cos(i*1.4),70+i,low,7,i%3===0);
        if(i%6===0)yield;
      }
      // Upper tier on the exposed slope, below the fortress wall.
      for(let i=0;i<12;i++)bed(g,H,-425+i*2.26,-64.9+.78*Math.cos(i),1.16,320+i,low,6,false);
    }else{
      for(let i=0;i<11;i++){
        const s=(i+.45)/11*C.L;
        for(const side of [-1,1]){
          const [x,z]=C.side(s,side*4.68);
          if(z>-96.8||z<-124||x>-407)continue;
          bed(g,H,x,z,.81,380+i*3+side,low,6,i%4===1);
        }
        if(i%3===0)yield;
      }
    }
    g.finish(root,j?'climb_garden':'bluff_garden',low);
    yield;
  }
}

export function villageGarden(root,H,low,palms){
  if(!COURT_DETAIL)return;
  const g=garden();
  for(const [i,[x,z,h]] of palms.entries()){
    addPalm(g,x,H(x,z),z,h,171+i*283,low);
    bed(g,H,x,z,.76,710+i,low,8,true);
  }
  // The well remains clear. Small plantings mark the outside of the fork.
  for(const [i,[x,z]] of [[-406,-113.84],[-401.3,-114.1],[-399.6,-124.5],[-398.6,-138.5],[-403.4,-123.1]].entries())
    bed(g,H,x,z,.78,i+308,low,7,true);
  // At each cottage use the side opposite its garden walk. The next
  // clusters sit in the green wedges between paths to the well.
  const sides=[[-371.88,-152.94],[-362.97,-143.24],[-366.36,-119.94],[-394.35,-112.7]];
  const green=[[-397,-127.2],[-386.9,-126.55],[-382,-140.1],[-392.6,-143.6],[-378.6,-131.47],[-399.2,-136.6]];
  for(const [i,[x,z]] of [...sides,...green].entries())
    bed(g,H,x,z,i<4?.92:.57,580+i,low,8,i<4);
  g.finish(root,'village_garden',low);
}
