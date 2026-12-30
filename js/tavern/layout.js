// All dimensions are in metres relative to the main deck. The same furniture
// centres drive meshes, prompts, snap positions and movement barriers.
export const toLocal=(hx,hz)=>[hz-178,274-hx], toHarbor=(x,z)=>[274-z,178+x];
export const indoors=(x,z)=>Math.abs(x)<15 && Math.abs(z)<13;
export const inside=(x,z)=>indoors(x,z)||(x>=14.6&&x<23&&z>2&&z<13);
export const doors=[
 {x:0,z:13,yaw:0,w:5,name:'CANNON HILL'},
 {x:-15,z:0,yaw:-Math.PI/2,w:5,name:'HARBOR PLAZA'},
 {x:-10,z:-13,yaw:Math.PI,w:5,name:'COLISEUM'},
 {x:15,z:8.5,yaw:Math.PI/2,w:4,name:'LANTERN PATIO'}
];
export const walls=[],blocks=[],seats=[],tables=[
 [-7.2,10.15,'dice'],[6.9,7.85,'echo'],[10,-9.3,'dice'],[-12.3,5.7,'echo'],
 [19.9,5.1,'dice'],[18.4,10.65,'echo']
];
export const pool=[-7.8,5.3],dart=[-14.55,-6.4];
// Scale the old table profile only vertically, from its actual floor.
// Plan dimensions, playable bed size and ball radii stay unchanged.
export const POOL_HEIGHT=.78;
export const POOL_FELT=1.026*POOL_HEIGHT;
export const POOL_TOP=1.098*POOL_HEIGHT;
export const poolHeight=y=>y*POOL_HEIGHT;
export const casks=[[-13.7,-11.25],[-13.55,11.65],[13.55,11.9],[13.4,-11.5],[-4.15,11.95],[4.15,11.95],[16.2,3.25]];
export const pots=[[-13.95,3.15],[-13.95,-3.15],[13.95,5.95],[13.95,11.1],[-6.29,-7.95],[6.29,-7.95],[21.8,11.8],[21.8,3.2],[-3.7,14.1],[3.7,14.1]];
function rect(x,z,w,d,h=1.1,y=0){blocks.push([x-w/2,z-d/2,x+w/2,z+d/2,h,y]);}
for(const {x,z,yaw,w} of doors){
 const side=Math.abs(x)===15,c=side?z:x, extent=side?13:15;
 for(const [a,b] of [[-extent,c-w/2],[c+w/2,extent]]){
  const q=(a+b)/2,run=b-a;
  const v=side?[x,q,.48,run]:[q,z,run,.48];
  walls.push(v);rect(...v,7.15);
 }
 rect(x,z,side?.5:w,side?w:.5,7.35,4.3);
}
rect(0,-10.52,12.8,3.9,7.5,6.2);
for(const x of [-6.47,6.47])rect(x,-10.1,.28,5.55,1.4);
rect(0,-12.34,13,1.12,7);
for(const x of [-3.28,0,3.28])rect(x,-10,1.32,1.12,2.6);
// Keep only the individual lantern/festoon supports; no perimeter barrier.
for(const z of [2.12,12.88])for(const x of [15.5,17.87,20.37,22.88])
 rect(x,z,.37,.37,x===22.88?4.02:1.9);
