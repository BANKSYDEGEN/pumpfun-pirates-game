// Horizon-only impostors baked from the existing middle forest models.
// These never create trees, colliders or cover. Their roots ride the actual
// rendered chunk triangles, not an interpolated height on a coarser mesh.
import * as T from 'three';

export const HORIZON_FOREST=Object.freeze({
  // The full trees can fill their batch early and start thinning at 165m.
  // Let cards cover missing sites beyond the 86m combat buffer, even on High.
  low:Object.freeze({tile:15,min:96,max:960,cap:2400}),
  high:Object.freeze({tile:12,min:96,max:1280,cap:3800}),
});
const key=(x,z)=>x*4096+z;
const jitter=(x,z,k)=>(((Math.imul(x,16379)^Math.imul(z,9151))+(k*0x45d9f3b))>>>0)%997/997;
const rank=(x,z)=>((Math.imul(x,92837111)^Math.imul(z,689287499))>>>0);

// Deterministic samples are real existing vegetation spots. No invented,
// snapped or cloned trunks, including over trails, caves and settlements.
export function horizonSites(spots,rules,chunkFor){
  const cells=new Map(),s=rules.tile;
  for(const t of spots){
    const x=Math.floor(t[0]/s),z=Math.floor(t[2]/s),k=key(x,z);
    const ax=(x+.25+.5*jitter(x,z,111))*s,az=(z+.25+.5*jitter(z,x,233))*s;
    const d=(t[0]-ax)**2+(t[2]-az)**2,old=cells.get(k);
    if(old && (old.d<d || (old.d===d && (old.t[0]<t[0] || old.t[0]===t[0]&&old.t[2]<=t[2]))))continue;
    cells.set(k,{t,d,rank:rank(x,z)});
  }
  return Array.from(cells.values(),e=>({...e,chunk:chunkFor(e.t[0],e.t[2])}))
    .filter(e=>e.chunk).sort((a,b)=>a.rank-b.rank||a.t[0]-b.t[0]||a.t[2]-b.t[2]);
}

// Index the native tile triangles as they are emitted. This avoids rebuilding
// bins from the entire mesh when a streamed LOD first acquires a distant tree.
// Entries die with the chunk, including after terrain edits.
const grids=new WeakMap();
export function registerTerrainTiles(geo,x0,z0,pitch,cols,rows,offsets){
  grids.set(geo,{x0,z0,pitch,cols,rows,offsets,index:geo.index,position:geo.attributes.position});
}
function tileRange(geo,x,z){
  const grid=grids.get(geo);
  if(!grid||grid.index!==geo.index||grid.position!==geo.attributes.position)return null;
  const {x0,z0,pitch,cols,rows,offsets}=grid;
  // Include both sides of boundaries for vertical rays and for the existing
  // barycentric tolerance. A span crossing rows may include extra triangles.
  const u=(x-x0)/pitch,v=(z-z0)/pitch,pad=.00003;
  const a=Math.max(0,Math.floor(u-pad)),b=Math.max(0,Math.floor(v-pad));
  const c=Math.min(cols-1,Math.floor(u+pad)),d=Math.min(rows-1,Math.floor(v+pad));
  grid.start=a>c||b>d?0:offsets[b*cols+a];
  grid.end=a>c||b>d?0:offsets[d*cols+c+1];
  return grid;
}

// The scratch geometry shares the original attributes. Never touch a live
// terrain draw range or change the rendered mesh to accelerate a probe.
export function terrainProbeGeometry(geo,x,z,scratch){
  const range=tileRange(geo,x,z);
  if(!range||geo.drawRange.start!==0||geo.drawRange.count!==Infinity)return geo;
  scratch.setAttribute('position',geo.attributes.position);
  scratch.setIndex(geo.index);
  scratch.boundingSphere=geo.boundingSphere;
  scratch.setDrawRange(range.start,range.end-range.start);
  return scratch;
}

export function renderedTreeGround(geo,x,z){
  if(!geo?.attributes.position || !geo.index)return null;
  const range=tileRange(geo,x,z);
  const P=geo.attributes.position.array,I=geo.index.array;
  const end=range?range.end:I.length;
  // Preserve the original 16m bin boundaries for points within the edge
  // tolerance. Synthetic or cloned meshes can use the same exact full scan.
  const bx=Math.floor(x/16)*16,bz=Math.floor(z/16)*16;
  let highest=null;
  for(let i=range?range.start:0;i<end;i+=3){
    const a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3;
    const ax=P[a],az=P[a+2],ux=P[b]-ax,uz=P[b+2]-az,vx=P[c]-ax,vz=P[c+2]-az;
    const det=ux*vz-uz*vx,dx=x-ax,dz=z-az;
    if(Math.abs(det)<1e-8)continue;
    const u=(dx*vz-dz*vx)/det,v=(ux*dz-uz*dx)/det;
    if(u< -1e-5||v< -1e-5||u+v>1+1e-5)continue;
    if(Math.max(ax,P[b],P[c])<bx||Math.min(ax,P[b],P[c])>=bx+16||
       Math.max(az,P[b+2],P[c+2])<bz||Math.min(az,P[b+2],P[c+2])>=bz+16)continue;
    const y=P[a+1]+u*(P[b+1]-P[a+1])+v*(P[c+1]-P[a+1]);
    if(highest===null||y>highest)highest=y;
  }
  return highest;
}

