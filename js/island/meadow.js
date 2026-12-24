// Optional close-range cosmetic field. Reuse the already-rendered wildflower
// program: no new GLSL, material, texture, shadow, collision or network state.
import * as THREE from 'three';
const SPACING=.52;
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
const rand=(x,z,s)=>{let v=Math.imul(x,1597334677)^Math.imul(z,3812015801)^s;v=Math.imul(v^(v>>>16),0x7feb352d);v=Math.imul(v^(v>>>15),0x846ca68b);return ((v^(v>>>16))>>>0)/4294967296;};
export function meadowTier(low,ultra,xr){return low?0:xr?11:ultra?19:15;}
export function meadowBlades(){
 const p=[],c=[],idx=[],col=new THREE.Color();
 const push=(x,y,z,t)=>{p.push(x,y,z);col.setHex(t);c.push(col.r,col.g,col.b);};
 for(let i=0;i<7;i++){
   const a=i*2.39996,dir=a+(rand(i,7,11)-.5)*2.8,dx=Math.cos(dir),dz=Math.sin(dir);
   const r=.16*Math.sqrt((i+.5)/7),rx=Math.cos(a)*r,rz=Math.sin(a)*r;
   const h=.3+.29*rand(i,7,2),w=.022+.013*rand(i,7,3),bend=.12+.12*rand(i,7,4);
   const tone=[0x7b9943,0x82964d,0xa4a453,0x9eaf5f,0x7b9341,0xbaa45b,0x99a35f][i];
   const base=p.length/3;
   push(rx-dz*w,0,rz+dx*w,0x344d22);push(rx+dz*w,0,rz-dx*w,0x344d22);
   push(rx+dx*bend*.28-dz*w*.65,h*.57,rz+dz*bend*.28+dx*w*.65,tone);
   push(rx+dx*bend*.28+dz*w*.65,h*.57,rz+dz*bend*.28-dx*w*.65,tone);
   push(rx+dx*bend,h,rz+dz*bend,i===5?0xc5b47c:tone);
   idx.push(base,base+1,base+2,base+1,base+3,base+2,base+2,base+3,base+4);
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
 g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setIndex(idx);g.computeVertexNormals();
 return g;
}
// Cache stable grid samples and invalidate atomically on terrain/placement edits.
// The close body-contact rotation and weather color update at 10Hz; the
// shared wildflower vertex shader handles continuous breeze on each eye.
export function createMeadow({root,material,low=false,ultra=false,allow,height}){
 const sizeMax=meadowTier(low,ultra,false);if(!sizeMax||!material)return null;
 const cap=sizeMax*sizeMax,g=meadowBlades(),mesh=new THREE.InstancedMesh(g,material,cap);
 mesh.name='island_meadow';mesh.frustumCulled=false;mesh.visible=false;mesh.count=0;mesh.raycast=()=>{};root.add(mesh);
 mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
 const white=new THREE.Color(0xffffff);mesh.setColorAt(0,white);mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
 const pos=new THREE.Vector3(),rot=new THREE.Quaternion(),heading=new THREE.Quaternion(),tilt=new THREE.Quaternion(),normal=new THREE.Vector3(),up=new THREE.Vector3(0,1,0),scaleV=new THREE.Vector3(),mat=new THREE.Matrix4(),color=new THREE.Color();
 const cache=new Map();let queue=[],cx,cz,side=0,revision,lastUpdate=-Infinity,lastClock=-Infinity;
 function hide(){mesh.visible=false;mesh.count=0;if(side){side=0;queue=[];cache.clear();}lastUpdate=-Infinity;}
 function refresh(x,z,size,rev){
   if(rev!==revision||side!==size){cache.clear();revision=rev;}
   else for(const [k,a] of cache)if(Math.abs(a.i-x)> (size>>1)||Math.abs(a.j-z)> (size>>1))cache.delete(k);
   cx=x;cz=z;side=size;queue=[];
   for(let j=-(size>>1);j<= (size>>1);j++)for(let i=-(size>>1);i<= (size>>1);i++){
      const gx=x+i,gz=z+j,key=gx+','+gz;if(!cache.has(key))queue.push({i:gx,j:gz,key,d:i*i+j*j});
   }
   queue.sort((a,b)=>b.d-a.d);
 }
 function update(w,t,opts={},rev=0,xr=false){
   const size=meadowTier(low,ultra,xr);
   if(!size||opts.all||!w||!Number.isFinite(w.x+w.y+w.z+t)){hide();return;}
   if(t<lastClock)hide();lastClock=t;
   const x=Math.floor(w.x/SPACING),z=Math.floor(w.z/SPACING);
   if(x!==cx||z!==cz||size!==side||rev!==revision){refresh(x,z,size,rev);lastUpdate=-Infinity;}
   for(let budget=xr?6:10;budget>0&&queue.length;budget--){
      const cell=queue.pop(),{i,j,key}=cell;
      const px=(i+.12+.76*rand(i,j,159))*SPACING,pz=(j+.12+.76*rand(j,i,831))*SPACING;
      const record={i,j};cache.set(key,record);
      if(!allow(px,pz))continue;
      const y=height(px,pz),right=height(px+.16,pz),front=height(px,pz+.16);
      if(!Number.isFinite(y)||!Number.isFinite(right)||!Number.isFinite(front))continue;
      const dx=(right-y)/.16,dz=(front-y)/.16;if(dx*dx+dz*dz>.49)continue;
      Object.assign(record,{x:px,y,z:pz,dx,dz,yaw:rand(i,j,8921)*6.2831853,
        size:(.79+.19*Math.sin(px*.91+pz*.27))*(.75+.53*rand(i,j,452)),born:t});
   }
   if(t-lastUpdate<.1)return;
   lastUpdate=t;
   const outer=(size*.5-.35)*SPACING,inner=outer*.56,storm=clamp(opts.storm||0),winter=opts.winter?1:0;
   let n=0;
   for(const a of cache.values()){
      if(a.x===undefined)continue;
      const dx=a.x-w.x,dz=a.z-w.z,d=Math.hypot(dx,dz);
      const radius=outer*(.83+.17*rand(a.i,a.j,901));
      const grow=(1-smooth((d-inner)/Math.max(.15,radius-inner)))*smooth((t-a.born)/.35);
      if(grow<.035)continue;
      const contact=(1-smooth((d-.10)/.57))*(1-smooth((Math.abs(w.y-a.y)-.3)/.65));
      const bend=contact*.85+(Math.sin(1.5*t+a.x*.28+a.z*.23)*.06+.09)*(1+storm);
      // Align the tapered roots to live triangle grade, then lean away from
      // the walker. Caps and contact are entirely visual and local.
      normal.set(-a.dx,1,-a.dz).normalize();rot.setFromUnitVectors(up,normal);
      heading.setFromAxisAngle(up,a.yaw);rot.multiply(heading);
      const axis=normal.set(dz,.0,-dx);
      if(axis.lengthSq()>.00001){axis.normalize();tilt.setFromAxisAngle(axis,bend);rot.premultiply(tilt);}
      const s=a.size*grow;scaleV.set(s,s*(1-.23*winter)*(1-.32*contact),s);
      pos.set(a.x,a.y-.018,a.z);mat.compose(pos,rot,scaleV);mesh.setMatrixAt(n,mat);
      const tint=.86+.14*rand(a.i,a.j,123);color.setRGB(tint*(1-.06*winter),tint*(1-.02*winter),tint*(1-.03*winter));mesh.setColorAt(n,color);n++;
   }
   mesh.count=n;mesh.visible=n>0;
   if(n){for(const attr of [mesh.instanceMatrix,mesh.instanceColor]){attr.clearUpdateRanges();attr.addUpdateRange(0,n*attr.itemSize);attr.needsUpdate=true;}}
 }
 return {mesh,update,hide,dispose(){hide();mesh.removeFromParent();g.dispose();mesh.dispose();}};
}
