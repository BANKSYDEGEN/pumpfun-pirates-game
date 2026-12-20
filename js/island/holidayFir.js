// In local metres, the last upright shoot ends inside the star socket.
// Spreading lower limbs yield to shorter, ascending leaders at the top.
import * as THREE from 'three';

const V=THREE.Vector3, up=new V(0,1,0), TAU=2*Math.PI;
export const firRadius=y=>3.11*Math.pow(Math.max(.01,(11.38-y)/9.8),.88);
const jitter=n=>{const v=Math.sin(17.53*n+2.11)*15914.21; return v-Math.floor(v);};

// Indexed tapered tubes. Continuous rings follow each bent limb and its
// varying radius. The bark uses the same draw as the metal and parcels.
export function woodwork(pack){
  const pos=[],normal=[],tint=[],indices=[];
  const dir=new V(),a=new V(),b=new V(),base=new THREE.Color(),n=new V();
  function taper(points,radii,colour,sides=5,rough=.14){
    base.setHex(colour);
    const offset=pos.length/3, last=points.length-1;
    const axis=Math.abs(points[0].y-points[last].y)>.85*points[0].distanceTo(points[last])?new V(1,0,0):up;
    for(let j=0;j<=last;j++){
      dir.subVectors(points[Math.min(j+1,last)],points[Math.max(j-1,0)]).normalize();
      a.crossVectors(dir,axis).normalize(); b.crossVectors(dir,a);
      for(let i=0;i<sides;i++){
        const k=offset+sides*j+i, q=offset+sides*j+(i+1)%sides;
        const f=TAU*i/sides, grain=jitter(i*14+j*.012);
        const r=radii[j]*(1+rough*(grain-.5)), p=points[j];
        n.copy(a).multiplyScalar(Math.cos(f)).addScaledVector(b,Math.sin(f));
        pos.push(p.x+r*n.x,p.y+r*n.y,p.z+r*n.z);
        normal.push(n.x,n.y,n.z);
        const w=(1+rough*(grain-.5)*3)*(.87+.13*j/last);
        tint.push(base.r*w,base.g*w,base.b*w);
        if(j<last)indices.push(k,q,k+sides,q,q+sides,k+sides);
      }
    }
  }
  function finish(){
    const g=new THREE.BufferGeometry();
    for(const [name,list] of [['position',pos],['normal',normal],['color',tint]])
      g.setAttribute(name,new THREE.Float32BufferAttribute(list,3));
    g.setIndex(indices);pack(g,0xffffff,0,.91);
  }
  return {taper,finish};
}

// Small cutout for the first frame, offline clients without the atlas and
// headless geometry checks. The full needle maps are generated offline.
function proxy(){
  const a=new Uint8Array(128*64*4);
  for(let y=0;y<64;y++)for(let i=0;i<128;i++){
    const x=Math.abs((i%64)-31.5), t=y-.73*x;
    const twig=(t+18)%8, fill=x<2||(t>2&&x<29*(1-y/74)&&twig<5.25);
    a.set([58+y*.4,105+y*.52,75+y*.42,fill?255:0],4*(128*y+i));
  }
  const tex=new THREE.DataTexture(a,128,64);
  tex.colorSpace=THREE.SRGBColorSpace;
  tex.generateMipmaps=true;tex.minFilter=THREE.LinearMipmapLinearFilter;
  tex.magFilter=THREE.LinearFilter;tex.needsUpdate=true;
  return tex;
}

function foliageMaterial(){
  const m=new THREE.MeshLambertMaterial({side:THREE.DoubleSide,map:proxy(),vertexColors:true,alphaTest:.28});
  m.name='Nordmann fir needles';
  m.customProgramCacheKey=()=> 'harbor-fir-needle-v1';
  m.onBeforeCompile=shader=>{
    // A spray has many cylindrical needles. Give both sides a sky-facing
    // normal and transmit a little of the light through the backs.
    shader.vertexShader='attribute float aSpill;varying float vCandle;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nvCandle=aSpill;');
    shader.fragmentShader='varying float vCandle;\n'+shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal *= faceDirection;')
      .replace('#include <opaque_fragment>',`
        outgoingLight += diffuseColor.rgb * .09;
        // Let warm light catch the outside needles along the cable run.
        outgoingLight += diffuseColor.rgb * vec3(1.28,.45,.09)*vCandle;
        #include <opaque_fragment>`);
  };
  return m;
}
export function loadFirMap(material,low) {
  let dead=false, pending=null;
  // Let this particular tree own one map. After a season change, a late
  // response can never resurrect a retired material or leak a GPU texture.
  const release=()=>{
    dead=true;material.map.dispose();
    if(pending){pending.dispose();pending=null;}
    material.removeEventListener('dispose',release);
  };
  material.addEventListener('dispose',release);
  if(typeof document==='undefined')return;
  const url=low?new URL('../../assets/island/harbor-fir-lo.webp',import.meta.url):
                new URL('../../assets/island/harbor-fir.webp',import.meta.url);
  pending=new THREE.TextureLoader().load(url.href,texture=>{
    pending=null;
    if(dead)return;
    texture.colorSpace=THREE.SRGBColorSpace;
    texture.anisotropy=low?1:2;
    material.map.dispose();material.map=texture;
  },undefined,()=>{pending?.dispose();pending=null;});
}