rect(12.95,-.6,4.35,10.85,1.3);
rect(14.35,-.6,1.25,10.85,5.5);
rect(-14.71,-6.4,.49,2.6,3.45);
rect(...pool,4.08,2.4,POOL_TOP);
for(const p of pots)rect(...p,.77,.77,1.55);
for(const p of casks)rect(...p,1.38,1.29,1.55);
function chair(x,z,yaw,table,exit,guest=false){
 const seat={x,z,yaw,table,exit,guest,index:seats.length};seats.push(seat);
 rect(x,z,.49,.49,guest?1.57:.6);
}
for(let i=0;i<tables.length;i++){
 const [x,z]=tables[i];rect(x,z,1.7,1.7);
 for(let j=0;j<4;j++){
  const yaw=j*Math.PI/2,dx=Math.sin(yaw),dz=Math.cos(yaw);
  if((i===5&&j===2)||(i===3&&j===1))continue;
  chair(x-dx*1.23,z-dz*1.23,yaw,i,[x-dx*2.13,z-dz*2.13],
   (j===2&&i%2===0)||(j===3&&i===1)||(i===3&&j===0)||(i===5&&j===1));
 }
}
for(const z of [-4.55,-2.5,-.45,1.6,3.65])chair(10.13,z,Math.PI/2,-1,[9.14,z],z===-4.55);
export function hit(x,z,r=.31,y=.78){
 if(x<-16-r||x>23.2+r||z<-13.5-r||z>14.6+r)return false;
 for(let i=0;i<blocks.length;i++){
  const q=blocks[i];
  if(y>q[4]+r||y<q[5]-r||x<q[0]-r||x>q[2]+r||z<q[1]-r||z>q[3]+r)continue;
  const a=x<q[0]?x-q[0]:x>q[2]?x-q[2]:0,b=z<q[1]?z-q[1]:z>q[3]?z-q[3]:0;
  if(a*a+b*b<r*r)return true;
 }
 return false;
}
// Both the lazy hall and fallback exterior author the same 17.1 x .30
// x 28.5 pitched slate slabs, with exact ridge cap and two cross-gables.
// This is the real outer face, not the flat parcel/deck or an indoor floor.
const ROOF_BASE=2.9, ROOF_COS=1/Math.hypot(1,.36);
export function tavernRoofAt(x,z){
 const u=Math.abs(x),v=Math.abs(z);
 let h=null;
 if(u<=8.01+8.55*ROOF_COS+.15*.36*ROOF_COS && v<=14.25){
   h=9.37+.36*(8.01-u)+.15/ROOF_COS;
   if(u<=.34&&v<=14.46)h=Math.max(h,12.525);
 }
 // Cross gable sections are trapezoids narrowing toward the ridge.
 const side=x<0?-1:1, d=Math.abs(z-(side===1?8.5:0)),b=u-16.44;
 if(d<=3.8&&b>=-7+6.58*d/3.8&&b<=.35)
   h=Math.max(h??-Infinity,8.94-2.73*d/3.8);
 return h===null?null:h+ROOF_BASE;
}
export function tavernRoofFloor(hx,hz,y){
 const roof=tavernRoofAt(...toLocal(hx,hz));
 return roof!==null&&y!=null&&y>=roof-.28?roof:null;
}
export function tavernRoofBlock(hx,hz,y,px,pz){
 const [x,z]=toLocal(hx,hz),roof=tavernRoofAt(x,z);
 if(roof===null||y==null)return null;
 const previous=px==null?null:tavernRoofAt(...toLocal(px,pz));
 const standing=y>=roof-.015||previous!==null&&y>=previous-.035&&y>=roof-.28;
 if(!standing)return null;
 // The lantern cupola is an actual solid obstacle, not a walk-through sign.
 if(Math.hypot(x,z-1)<1.9&&y<ROOF_BASE+15.8)return true;
 return false;
}
export function tavernRoofCeiling(hx,hz,y){
 const [x,z]=toLocal(hx,hz);
 if(!indoors(x,z))return null;
 const roof=tavernRoofAt(x,z),bottom=roof===null?null:roof-.40;
 return bottom!==null&&y<bottom?bottom:null;
}

// Step the short third-person camera boom only when near the building.
export function clipBoom(out,hx,hy,hz){
 const [x,z]=toLocal(hx,hz);if(x<-29||x>37||Math.abs(z)>27)return;
 const dx=out.x-hx,dy=out.y-hy,dz=out.z-hz,n=Math.ceil(Math.hypot(dx,dy,dz)/.13);
 const roof=tavernRoofAt(x,z),above=roof!==null&&hy>=roof+.25;
 for(let i=1;i<=n;i++){
  const f=i/n,u=x+dz*f,v=z-dx*f,h=hy-2.9+dy*f;
  const surface=tavernRoofAt(u,v);
  if(above?surface!==null&&h+ROOF_BASE<surface+.18:hit(u,v,.21,h)||(indoors(u,v)&&(h>11.1-.355*Math.abs(u)||h<.28))){
   const t=Math.max(.035,(i-1)/n);out.set(hx+dx*t,hy+dy*t,hz+dz*t);break;
  }
 }
}
