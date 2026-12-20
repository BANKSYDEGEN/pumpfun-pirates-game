// Winter-only Harbor Plaza dressing. All colors are baked into one opaque
// batch, plus one timed emissive batch for the garlands and crown.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Hill Street and J4 share lx=6. The tree is on the plaza, not on the climb.
export const HARBOR_HOLIDAY_SITE = Object.freeze({ lx:6, lz:-12.4, revealR:230 });
const TAU = Math.PI * 2;
const seed = (i) => { const n = Math.sin(i * 12.9898 + 91.13) * 43758.5453; return n - Math.floor(n); };
const firR = y => Math.max(0.12, 3.12 * Math.pow(Math.max(0, (11.35 - y) / 9.72), .92));
const TINTS=[0x314d3e,0x415f46,0x527050,0x293e35,0x46664e,0x91a39a];
const PAPER=[0x8d3036,0x244d58,0xac7b42,0x3c604d,0x61394e];
const WIRE=[0xffb445,0xffe4a6,0xf8874c,0x8ccc9a,0xe5544b];
const colors = new THREE.Color();

function makeTree(low) {
  const solid=[], lights=[], phase={value:0};
  const batch=(target, geo, color, x, y, z, ry=0, tilt=0, blink=0) => {
    const g=geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    if (tilt) g.rotateZ(tilt);
    if (ry) g.rotateY(ry);
    g.translate(x,y,z);
    g.deleteAttribute('uv');
    const p=g.getAttribute('position'), a=new Float32Array(p.count*3);
    colors.setHex(color);
    for(let i=0;i<p.count;i++){
      const w=target===solid ? .86+.14*seed(i+p.getY(i)*47) : 1;
      a.set([colors.r*w,colors.g*w,colors.b*w],i*3);
    }
    g.setAttribute('color',new THREE.BufferAttribute(a,3));
    if(target===lights)g.setAttribute('aBlink',new THREE.BufferAttribute(new Float32Array(p.count).fill(blink),1));
    target.push(g);
  };
  const box=(w,h,d,c,x,y,z,ry=0)=>batch(solid,new THREE.BoxGeometry(w,h,d),c,x,y,z,ry);
  const trunk=new THREE.CylinderGeometry(.16,.38,8.7,low?8:10);
  batch(solid,trunk,0x503d30,0,4.33,0);
  const plinth=new THREE.CylinderGeometry(1.07,1.18,.38,low?10:14);
  batch(solid,plinth,0x503831,0,.19,0);
  batch(solid,new THREE.CylinderGeometry(1.13,1.13,.09,low?10:14),0x7f5a3f,0,.35,0);

  // Irregular interlocking boughs. Their tips bend down while the first
  // inner ring stays solid from every direction, including uphill.
  const N=low?8:10, M=low?13:20;
  for(let j=0;j<N;j++){
    const y=1.62+j*(9.49/N), R=firR(y), p=[], ci=[];
    const inner=.73;
    for(let i=0;i<M;i++){
      const a=i*TAU/M+j*.67, s=seed(j*197+i*14.1);
      const rh=R*(.91+s*.21);
      p.push(0,y+2.13,0,
        Math.sin(a)*rh,y+.33-s*.66,Math.cos(a)*rh,
        Math.sin(a)*rh*inner,y+.63+s*.19,Math.cos(a)*rh*inner,
        Math.sin(a)*rh*.44,y+.88,Math.cos(a)*rh*.44);
    }
    for(let i=0;i<M;i++){
      const a=i*4,b=((i+1)%M)*4;
      ci.push(a,b+3,a+3,a+3,b+3,b+2,a+3,b+2,a+2,a+2,b+2,b+1,a+2,b+1,a+1,a+1,b+1,a);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.setIndex(ci);g.computeVertexNormals();
    batch(solid,g,TINTS[j%5],0,0,0);
    // Folded fir sprays: taller High detail, no alpha cards. Their tips
    // project through the foliage shell to break the distant silhouette.
    for(let i=0;i<M;i++){
      const s=seed(i*13.71+j*73), a=(i+.52)*TAU/M+j*.67, r=R*(.66+s*.09);
      const x=Math.sin(a)*r,z=Math.cos(a)*r;
      const g=new THREE.ConeGeometry(Math.max(.21,R*(.16+.09*s)),Math.max(.42,R*.76),low?4:5);
      batch(solid,g,(i+3*j)%9===0?TINTS[5]:TINTS[(i+j)%5],x,y+.61+s*.34,z,Math.PI/2-a,(s<.47?1.12:1.39));
    }
  }

  // Gilded caps and baubles are part of the opaque batch, not a HUD effect.
  for(let i=0;i<(low?29:54);i++){
    const y=2.0+8.15*seed(i*17.8), a=i*2.39996, r=firR(y)*(.92+.20*seed(i*3.1));
    const x=Math.sin(a)*r,z=Math.cos(a)*r;
    const pal=[0xb63942,0xd7af64,0x408176,0xb8b8a1,0x743749], size=.115+.06*seed(i*.83);
    batch(solid,new THREE.IcosahedronGeometry(size,0),pal[i%pal.length],x,y,z,a);
    box(size*.58,.057,size*.5,0xb79158,x,y+size*.92,z,a);
  }

  // Wrapped presents differ in scale, paper and band color, grounded under
  // the skirt. The plank and ribbon pieces share the same draw as the tree.
  for(let i=0;i<(low?9:13);i++){
    const a=i*2.39996+.22, r=1.13+1.39*seed(i*26.1), w=.51+.50*seed(i*3.2), d=.40+.41*seed(i*9.8), h=.37+.39*seed(i*1.3);
    const x=Math.sin(a)*r,z=Math.cos(a)*r, c=PAPER[i%PAPER.length], bow=i%3===0?0xd37b58:0xddb678;
    box(w,h,d,c,x,h/2,z,a);
    box(w+.028,.071,d+.028,c,x,h-.029,z,a);
    box(w*.15,h+.017,d+.017,bow,x,h/2+.010,z,a);
    box(w+.018,h+.022,d*.12,bow,x,h/2+.010,z,a);
    batch(solid,new THREE.OctahedronGeometry(.13+seed(i)*.035),bow,x,h+.06,z,a,.35);
  }

  for(let i=0,N=low?73:122;i<N;i++){
    const t=i/(N-1), a=t*TAU*5.65, y=1.92+8.82*t, r=firR(y)*1.07+.095;
    const x=Math.sin(a)*r,z=Math.cos(a)*r;
    const size=(low?.095:.082)+(i%7===0?.034:0);
    batch(lights,new THREE.OctahedronGeometry(size),WIRE[i%WIRE.length],x,y,z,a,0,13.0*t);
  }
  // Three-dimensional gold crown, visible from Hill Road against the harbor.
  {
    const p=[], c=[];
    for(let i=0;i<10;i++){const a=i*TAU/10, r=i%2?.46:1.11;p.push(r*Math.sin(a),r*Math.cos(a),0);}
    for(const z of [-.27,.27])for(let i=0;i<10;i++){
      const j=(i+1)%10;
      const a=p.slice(i*3,i*3+3), b=p.slice(j*3,j*3+3);
      if(z>0)c.push(0,0,z,...b,...a);else c.push(0,0,z,...a,...b);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(c,3));g.computeVertexNormals();
    batch(lights,g,0xffd5a0,0,11.83,0,.2,0,30);
  }

  const group=new THREE.Group();group.name='harbor_christmas_tree';
  const s=new THREE.Mesh(mergeGeometries(solid,false),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
  s.name='harbor_christmas_evergreen_and_gifts';group.add(s);
  const g=new THREE.Mesh(mergeGeometries(lights,false),new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false}));
  g.name='harbor_christmas_light_garland';
  g.material.customProgramCacheKey=()=> 'harbor-christmas-light-v1';
  g.material.onBeforeCompile=sh=>{
    sh.uniforms.uHolidayTime=phase;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aBlink; varying float vBlink;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvBlink=aBlink;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uHolidayTime; varying float vBlink;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        float chase=.5+.5*sin(vBlink*1.75-uHolidayTime*3.0);
        float glow=vBlink>20. ? .82+.18*sin(uHolidayTime*1.55) : .43+.57*pow(chase,2.4);
        diffuseColor.rgb *= glow;`);
  };
  group.add(g);
  for(const r of [...solid,...lights]) r.dispose();
  for(const m of group.children){m.castShadow=false;m.receiveShadow=false;m.userData.noMerge=true;}
  return {group,phase};
}

/** Lazily attach to the Foot scene only while the existing winter event is running. */
export function attachHarborHolidayTree({ parent, x, z, yaw, groundY, low, isWinter }) {
  let tree=null;
  return (cam, time) => {
    if(!isWinter()){
      if(tree){
        tree.group.removeFromParent();
        for(const m of tree.group.children){m.geometry.dispose();m.material.dispose();}
        tree=null;
      }
      return;
    }
    const inside=(cam.x-x)**2+(cam.z-z)**2<HARBOR_HOLIDAY_SITE.revealR**2;
    if(!inside){if(tree)tree.group.visible=false;return;}
    if(!tree){
      const y=groundY();
      if(!Number.isFinite(y))return;
      tree=makeTree(low);
      tree.group.position.set(x,y,z);
      tree.group.rotation.y=yaw;
      tree.group.updateMatrix();tree.group.matrixAutoUpdate=false;
      parent.add(tree.group);
    }
    tree.group.visible=true;
    tree.phase.value=time;
  };
}
