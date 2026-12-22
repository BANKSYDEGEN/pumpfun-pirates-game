// Skull Peak • the shipbreakers' treasury. Local -Z leads down the aisle.
// The pre-existing cave envelope and layered tunnel still own every seam.
import * as THREE from 'three';
import { skullTunnelFloor, SKULL_TUNNEL_LAMPS, skullExitFloor } from './skullCaveArt.js';
import { capLip, capRise } from './skullDescent.js';
import { vaultMaterial, surfaces } from './skullVaultLook.js';
import { addHoard } from './skullHoard.js';
import { addRibs } from './skullRibs.js';
import {carveMine,dressMine,emitOre} from './skullMines.js';
import { addReliquary } from './skullReliquary.js';
import { dressStone, torchHaze } from './skullGallery.js';

export const hallLights=[[-4,-6],[4,-6],[2.6,-11.8]];
export const galleryGround=(x,z)=>skullExitFloor?.(x,z)??skullTunnelFloor(z);

// Includes the player's radius. Use the same rules on high and low. The
// original altar collider and tunnel edges remain the responsibility of foot.
export function vaultBlocked(x,y,z,tunnels=true){
  const a=Math.abs(x);
  if(a>24||z>5.4||z< -44.6||!Number.isFinite(y))return false;
  if(z>=-12.46){
    if(y<-.65||y>2.85)return false;
    if(a>5.02&&a<6.6&&(Math.abs(z-1.5)<.82||Math.abs(z+5.98)<.82))return true;
    if(x>3.09&&x<6.48&&z< -8.46&&z> -12.13&&y<1.74)return true;
    if(a>5.22&&Math.abs(z+2.11)<.96&&y<1.45)return true;
    if(x< -5.19&&Math.abs(z+10.69)<.89&&y<1.45)return true;
    return hallLights.some(([u,v])=>(x-u)**2+(z-v)**2<.57**2);
  }
  if(!tunnels)return false;
  const h=y-galleryGround(x,z);
  if(h<-.65||h>3.24)return false;
  return SKULL_TUNNEL_LAMPS.some(([u,v])=>(x-u)**2+(z-v)**2<.48**2);
}

// Keep the existing tunnel camera's wall limit. Only shorten its boom when
// it would pass through a prop in front of the rock wall.
export function vaultCameraLimit(x,y,z,tx,ty,tz,limit){
  if(limit==null||limit<=0)return limit;
  const dx=tx-x,dy=ty-y,dz=tz-z;
  const n=Math.min(80,Math.ceil(Math.hypot(dx,dy,dz)*limit/.14));
  for(let i=1;i<=n;i++){
    const t=limit*i/n;
    if(vaultBlocked(x+dx*t,y+dy*t,z+dz*t))return limit*(i-1)/n;
  }
  return limit;
}

// Batch positions, normals, palette and material mask directly. Reuse indices
// where possible instead of flattening the entire scene to a triangle soup.
function batch(name,material,assemble){
  const parts=[];
  let count=0,indices=0;
  assemble((g,color,kind='rock')=>{
    if(!g.attributes.normal)g.computeVertexNormals();
    const n=g.attributes.position.count;
    parts.push([g,new THREE.Color(color),surfaces[kind]]);
    count+=n;indices+=g.index?.count??n;
  });
  const pos=new Float32Array(3*count),norm=new Float32Array(3*count);
  const tint=new Uint8Array(3*count),mask=new Uint8Array(count);
  const ix=count>65534?new Uint32Array(indices):new Uint16Array(indices);
  let a=0,b=0;
  for(const [g,c,k] of parts){
    const p=g.attributes.position,n=p.count;
    pos.set(p.array,3*a);norm.set(g.attributes.normal.array,3*a);
    mask.fill(k,a,a+n);
    const r=Math.round(c.r*255),s=Math.round(c.g*255),t=Math.round(c.b*255);
    for(let i=3*a;i<3*(a+n);i+=3){tint[i]=r;tint[i+1]=s;tint[i+2]=t;}
    if(g.index){for(const i of g.index.array)ix[b++]=i+a;}
    else for(let i=0;i<n;i++)ix[b++]=a+i;
    a+=n;g.dispose();
  }
  const g=new THREE.BufferGeometry();
  for(const [key,arr,size,normed] of [['position',pos,3],['normal',norm,3],['color',tint,3,true],['aSurface',mask,1]]){
    g.setAttribute(key,new THREE.BufferAttribute(arr,size,normed));
  }
  g.setIndex(new THREE.BufferAttribute(ix,1));
  g.computeBoundingSphere();
  const mesh=new THREE.Mesh(g,material);mesh.name=name;mesh.userData.noMerge=true;
  return mesh;
}