export function* addFir(group,pack,wood,low){
  const p=[],norm=[],uv=[],rgb=[],idx=[],tips=[],glints=[],infill=[];
  // Fold each botanical spray across its central stem. Roll, arch and the
  // inclination of the twig vary independently of the camera orientation.
  const side=new V(),face=new V(),dir=new V(),q=new V(),normal=new V(),right=new V();
  function spray(start,end,width,roll,light,id,tip=false){
    dir.subVectors(end,start).normalize();
    if(Math.abs(dir.y)>.996)side.set(1,0,0);
    else side.crossVectors(up,dir).normalize();
    side.applyAxisAngle(dir,roll);
    face.crossVectors(dir,side);
    if(face.y<0)face.negate();
    right.set(dir.x,0,dir.z).normalize();
    const tile=jitter(id+6.78)>.53?.5:0, seed=jitter(id*.397);
    const s=low?1:2, first=p.length/3;
    const emerald=.92+.12*seed, blue=.87+.22*jitter(id*2.13);
    const hollow=id%3===0&&!tip&&light<1.01;
    const half=width*.50, arch=width*(.059+.116*seed)*(tip?-1:1);
    for(let i=0;i<=s;i++){
      const t=i/s, bend=4*t*(1-t);
      for(const sign of [-1,1]){
        q.lerpVectors(start,end,t).addScaledVector(side,sign*half*(1-.16*t));
        q.y+=bend*arch;
        p.push(q.x,q.y,q.z);
        normal.copy(face).multiplyScalar(.52).addScaledVector(up,.43)
          .addScaledVector(right,.48).addScaledVector(side,.31*sign).normalize();
        norm.push(normal.x,normal.y,normal.z);
        const k=light*(.35+.89*t)*(.73+.41*seed);
        // Approximate sun occlusion and the location of the small warm
        // bulbs at build time. Nothing searches for lights in the frame loop.
        const a=Math.atan2(q.x,q.z), t0=(q.y-1.735)/8.94, delta=6.66*t0-(a-.35)/TAU;
        const dy=(delta-Math.round(delta))*1.34, dr=Math.hypot(q.x,q.z)-firRadius(q.y);
        glints.push(Math.max(0,1-6.3*dy*dy-5.6*dr*dr)*(.43+seed*.39));
        rgb.push(k*emerald,k,k*blue);
        uv.push(tile+(sign<0?.004:.496),.008+.984*t);
      }
      if(i<s){
        const l=first+2*i;
        (hollow?infill:idx).push(l,l+2,l+1,l+1,l+2,l+3);
      }
    }
  }

  const trunk=[],radii=[];
  for(let j=0;j<=16;j++){
    const f=j/16;
    trunk.push(new V(.034*Math.sin(j*1.47)*(1-f),.07+11.29*f,.043*Math.sin(j*.86)*(1-f)));
    radii.push(.024+.31*(1-f)**1.23+(j===0?.074:0));
  }
  wood.taper(trunk,radii,0x73503b,low?12:27,.28);
  // Weathered coopered stand with a pair of narrow brass hoops.
  const drum=new THREE.CylinderGeometry(.66,.705,.59,low?12:20).translate(0,.295,0);
  pack(drum,0x503021,0,.86);
  for(const y of [.11,.50]){
    const r=.717-y*.078;
    pack(new THREE.CylinderGeometry(r,r+.004,.059,low?12:20,1,true).translate(0,y,0),0xb08a52,.71,.36);
  }

  for(let level=0;level<18;level++){
    yield;
    const f=level/17, count=Math.round(14-8.8*f);
    const yaw=level*2.3999632+.44*jitter(level);
    for(let j=0;j<count;j++){
      const key=1300*level+37*j+12, noise=i=>jitter(key+i*.721);
      const angle=yaw+TAU*(j+.33*noise(1))/count;
      const radial=new V(Math.sin(angle),0,Math.cos(angle)), cross=new V(radial.z,0,-radial.x);
      const y=1.60+9.16*f+(.46-.24*f)*(noise(3)-.5);
      const reach=firRadius(y)*(.898+.183*noise(9));
      const drop=(.51+noise(5)*.46)*(1-f)-.346*f;
      const sweep=(noise(7)-.5)*reach*.28, curl=.13+.18*noise(6);
      function limb(t){
        const a=radial.clone().multiplyScalar(reach*t).addScaledVector(cross,sweep*t*t);
        a.y=y+drop*(1-t*t*(3-2*t))-curl*Math.sin(Math.PI*t)*(.45+.94*t);
        return a;
      }
      const R=.012+.023*reach;
      const mid=low?[0,.46,.77,1]:[0,.27,.49,.72,.89,1];
      const branch=mid.map(limb);
      wood.taper(branch,mid.map(t=>R*(1-.94*t)),0x684433,low?4:5);
      const brightness=(.78+.51*noise(2))*(.96+.17*f);
      const pairs=low?Math.ceil(1.5+reach*1.22):Math.ceil(2.1+reach*1.84);
      const len=Math.min(1.28,reach*.59+.08);
      for(let k=0;k<pairs;k++){
        for(const hand of [-1,1]){
          const i=k*39+hand*823, rnd=a=>noise(i+a);
          const t=.12+.765*(k+.15+.37*rnd(3))/pairs;
          const fork=limb(t);
          const d=Math.min((1-t)*reach*1.08+.094,(.60+.39*rnd(0))*len);
          const spread=.48+.50*(1-t)+rnd(7)*.28;
          const fall=(-.08-.31*rnd(8))*(1-f)+.34*f;
          const end=fork.clone().addScaledVector(radial,d*Math.cos(spread))
            .addScaledVector(cross,hand*d*Math.sin(spread));
          end.y+=fall*d+.13*(rnd(2)-.45);
          const light=brightness*(.56+.55*t);
          const width=(low?1.00:.84)*d*(.91+.21*rnd(5));
          const roll=hand*(.15+.99*rnd(6));
          spray(fork,end,width,roll,light,key+i);
          if(!low && k%2===0 && d>.4){
            const spur=fork.clone().lerp(end,.42),tip=end.clone();
            tip.addScaledVector(cross,-hand*.12*d);
            tip.y+=d*(.22+.29*rnd(1));
            spray(spur,tip,width*.61,-roll*.69,light*1.04,key+i+5,true);
          }
        }
        // Upright new growth breaks up horizontal layers between whorls.
        if(!low || k%2===0){
          const t=.14+.68*(k+.28)/pairs, root=limb(t);
          const d=Math.min(.83,reach*.45)*(1.05-.54*t);
          const tip=root.clone().addScaledVector(radial,.78*d).addScaledVector(cross,d*(noise(k+47)-.5));
          tip.y+=d*(.33+.56*noise(k+12));
          spray(root,tip,d*(low?1.17:.85),(noise(k+84)-.5)*2.8,brightness*(.46+.67*t),key+k*5);
        }
      }
      const head=limb(1);
      for(let m=0;m<(low?2:3);m++){
        const end=head.clone().addScaledVector(radial,.025+.11*noise(71+m));
        end.y+=(m?.074:-.028)*(1-f);
        spray(limb(.61+.057*m),end,Math.min(.76,reach*.39+.025),
          .32*noise(42)+[.05,1.25,-1.18][m],brightness*(m===0?1.19:1),key+m*7,true);
      }
      tips.push({head,level,angle,rnd:noise(13),count});
    }
  }
  yield;
  // The upper internodes carry short, ascending shoots between the
  // larger branch tiers. They support the last turns of the string.
  for(let i=0;i<(low?31:49);i++){
    const angle=i*2.40,y=8.16+(i/(low?31:49))*2.64;
    const r=firRadius(y)*(.68+.23*jitter(i+11));
    const a=new V(0,y-.19,0),b=new V(Math.sin(angle)*r,y+.12,Math.cos(angle)*r);
    spray(a,b,.74*r,(jitter(i)-.5)*2.22,1.04,i+6244,true);
  }
  // Short ascending leaders wrap the last few inches of exposed trunk.
  for(let i=0;i<12;i++){
    const t=i/12,a=i*2.40,r=.33-.23*t,y=10.35+t*.57;
    spray(new V(0,y,0),new V(r*Math.sin(a),y+.47,r*Math.cos(a)),.33-.10*t,
      i*.69,1.17,5432+i,true);
  }
  yield;
  const g=new THREE.BufferGeometry();
  for(const [name,array,n] of [['position',p,3],['normal',norm,3],['color',rgb,3],['uv',uv,2]])
    g.setAttribute(name,new THREE.Float32BufferAttribute(array,n));
  yield;
  g.setAttribute('aSpill',new THREE.Uint8BufferAttribute(glints.map(v=>Math.round(255*v)),1,true));
  g.setIndex(idx.concat(infill));
  g.userData.far=idx.length;
  const mesh=new THREE.Mesh(g,foliageMaterial());
  mesh.name='harbor_fir_needle_sprays';group.add(mesh);
  return {tips,mesh};
}