// An atlas tile is 160x180, with padding, representing a 16x18m model
// rooted at y=0. Two perpendicular double-sided cards always have a
// silhouette from a ship; eight vertices and four triangles per tree.
export function horizonGeometry(cap){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([
    -8,-2,0,8,-2,0,-8,16,0,8,16,0,
    0,-2,8,0,-2,-8,0,16,8,0,16,-8,
  ],3));
  g.setAttribute('normal',new T.Float32BufferAttribute([0,0,1,0,0,1,0,0,1,0,0,1,1,0,0,1,0,0,1,0,0,1,0,0],3));
  g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,0,1,1,1,0,0,1,0,0,1,1,1],2));
  g.setIndex([0,1,2,2,1,3,4,5,6,6,5,7]);
  g.setAttribute('horizonForm',new T.InstancedBufferAttribute(new Float32Array(cap),1));
  return g;
}

// Instanced vegetation only draws the active prefix. Keep the largest
// still-pending range across refills until WebGLAttributes consumes it;
// a hidden bucket may shrink and regrow without an intervening draw.
export function uploadVegetationPrefix(attr,count){
  let end=Math.min(attr.array.length,count*attr.itemSize);
  if(end<=0)return false;
  for(const range of attr.updateRanges)end=Math.max(end,range.start+range.count);
  end=Math.min(attr.array.length,end);
  attr.clearUpdateRanges();
  attr.addUpdateRange(0,end);
  attr.needsUpdate=true;
  return true;
}
export function createHorizonForest({low=false}={}){
  const rules=low?HORIZON_FOREST.low:HORIZON_FOREST.high;
  let ready=false;
  // The old sparse anchors stay in use until the shared atlas has loaded.
  const mat=new T.MeshLambertMaterial({color:0xffffff,side:T.DoubleSide,alphaTest:.28});
  if(typeof Image!=='undefined'){
    const map=new T.TextureLoader().load('assets/island/tex/forest-horizon.webp',()=>{ready=true;},undefined,()=>{ready=false;});
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=1;mat.map=map;
  }
  const overhead={value:0};
  mat.name='forest_horizon';mat.customProgramCacheKey=()=>mat.name;
  mat.onBeforeCompile=s=>{
    // At steep sight angles turn the second crossed plane into a crown
    // using just the leafy part of its own atlas cell. Keep the same four
    // triangles, the rooted first plane and a stable per-tree orientation.
    s.uniforms.uOverhead=overhead;
    s.vertexShader='attribute float horizonForm; uniform float uOverhead;\n'+s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
      float crown=0.;
      if(uOverhead>0. && normal.x>.5){
        vec3 toEye=cameraPosition-(modelMatrix*instanceMatrix[3]).xyz;
        crown=smoothstep(.15,.70,toEye.y/max(length(toEye),1.));
      }
      #ifdef USE_MAP
        vMapUv=vec2((5.+170.*horizonForm+160.*vMapUv.x)/512.,(38.+180.*vMapUv.y)/256.);
        vMapUv.y=mix(vMapUv.y,(119.+80.*uv.y)/256.,crown);
      #endif`).replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
        objectNormal=normalize(mix(objectNormal,vec3(0.,1.,0.),crown));
      `).replace('#include <begin_vertex>',`#include <begin_vertex>
        transformed=mix(transformed,vec3(14.5*(.5-uv.y),10.4,position.z*1.17),crown);
      `);
  };
  const mesh=new T.InstancedMesh(horizonGeometry(rules.cap),mat,rules.cap);
  mesh.name='foot_trees_horizon';mesh.userData.noMerge=true;
  mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=false;mesh.count=0;mesh.visible=false;
  const m=new T.Matrix4(),p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3(),up=new T.Vector3(0,1,0),forms=mesh.geometry.attributes.horizonForm;
  const slots=new Array(rules.cap);
  let source=null,entries=[];
  function fill(spots,chunkFor,rendered,cx,cz,flight=false,eyeY=0){
    overhead.value=flight?1:0;
    if(!ready){mesh.visible=false;return;}
    if(spots!==source){
      entries=horizonSites(spots,rules,chunkFor);
      source=spots;
      slots.fill(null);
    }
    let n=0,dirty=false;
    for(const e of entries){
      if(n===rules.cap)break;
      const {t,chunk}=e;
      if(!chunk.mesh.visible||rendered.has(t))continue;
      const d=(t[0]-cx)**2+(t[2]-cz)**2+(flight?(t[1]-eyeY)**2:0);
      if(d<rules.min**2||(!flight&&d>=rules.max**2))continue;
      // Terrain edits and LOD changes replace the geometry. Store only its
      // id so the cache cannot keep disposed mobile chunks alive.
      const geo=chunk.mesh.geometry;
      if(e.groundId!==geo.id){
        e.y=renderedTreeGround(geo,t[0],t[2]);
        e.groundId=geo.id;
      }
      if(e.y===null||e.y<1.2)continue;
      if(slots[n]!==e || mesh.instanceMatrix.array[16*n+13]!==Math.fround(e.y-.3)){
        const scale=.75+t[3]*.55,tall=.9+t[3]*.3;
        s.set(scale,scale*tall,scale);p.set(t[0],e.y-.3,t[2]);q.setFromAxisAngle(up,t[3]*40);
        m.compose(p,q,s);mesh.setMatrixAt(n,m);
        forms.setX(n,Math.floor(t[3]*37)%3);
        slots[n]=e;dirty=true;
      }
      n++;
    }
    mesh.count=n;mesh.visible=n>0;
    if(dirty){uploadVegetationPrefix(mesh.instanceMatrix,n);uploadVegetationPrefix(forms,n);}
  }
  return {mesh,ready:()=>ready,fill,rules};
}

// Real canopy positions produce an inexpensive world-space occlusion field.
// It is a single channel, with mipmaps, not a second shadow-map pass. Penumbra
// from several trees overlaps softly; no geometry, lights or collision added.
export function bakeCanopyMask(spots,{x,z,w,h,size}){
  const bytes=new Uint8Array(size*size),mx=w/size,mz=h/size;
  for(const [kind,trees] of [['trees',spots.trees||[]],['palms',spots.palms||[]]]){
    for(const t of trees){
      const palm=kind==='palms',scale=palm?.85+.4*t[3]:.75+.55*t[3];
      const r=(palm?5.3:6.35)*scale,soft=r*1.32;
      // Shifting the soft centre a fraction of the lean adds less regular
      // silhouettes without changing the tree registry or close geometry.
      const cx=t[0]+Math.sin(t[3]*40)*.45*scale,cz=t[2]+Math.cos(t[3]*40)*.45*scale;
      const x0=Math.max(0,Math.floor((cx-soft-x)/mx)),x1=Math.min(size-1,Math.ceil((cx+soft-x)/mx));
      const z0=Math.max(0,Math.floor((cz-soft-z)/mz)),z1=Math.min(size-1,Math.ceil((cz+soft-z)/mz));
      for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
        const dx=(x+(i+.5)*mx-cx)/r,dz=(z+(j+.5)*mz-cz)/r,d2=dx*dx+dz*dz;
        if(d2>=1.75)continue;
        const edge=Math.max(0,Math.min(1,(1.75-d2)/1.45));
        const cover=.91*edge*edge*(3-2*edge);
        const n=j*size+i,old=bytes[n]/255;
        bytes[n]=Math.min(255,Math.round(255*(old+(1-old)*cover)));
      }
    }
  }
  return bytes;
}
export const canopyShadeWeight=(distance,low=false)=>{
  const v=Math.max(0,Math.min(1,(distance-9)/35));
  return low?.54:.16+.38*v*v*(3-2*v);
};
export function createCanopyShade({x,z,w,h,low=false}){
  const size=low?512:1024;
  const neutral=new T.DataTexture(new Uint8Array([0]),1,1,T.RedFormat);
  neutral.needsUpdate=true;
  const uniforms={uCanopyOcclusion:{value:neutral},uCanopyBounds:{value:new T.Vector4(x,z,1/w,1/h)}};
  let live=null;
  function update(spots){
    const bytes=bakeCanopyMask(spots,{x,z,w,h,size});
    if(live){live.image.data=bytes;live.needsUpdate=true;return;}
    live=new T.DataTexture(bytes,size,size,T.RedFormat);
    live.name='Island canopy occlusion';live.magFilter=T.LinearFilter;live.minFilter=T.LinearMipmapLinearFilter;
    live.generateMipmaps=true;live.needsUpdate=true;
    uniforms.uCanopyOcclusion.value=live;neutral.dispose();
  }
  return {uniforms,update,size};
}
