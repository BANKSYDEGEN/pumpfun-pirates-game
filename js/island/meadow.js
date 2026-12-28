// Optional two-density opaque meadow. Shared with the already-rendered flower
// program: no shader variant, texture, shadow, collision or network state.
import * as THREE from 'three';
const SPACING=.52;
// Local blade height is deliberately taller than the physical blade. The
// existing flower vertex program uses y^2 for its wind weights; compensating
// instance Y gives continuous visible sway without touching that program.
const WIND_HEIGHT=1.65;
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
const rand=(x,z,s)=>{let v=Math.imul(x,1597334677)^Math.imul(z,3812015801)^s;v=Math.imul(v^(v>>>16),0x7feb352d);v=Math.imul(v^(v>>>15),0x846ca68b);return ((v^(v>>>16))>>>0)/4294967296;};
export function meadowTier(low,ultra,xr){return low?0:xr?11:ultra?19:15;}
export function meadowBlades(){
 const p=[],c=[],idx=[],col=new THREE.Color();
 const push=(x,y,z,t)=>{p.push(x,y*WIND_HEIGHT,z);col.setHex(t);c.push(col.r,col.g,col.b);};
 // Uneven tussock: short interior leaves, long arching outer ones; narrow,
 // unequal sides and distinct deep-green roots. Keep the previous 35 vertices
 // and 21 opaque triangles, with no billboard/alpha fringe.
 const heights=[.29,.46,.57,.36,.25,.52,.41];
 const tones=[0x718849,0x8a9d51,0x89955a,0x81964a,0x607b39,0xa2a06b,0x8b9756];
 const tips=[0x8da057,0xa0ad64,0xb3b68a,0x91a45c,0x839446,0xbfb18c,0xa4ad70];
 for(let i=0;i<7;i++){
   const a=i*2.39996+(rand(i,7,23)-.5)*.85;
   const dir=a+(rand(i,7,11)-.5)*1.65,dx=Math.cos(dir),dz=Math.sin(dir);
   const r=.166*Math.sqrt((i+.35)/7)*(.68+.32*rand(i,7,9)),rx=Math.cos(a)*r,rz=Math.sin(a)*r;
   const h=heights[i],w=.016+.008*rand(i,7,3),bend=.09+.18*rand(i,7,4);
   const mid=.43+.11*rand(i,7,8),b=.18+.09*rand(i,7,14),asym=.74+.2*rand(i,7,21);
   const base=p.length/3;
   push(rx-dz*w,0,rz+dx*w,0x344d22);push(rx+dz*w*asym,0,rz-dx*w*asym,0x405a29);
   push(rx+dx*bend*b-dz*w*.82,h*mid,rz+dz*bend*b+dx*w*.82,tones[i]);
   push(rx+dx*bend*b+dz*w*.56,h*mid,rz+dz*bend*b-dx*w*.56,tones[i]);
   push(rx+dx*bend,h,rz+dz*bend,tips[i]);
   idx.push(base,base+1,base+2,base+1,base+3,base+2,base+2,base+3,base+4);
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
 g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setIndex(idx);g.computeVertexNormals();
 return g;
}
// The close field keeps its original 7 curved blades/21 triangles and
// physical contact. Five wider, simpler opaque leaves cover the distance
// where that detail cannot be resolved. No billboards, texture or new shader.
export function meadowDistantBlades(){
 const p=[],c=[],idx=[],col=new THREE.Color();
 const push=(x,y,z,t)=>{p.push(x,y*WIND_HEIGHT,z);col.setHex(t);c.push(col.r,col.g,col.b);};
 const heights=[.32,.47,.39,.51,.29],tips=[0x81974c,0x94a359,0x84934e,0xa6aa6d,0x788f45];
 for(let i=0;i<5;i++){
   const a=i*2.39996+(rand(i,17,23)-.5)*.9,dx=Math.cos(a),dz=Math.sin(a);
   const r=.23+.13*rand(i,17,9),rx=Math.cos(a)*r,rz=Math.sin(a)*r;
   const bend=.13+.22*rand(i,17,4),w=.026+.012*rand(i,17,3),base=p.length/3;
   push(rx-dz*w,0,rz+dx*w,0x344d22);push(rx+dz*w*.76,0,rz-dx*w*.76,0x405a29);
   push(rx+dx*bend,heights[i],rz+dz*bend,tips[i]);idx.push(base,base+1,base+2);
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
 g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setIndex(idx);g.computeVertexNormals();
 return g;
}
const radius=(size,spacing)=>(size*.5-.35)*spacing;
export function meadowCoverage(ultra,xr=false){
 const near=radius(meadowTier(false,ultra,xr),SPACING);
 // High: 11.8m, Ultra: 17m. XR retains the original budget and near field.
 return xr?{near,far:0,spacing:0,side:0}:ultra?{near,far:radius(33,1.05),spacing:1.05,side:33}:{near,far:radius(25,.97),spacing:.97,side:25};
}
// Each tier owns a stationary world lattice. Placement work is shared below,
// including the original 3 rendered-terrain height reads per eligible root.
export function createMeadow({root,material,low=false,ultra=false,allow,height}){
 const sizeMax=meadowTier(low,ultra,false);if(!sizeMax||!material)return null;
 const coverage=meadowCoverage(ultra);
 const pos=new THREE.Vector3(),rot=new THREE.Quaternion(),heading=new THREE.Quaternion(),normal=new THREE.Vector3(),up=new THREE.Vector3(0,1,0),scaleV=new THREE.Vector3(),mat=new THREE.Matrix4(),color=new THREE.Color();
 function layer(name,g,cap,spacing,distant){
   const mesh=new THREE.InstancedMesh(g,material,cap);
   mesh.name=name;mesh.frustumCulled=false;mesh.visible=false;mesh.count=0;mesh.raycast=()=>{};root.add(mesh);
   mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
   mesh.setColorAt(0,new THREE.Color(0xffffff));mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
   const cache=new Map();let queue=[],cx,cz,side=0,revision,lastUpdate=-Infinity,settlesAt=-Infinity,dirty=true;
   let lastX=NaN,lastY=NaN,lastZ=NaN,lastStorm=NaN,lastWinter=NaN;
   function hide(){mesh.visible=false;mesh.count=0;if(side){side=0;queue=[];cache.clear();}lastUpdate=-Infinity;settlesAt=-Infinity;dirty=true;}
   function prepare(w,size,rev){
     const x=Math.floor(w.x/spacing),z=Math.floor(w.z/spacing);
     if(x===cx&&z===cz&&size===side&&rev===revision)return;
     const reset=rev!==revision||side!==size;
     // A cell's jittered root cannot enter this disk from *any* position
     // in the current player grid cell once both axis gaps exceed it.
     // Skip those invisible square-grid corners without changing any
     // visible root, even right at a grid boundary.
     const reach=radius(size,spacing)/spacing,reachSq=reach*reach;
     const pastEdge=(i,j)=>{
       if(!distant)return false;
       const dx=Math.max(0,Math.abs(i)-.90),dz=Math.max(0,Math.abs(j)-.90);
       return dx*dx+dz*dz>reachSq;
     };
     if(reset){cache.clear();revision=rev;settlesAt=-Infinity;mesh.visible=false;mesh.count=0;}
     else for(const [k,a] of cache)if(Math.abs(a.i-x)>(size>>1)||Math.abs(a.j-z)>(size>>1)||pastEdge(a.i-x,a.j-z))cache.delete(k);
     cx=x;cz=z;side=size;queue=[];
     for(let j=-(size>>1);j<=(size>>1);j++)for(let i=-(size>>1);i<=(size>>1);i++){
       const gx=x+i,gz=z+j,key=gx+','+gz,d=i*i+j*j;
       // The sparse ring's hidden centre is last in its placement queue.
       if(!pastEdge(i,j)&&!cache.has(key))queue.push({i:gx,j:gz,key,d:d+(distant&&Math.sqrt(d)*spacing<coverage.near*.50?size*size:0)});
     }
     queue.sort((a,b)=>b.d-a.d);dirty=true;
     if(reset||!distant)lastUpdate=-Infinity;
   }
   function fill(budget,t){
     for(;budget>0&&queue.length;budget--){
       const {i,j,key}=queue.pop(),px=(i+.12+.76*rand(i,j,159))*spacing,pz=(j+.12+.76*rand(j,i,831))*spacing;
       const record={i,j};cache.set(key,record);
       if(!allow(px,pz))continue;
       const y=height(px,pz),right=height(px+.16,pz),front=height(px,pz+.16);
       if(!Number.isFinite(y)||!Number.isFinite(right)||!Number.isFinite(front))continue;
       const dx=(right-y)/.16,dz=(front-y)/.16;if(dx*dx+dz*dz>.49)continue;
       normal.set(-dx,1,-dz).normalize();rot.setFromUnitVectors(up,normal);
       heading.setFromAxisAngle(up,(rand(i,j,8921)-.5)*2.0);rot.multiply(heading);
       Object.assign(record,{x:px,y,z:pz,baseRot:rot.clone(),
         size:(.84+.19*Math.sin(px*.91+pz*.27))*(.75+.53*rand(i,j,452)),born:t,
         radius:.83+.17*rand(i,j,901),tint:.86+.14*rand(i,j,123)});
       settlesAt=Math.max(settlesAt,t+.35);dirty=true;
     }
     return budget;
   }
   function draw(w,t,opts){
     const storm=clamp(opts.storm||0),winter=opts.winter?1:0;
     const moved=Math.abs(w.x-lastX)+Math.abs(w.z-lastZ)>(distant?.35:.022)||(!distant&&Math.abs(w.y-lastY)>.03);
     const changed=moved||Math.abs(storm-lastStorm)>.018||winter!==lastWinter;
     if(!dirty&&!changed&&lastUpdate>=settlesAt)return;
     if(t-lastUpdate<(distant?.20:.1))return;
     lastUpdate=t;lastX=w.x;lastY=w.y;lastZ=w.z;lastStorm=storm;lastWinter=winter;dirty=false;
     const outer=radius(side,spacing),inner=outer*(distant?.48:.56);
     let n=0;
     for(const a of cache.values()){
       if(a.x===undefined)continue;
       const dx=a.x-w.x,dz=a.z-w.z,d=Math.hypot(dx,dz),r=outer*a.radius;
       // Overlap the near fade rather than exposing a ring seam. Decrease
       // both dimensions smoothly over half the distant radius (with
       // deterministic variation in each root's outer limit).
       const handoff=distant?smooth((d-coverage.near*.46)/(coverage.near*.52)):1;
       const grow=handoff*(1-smooth((d-inner)/Math.max(.15,r-inner)))*smooth((t-a.born)/.35);
       if(grow<.035)continue;
       const contact=distant?0:(1-smooth((d-.10)/.57))*(1-smooth((Math.abs(w.y-a.y)-.3)/.65));
       const s=a.size*grow;
       scaleV.set(s,s*(1-.23*winter)*(1-.32*contact)/WIND_HEIGHT,s);
       pos.set(a.x,a.y-.018,a.z);mat.compose(pos,a.baseRot,scaleV);
       const press=d>.0001?contact*.93/d:0,wind=storm*.34;
       // Bend the height column only; the root plane remains planted.
       mat.elements[4]+=scaleV.y*(.8*wind+dx*press);
       mat.elements[6]+=scaleV.y*(.6*wind+dz*press);
       mesh.setMatrixAt(n,mat);
       color.setRGB(a.tint*(1-.12*winter),a.tint*(1-.05*winter),a.tint*(1+.02*winter));mesh.setColorAt(n,color);n++;
     }
     mesh.count=n;mesh.visible=n>0;
     if(n){for(const attr of [mesh.instanceMatrix,mesh.instanceColor]){attr.clearUpdateRanges();attr.addUpdateRange(0,n*attr.itemSize);attr.needsUpdate=true;}}
   }
   return {mesh,hide,prepare,fill,draw,get pending(){return queue.length;},get sampled(){return cache.size;},
     dispose(){hide();mesh.removeFromParent();g.dispose();mesh.dispose();}};
 }
 const near=layer('island_meadow',meadowBlades(),sizeMax*sizeMax,SPACING,false);
 let far=null,lastClock=-Infinity;
 function hide(){near.hide();far?.hide();}
 function update(w,t,opts={},rev=0,xr=false){
   const size=meadowTier(low,ultra,xr);
   if(!size||opts.all||!w||!Number.isFinite(w.x+w.y+w.z+t)){hide();return;}
   if(t<lastClock)hide();lastClock=t;
   near.prepare(w,size,rev);
   if(xr){far?.hide();near.fill(6,t);near.draw(w,t,opts);return;}
   if(!far)far=layer('island_meadow_distance',meadowDistantBlades(),coverage.side**2,coverage.spacing,true);
   far.prepare(w,coverage.side,rev);
   // Never scan more cells or do more ground reads per update than the
   // original 10. Let close contact settle first, then reserve a little
   // work for the sparse ring even while the player keeps moving.
   const reserve=far.pending&&near.sampled>=size*2?3:0;
   far.fill(near.fill(10-reserve,t)+reserve,t);
   near.draw(w,t,opts);far.draw(w,t,opts);
 }
 return {mesh:near.mesh,get farMesh(){return far?.mesh;},coverageRadius:xr=>xr?meadowCoverage(ultra,true).near:coverage.far,
   update,hide,dispose(){near.dispose();far?.dispose();}};
}