// The shell stays present even at long range through the two open doorways.
// Stream the heavier interior assemblies over separate approach frames.
export function createVault(low,tunnels,uTime,origin){
  const root=new THREE.Group(),shell=[],deep=[],altar=[];
  root.position.set(origin.x,origin.y,origin.z);root.rotation.y=Math.PI;
  root.name='skull_vault';root.userData.noMerge=true;
  let material,decor,loopStone,haze;
  const flames=hallLights.map(([x,z])=>[x,2.73,z]);
  if(tunnels)for(const [x,z] of SKULL_TUNNEL_LAMPS)flames.push([x,galleryGround(x,z)+2.24,z]);
  return {
    root,
    collect(g,kind){
      if(kind==='hall')shell.push([g,0x79716b,'rock']);
      else if(kind==='floor')deep.push([g,0x796e62,'bed']);
      else deep.push([g,kind==='vault'?0x59514a:0x77736d,'rock']);
    },
    finish(inland){
      material=vaultMaterial(low,uTime,origin);
      // Keep all 21 sockets selectable, with the same Kit keys and positions.
      for(const o of inland?.children||[]){
        if(o.userData.visualSection!=='skull_altar')continue;
        const g=o.geometry,c=g.attributes.color,mask=new Uint8Array(c.count);
        for(let i=0;i<mask.length;i++){
          const kind=o.userData.bucket==='glow'?'ember':c.getX(i)>.59?'gold':'rock';
          mask[i]=16+surfaces[kind];
        }
        g.setAttribute('aSurface',new THREE.BufferAttribute(mask,1));
        o.material=material;altar.push(o);
      }
      root.add(batch('skull_limestone',material,emit=>{
        for(const piece of shell)emit(...piece);
        emit(new THREE.PlaneGeometry(13,17.96).rotateX(-Math.PI/2).translate(0,.035,-3.52),0x837870,'paving');
      }));
      if(deep.length)root.add(batch('skull_gallery',material,emit=>{for(const piece of deep)emit(...piece);}));
      shell.length=deep.length=0;
    },
    update(camera,all=false){
      const x=origin.x-camera.x,z=origin.z-camera.z;
      const hallDist=x*x+(z+4)**2,deepDist=x*x+(z+30)**2;
      const near=all||hallDist<125*125,below=tunnels&&(all||deepDist<95*95);
      for(const obj of altar)obj.visible=near;
      if(near&&!decor){
        decor=batch('skull_treasury',material,emit=>{
          addRibs(emit,low);addReliquary(emit,low);addHoard(emit,low);
          dressStone(emit,low,false,tunnels,flames.slice(0,3));
        });
        haze=torchHaze(flames,low,uTime);
        root.add(decor,haze);
        if(!all&&deepDist>55*55)return;
      }
      if(below&&!loopStone){
        loopStone=batch('skull_loop_stone',material,emit=>{
          dressStone(emit,low,true,tunnels,flames.slice(3));
        });
        root.add(loopStone);
      }
      if(decor){decor.visible=near;haze.visible=near||below;}
      if(loopStone)loopStone.visible=below;
    }
  };
}


// The extension has its own visibility bounds. A player coming in from
// Cape Ember can be ~290 m from the skull and still be inside the gallery.
export function createLowerGallery(route,low,uTime,flames){
  const {origin,spans,lamps,gems,hub,rim}=route;
  const root=new THREE.Group();
  root.name='skull_descent';root.position.copy(origin);root.rotation.y=Math.PI;root.userData.noMerge=true;
  const lights=[],sections=new Map();
  function section(key){
    if(!sections.has(key))sections.set(key,{key,spans:[],lamps:[],gems:[],teeth:[],bounds:new THREE.Box3()});
    return sections.get(key);
  }
  const v=p=>new THREE.Vector3(...p);
  const up=([x,y,z],h)=>[x,y+h,z];
  const mid=(a,b,h=0)=>[(a[0]+b[0])*.5,(a[1]+b[1])*.5+h,(a[2]+b[2])*.5];
  const doors=new Set(route.mines.flatMap(m=>m.door));
  for(const s of spans){
    const part=section(s.name==='spine'?'bend_'+Math.floor((s.index-1)/18):s.name);
    part.spans.push(s);
    for(const p of [s.a,s.b,s.c,s.d])part.bounds.expandByPoint(v(p));
    if(s.index%3===1&&!s.first&&!s.last&&!doors.has(s.c)&&!doors.has(s.d)){
      const [a,b]=s.index%2?[s.c,s.d]:[s.d,s.c];
      part.teeth.push(mid(a,mid(a,mid(a,b))));
    }
  }
  const fork=section('fork');
  for(const p of rim)fork.bounds.expandByPoint(v(p));
  fork.hub=hub;
  for(const m of route.mines){
    const part=section(m.key);part.mine=m;
    for(const p of [...m.path,...m.rim])part.bounds.expandByPoint(v(p));
  }
  const parts=[...sections.values()];
  function decorate(p,kind){
    const point=v(p);
    let nearest=null,best=Infinity;
    for(const part of parts){
      const d=part.bounds.distanceToPoint(point);
      if(d<best){nearest=part;best=d;}
    }
    nearest[kind].push(p);
    const [x,y,z]=p;
    lights.push(new THREE.Vector4(x,y+(kind==='lamps'?2.24:.85),z,kind==='lamps'?1:-1));
  }
  for(const p of lamps){
    decorate(p,'lamps');
    flames.push({x:origin.x-p[0],y:origin.y+p[1]+1.98,z:origin.z-p[2],cave:true,flameGain:.39});
  }
  for(const p of gems)decorate(p,'gems');
  for(const key of ['west','east']){
    const [x,y,z]=route.routes[key].at(-1);
    lights.push(new THREE.Vector4(x+(key==='west'?2:-2),y+4.9,z,2));
  }
  lights.push(new THREE.Vector4(6.87,-5.57,-39.17,1));
  const point=new THREE.Vector3();
  let stone;
  function build(part){
    // All sections share the same stone tile and the original vault shader.
    stone??=vaultMaterial(low,uTime,origin);
    const material=new THREE.ShaderMaterial({
      vertexShader:stone.vertexShader,fragmentShader:stone.fragmentShader,
      vertexColors:true,side:THREE.DoubleSide,defines:{...stone.defines,LOWER_GALLERY:1},
      uniforms:{...stone.uniforms,uSeams:{value:lights.slice().sort((a,b)=>
        part.bounds.distanceToPoint(a)-part.bounds.distanceToPoint(b)).slice(0,10)}}
    });
    const lampTops=part.lamps.map(p=>up(p,2.24));
    const faces=new Map();
    const mesh=batch('skull_lower_'+part.key,material,emit=>{
      const bed=[],rock=[],roof=[];
      function quad(buffer,a,b,c,d){buffer.push(...a,...b,...c,...a,...c,...d);}
      function surface(data,color,kind){
        if(!data.length)return;
        const g=new THREE.BufferGeometry();
        g.setAttribute('position',new THREE.Float32BufferAttribute(data,3));g.computeVertexNormals();
        emit(g,color,kind);
      }
      // Shared cross-sections prevent cracks. Recess the walls away from
      // the player's 42 cm margin, leaving a flat, triangle-matched tread.
      function profile(a,b,flush){
        if(doors.has(a))flush=true;
        const n=Math.hypot(a[0]-b[0],a[2]-b[2]);
        const out=(h,j)=>{
          const t=flush?0:(.15+.11*Math.sin(a[0]*.91+a[2]*1.53+4.2*j))/n;
          return [a[0]+(a[0]-b[0])*t,a[1]+h,a[2]+(a[2]-b[2])*t];
        };
        const row=[a,out(.48,1),out(1.47,2),out(2.28,3),out(2.86,4),up(a,3.62)];
        return low?[row[0],row[2],row[4],row[5]]:row;
      }
      function join(a,b){
        for(let j=1;j<a.length;j++)quad(rock,a[j-1],b[j-1],b[j],a[j]);
      }
      function ridge(a,b,flat){
        return mid(a,b,flat?3.62:4.08+.155*Math.cos(.84*(a[0]+b[2])));
      }
      for(const {a,b,c,d,first,last,name,open} of part.spans){
        quad(bed,up(a,.025),up(c,.025),up(d,.025),up(b,.025));
        if(open!==-1)join(profile(a,b,first),profile(c,d,last));
        if(open!==1)join(profile(d,c,last),profile(b,a,first));
        const left=ridge(a,b,first),right=ridge(c,d,last&&name==='spine');
        if(first){
          roof.push(...up(a,3.62),...up(b,3.62),...right,
            ...up(a,3.62),...right,...up(c,3.62),...up(b,3.62),...up(d,3.62),...right);
        }else{
          quad(roof,up(a,3.62),left,right,up(c,3.62));
          quad(roof,left,up(b,3.62),up(d,3.62),right);
        }
        if(last&&name!=='spine'){
          // A solid lintel and exposed returns bridge the exact terrain cut.
          const dx=name==='west'?-1:1;
          const back=p=>[p[0]+dx*4,p[1]+capRise,p[2]];
          const A=up(c,capLip),B=up(d,capLip),C=back(A),D=back(B);
          quad(rock,A,B,D,C);
          // Bury the far edge in the native bank. The overlap closes the
          // back of the lintel even with small terrain edits at its seam.
          quad(rock,up(C,-.45),up(D,-.45),up(D,.02),up(C,.02));
          // New east exit meets a much taller native ridge. Seal the rear above
          // the existing lintel without lifting the actual walkable tread.
          if(name==='east')quad(rock,C,D,up(D,8),up(C,8));
          quad(rock,up(c,3.62),right,mid(A,B),A);
          quad(rock,right,up(d,3.62),B,mid(A,B));
          for(const p of [c,d]){
            const t=up(p,capLip);
            quad(rock,p,t,back(t),back(p));
          }
          // Split limestone voussoirs and the same irregular bedding planes
          // as the inner arch. The bases sink into both mountain shoulders.
          const [x,y,z]=mid(c,d);
          // Fractured shoulders carry the arch back into the exposed face.
          for(const side of [-1,1])for(let j=0;j<5;j++){
            const a=.53*j+side*.46;
            emit(new THREE.DodecahedronGeometry(1,low?0:1)
              .scale(1.16+.23*Math.sin(a*4),1.48+.14*Math.cos(a*7),1.27+.26*Math.sin(a))
              .rotateX(.35*Math.cos(a)).rotateY(.42*Math.sin(j))
              .translate(x+dx*(.46+.15*j*j),y+.58+j*1.16,z+side*(3.65+.45*Math.sin(a*2))),
              j%2?0x81786c:0x746e62,'rock');
          }
          for(let j=-2;j<=2;j++)emit(new THREE.DodecahedronGeometry(1,0)
            .scale(1.32,.82+.13*Math.sin(j*4),1.61).rotateY(.35*j)
            .translate(x+dx*(1.32+.4*Math.sin(j*2)),y+5.1+.42*Math.cos(j*2),z+j*1.18),
            j%2?0x7e7463:0x736a60,'rock');
          for(const side of [-1,1])for(let j=0;j<5;j++){
            emit(new THREE.DodecahedronGeometry(1,low?0:1)
              .scale(1.03+.13*Math.sin(j),.93,.89+.13*Math.sin(3*j))
              .rotateY(side*.22*j).translate(x+dx*.4,y+.29+j*.86,z+side*(2.74-.06*j)),
              [0x756e66,0x615957,0x716d68,0x68635b,0x665c52][j],'rock');
          }
          for(let j=-3;j<=3;j++){
            const a=j*.374;
            emit(new THREE.DodecahedronGeometry(1,low?0:1).scale(.81,.83,.76)
              .rotateX(a*.56).translate(x+dx*.22,y+2.54+1.86*Math.cos(a),z+2.45*Math.sin(a)),
              j%2?0x79716b:0x66635c,'rock');
          }
        }
      }
      if(part.key==='fork'){
        for(let i=0;i<rim.length;i++){
          const a=rim[i],b=rim[(i+1)%rim.length];
          bed.push(...up(hub,.025),...up(a,.025),...up(b,.025));
          roof.push(...up(hub,5.28),...up(b,3.62),...up(a,3.62));
          if(i!==0&&i!==2&&i!==6)join(profile(a,hub,true),profile(b,hub,true));
        }
      }
      if(part.mine){
        carveMine(part.mine,low,bed,rock,roof,quad);
        dressMine(emit,part.mine,low,faces);
      }
      surface(bed,0x796e62,'bed');surface(rock,0x77736d,'rock');surface(roof,0x59514a,'rock');
      dressStone(emit,low,true,true,lampTops,part);
    });
    const positions=mesh.geometry.attributes.position;
    const clearance=new Float32Array(positions.count);
    for(let i=0;i<positions.count;i++){
      const x=positions.getX(i),z=positions.getZ(i),y=route.floor(x,z);
      clearance[i]=y===null?1:positions.getY(i)-y;
    }
    mesh.geometry.setAttribute('aClearance',new THREE.BufferAttribute(clearance,1));
    const group=new THREE.Group();group.add(mesh);
    if(part.mine)part.mine.nodes.forEach(node=>{
      const ore=batch('skull_ore_'+node.id,material,emit=>emitOre(emit,part.mine,node,low,faces.get(node)));
      const g=ore.geometry;
      g.setAttribute('aClearance',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(1),1));
      group.add(ore);
    });
    if(lampTops.length)group.add(torchHaze(lampTops,low,uTime));
    root.add(group);part.group=group;
  }
  return {root,update(cam,all=false){
    point.set(origin.x-cam.x,cam.y-origin.y,origin.z-cam.z);
    for(const part of parts){
      const entry=part.key==='west'||part.key==='east';
      const show=all||part.bounds.distanceToPoint(point)<(entry?225:low?59:81);
      if(show&&!part.group)build(part);
      if(part.group)part.group.visible=show;
    }
  }};
}
