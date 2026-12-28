import * as T from 'three';
import {createDigGrip,seatGrip,sealWrist} from './viewGripV9.js';
import {groundPose,swimPose,swimElbow,swimForearmLength,freeWrist,bladeIndex,braceWeight,offGuard,swimSwordPose} from './viewMotion.js';
import {nativeViewArms,nativeViewHook,viewArmAtlas} from './nativeViewArm.js';
import {gfxFlags} from './phoneMode.js';
import {suitMaterial} from './onfoot/scubaSuit.js';
import {weaponEmpty} from './onfoot/swords.js';
import { musketDisplay } from './onfoot/musketDisplay.js';

import {clothColors,outfitColors,SKIN_SWATCHES} from './pirateGear.js';

// Sleeve, articulated-looking knuckles and fingers use four batched nodes per arm,
// only one of the hand shapes visible. Slot colours are baked only on wardrobe changes.
function buildArm(side,shape) {
  const vertices=[],normals=[],roles=[], tones=[];
  function part(geometry,role,tone,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0) {
    const geo=geometry.index?geometry.toNonIndexed():geometry;
    geo.scale(sx,sy,sz).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
    const xyz=geo.attributes.position.array, n=geo.attributes.normal.array;
    for(let i=0;i<xyz.length;i+=3){
      vertices.push(xyz[i],xyz[i+1],xyz[i+2]);normals.push(n[i],n[i+1],n[i+2]);roles.push(role);tones.push(tone);
    }
    geo.dispose();if(geo!==geometry)geometry.dispose();
  }
  const oval=(role,tone,x,y,z,w,h,d,r=0)=>part(new T.SphereGeometry(1,10,7),role,tone,x,y,z,w,h,d,0,0,r);
  // +Z points toward the elbow. Cuff begins inside the wrist, so it never
  // separates from the hand as the forearm stretches or the player looks away.
  const tube=(role,tone,front,back,near,far)=>part(new T.CylinderGeometry(back,front,far-near,14),role,tone,0,-.007,(near+far)*.5,1,1,1,Math.PI/2);
  if(shape==='sleeve'){
    tube(0,1,.038,.049,-.013,.083);
    tube(1,.90,.048,.075,.066,.366);
    tube(1,.82,.074,.088,.364,.61);
    tube(2,.77,.049,.055,.046,.091);
    tube(2,1,.053,.053,.067,.075);
    oval(2,1.05,side*.027,.047,.088,.008,.005,.009);
  }else if(shape==='hook'){
    tube(3,.72,.045,.054,-.036,.044);
    tube(2,.95,.050,.053,-.047,-.027);
    part(new T.TorusGeometry(.039,.010,8,15,Math.PI*1.44),3,1,0,0,-.080,1,1,1,Math.PI/2,0,Math.PI*.69);
  }else{
    const open=shape==='open';
    oval(0,.95,side*.001,-.007,-.028,.047,.026,.058);
    oval(0,.87,-side*.025,-.01,-.019,.029,.028,.041);
    for(let i=0;i<4;i++){
      const x=side*(.034-.020*i),l=[.037,.050,.046,.034][i],y=open?-.005:.001;
      oval(0,.99-i*.026,x,y,-.074,.013,.018,.026);
      oval(0,.89,x+side*.004,open?-.011:-.023,-.086-l*(open?.47:.05),.011,open?.013:.026,l*(open?.60:.38));
      if(open)oval(0,1.065,x+side*.005,.002,-.091-l*.8,.007,.003,.010);
    }
    oval(0,.92,-side*.045,open?-.004:-.024,-.034,.018,.021,open?.033:.038,side*.52);
    oval(0,.87,-side*.047,open?-.007:-.027,-.059,.014,.017,.022,side*.42);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  g.setAttribute('color',new T.BufferAttribute(new Float32Array(vertices.length),3));
  g.userData.roles=Uint8Array.from(roles);g.userData.tones=Float32Array.from(tones);
  return g;
}
function shade(g,palette){
  const {roles,tones}=g.userData,col=g.getAttribute('color');
  for(let i=0;i<roles.length;i++){
    if(roles[i]===255)continue; // fixed metal, leather or stitching
    const c=palette[roles[i]],t=tones[i];
    col.setXYZ(i,c.r*t,c.g*t,c.b*t);
  }
  col.needsUpdate=true;
}
const holdSize=.61;
// Local geometry is indexed, smooth-shaded and batched by moving part. The
// wrist stays round as the sleeve swings independently of the grip.
function handwork(){
  const pos=[],rgb=[],idx=[],roles=[],tones=[],paint=new T.Color(),tau=2*Math.PI;
  let slot=255,value=1;
  function tint(c){
    slot=Array.isArray(c)?c[0]:255;value=slot===255?1:c[1];
    paint.setHex(slot===255?c:0xffffff);
  }
  const vertex=(x,y,z,shade=1)=>{pos.push(x,y,z);roles.push(slot);tones.push(shade*value);rgb.push(paint.r*shade,paint.g*shade,paint.b*shade);};
  function bridge(n){
    const a=pos.length/3-2*n;
    for(let j=0;j<n;j++){
      const i=a+j,b=a+(j+1)%n;
      idx.push(i,b,b+n,i,b+n,i+n);
    }
  }
  // Each section holds z, width, depth, centre x/y, gathered cloth and
  // darkening at folded edges. Sharing a ring softens the rolled hems.
  function loft(color,sections,n=16){
    tint(color);
    let row=0;
    for(const [z,w,h=w,x=0,y=0,ripple=0,gain=1] of sections){
      for(let i=0;i<n;i++){
        const a=i*tau/n,f=1+ripple*(.68*Math.cos(a*6+z*5)+.32*Math.sin(4*a-z*7));
        vertex(x+w*f*Math.cos(a),y+h*f*Math.sin(a),z,gain*(1+(f-1)*1.75));
      }
      if(row++)bridge(n);
    }
  }
  function bead(color,x,y,z,w,h,d,n=10){
    loft(color,[[-1,.001],[-.78,.625],[-.36,.932],[0,1],[.36,.932],[.78,.625],[1,.001]]
      .map(([t,k])=>[z+d*t,w*k,h*k,x,y]),n);
  }
  // Rounded segmented digits, thumb webbing, piping and topstitching.
  const tangent=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3();
  function cord(color,points,n=8){
    tint(color);u.set(0,0,0);
    for(let j=0;j<points.length;j++){
      const [x,y,z,r,k=1]=points[j];
      const a=points[Math.max(0,j-1)],b=points[Math.min(points.length-1,j+1)];
      tangent.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
      if(j===0)Math.abs(tangent.y)>.85?u.set(1,0,0):u.set(0,1,0);
      v.crossVectors(tangent,u).normalize();u.crossVectors(v,tangent);
      for(let i=0;i<n;i++){
        const c=Math.cos(i*tau/n)*r,s=Math.sin(i*tau/n)*r;
        vertex(x+u.x*c+v.x*s,y+u.y*c+v.y*s,z+u.z*c+v.z*s,k);
      }
      if(j)bridge(n);
    }
  }
  function finish(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    g.userData.roles=Uint8Array.from(roles);g.userData.tones=Float32Array.from(tones);
    g.setIndex(idx);g.computeVertexNormals();return g;
  }
  return {loft,bead,cord,finish};
}
const gold=0xd7a454,sun=0xffda87,seam=0x45271e;
const skin=[0,.89],knuckle=[0,1.01],nail=[0,1.16],trim=[2,.96];
function coat(side){
  const {loft,bead,cord,finish}=handwork();
  function band(c,z,h,r,lip=.0016){
    loft(c,[[z-h/2,r-lip],[z-h/2+lip,r],[z+h/2-lip,r],[z+h/2,r-lip]],24);
  }
  loft([1,.94],[[.149,.062,.056,0,0,0,.5],[.175,.069,.062,0,0,.02,.6],
    [.188,.075,.071,0,0,.047,.89],[.203,.078,.073,0,0,.062,1.17],
    [.222,.074,.071,0,0,.035,.87],[.235,.077,.072,0,0,.023,1.05],
    [.282,.081,.078,0,0,.037],[.38,.091,.085,0,0,.028],[.49,.098,.093,0,0,.041],
    [.551,.102,.094,0,0,.04],[.61,.091,.087,0,0,.021,.69]],24);
  // Gathered cream undershirt, oxblood leather vambrace and flared double welt.
  loft(skin,[[-.013,.03],[.023,.04],[.048,.045]]);
  loft(0xeed4a0,[[.024,.035],[.035,.047,.046,0,0,.08,.68],[.047,.053,.052,0,0,.087],
    [.056,.055,.054,0,0,.07],[.068,.049,.05,0,0,.048,.64],[.083,.045]],24);
  loft(0x743b27,[[.055,.048],[.061,.056],[.081,.057],[.091,.056],
    [.128,.062],[.161,.07],[.171,.074],[.181,.07]],24);
  band(seam,.067,.015,.057);band(trim,.068,.005,.058);
  band(0x492720,.158,.056,.074);band(0x8c4930,.158,.049,.075);
  band(trim,.136,.007,.076);band(trim,.181,.008,.077);
  band(sun,.173,.003,.076,.0009);
  // Bias-cut cuff strap. Buttons and stitched edges face the player.
  const a=side*-.49,x=Math.sin(a),y=Math.cos(a);
  for(const sign of [-1,1]){
    const b=a+sign*.21;
    cord(0x3c201a,[[.056*Math.sin(b),.056*Math.cos(b),.074,.0018],
      [.063*Math.sin(b),.063*Math.cos(b),.128,.0018]],6);
  }
  for(const [z,r] of [[.096,.058],[.119,.061],[.154,.075]]){
    bead(seam,x*r,y*r,z,.010,.005,.010);
    bead(gold,x*(r+.003),y*(r+.003),z,.0074,.005,.0074);
  }
  for(let j=0;j<16;j++){
    const a=j*.19+.12;
    cord(0xc79861,[[.0753*Math.cos(a),.0753*Math.sin(a),.146,.00093],
      [.0753*Math.cos(a+.099),.0753*Math.sin(a+.099),.146,.00093]],4);
  }
  return finish();
}
function gunGrip(side){
  const {loft,bead,cord,finish}=handwork(),support=side<0,back=side*.033;
  loft(skin,[[-.062,.006,.021,back,-.01],[-.046,.021,.043,back,-.006],
  [-.017,.025,.048,back,-.003],[.014,.029,.046,back*.92,-.002],
  [.037,.036,.04,back*.52,-.004],[.056,.038,.036,0,-.003],[.075,.035,.03]]);
  // A separate trigger finger and four staggered front-hand knuckles.
  for(let i=0;i<4;i++){
    const z=(support?-.039:-.022)+i*.021, r=i===3?.0102:.0114;
    if(!support&&i===0){
      cord(knuckle,[[.037,.008,-.009,.016],[.036,.009,-.042,.014],
        [.03,.009,-.058,.012],[.019,.008,-.066,.011],[.005,.004,-.065,.008],[0,.004,-.065,.001]]);
      continue;
    }
    const low=support?-.012:-.037,top=support?.039:-.006;
    cord(i%2?skin:knuckle,[[side*.037,-.006,z,r*1.16],[side*.029,low,z,r*1.08],
      [.006*side,low-.006,z,r,.84],[-.017*side,low-.004,z,r],[-.028*side,low+.003,z,r*.96],
      [-.031*side,(low+top)*.5,z-.002,r*.94,.82],[-.029*side,top,z-.006,r*.8],
      [-.028*side,top+.003,z-.006,.001]]);
  }
  cord(knuckle,[[side*.017,.018,.039,.021],[side*.031,.028,.015,.018],
    [side*.035,.035,-.009,.016],[side*.034,.038,-.034,.014,.88],
    [side*.031,.039,-.053,.012],[side*.029,.038,-.059,.001]]);
  bead(nail,side*.032,.049,-.041,.007,.0028,.011);
  bead(skin,0,0,.04,.035,.036,.039,12);
  return finish();
}
// Palm faces the hub. Local X runs along the timber, Y points out from
// the hub and Z faces the sailor. The thumb wraps under the inner lip.
function rimGrip(side){
  const {loft,bead,cord,finish}=handwork(),s=-side;
  // The metacarpals fan out from the wrist. Their broad face is towards
  // the sailor, with the heel of the hand on the aft edge of the timber.
  loft([0,.96],[[.002,.029,.03,0,.001,0,.67],[.012,.048,.038,0,.001,0,.86],
    [.023,.05,.04,0,.004],[.034,.049,.039,0,.005],[.046,.043,.033,-s*.003,.003],
    [.059,.036,.029,-s*.003,-.001],[.072,.031,.025,0,-.002],[.079,.014,.014]],22);
  for(let i=0;i<4;i++){
    const x=s*(.035-.023*i),r=[.0117,.012,.0112,.0101][i],y=[.054,.056,.053,.049][i];
    const z=-[.080,.085,.081,.072][i],shade=[1,.979,.956,.91][i];
    const crease=[0,.68*shade];
    // Shallow tendons connect a raised knuckle to the dorsal wrist.
    cord([0,1.01*shade],[[x*.51,.003,.056,.002],[x*.72,.016,.047,.0045],
      [x*.94,.029,.034,.009],[x,.037,.026,r,.93],[x,.036,.015,.008]],10);
    cord([0,shade],[[x*.89,.014,.025,r*1.22,.91],[x,.033,.025,r*1.1],
      [x,y-.006,.018,r,1.04],[x,y,.006,r,1.07],[x,y+.001,-.006,r*.94,.98],
      [x,y,-.021,r*.91,.91],[x,y,-.030,r*.86,.8],[x,y,-.034,r*.95,1.04],
      [x,y,-.041,r*.94],[x,y-.002,z+.023,r*.88,.92],
      [x,y-.009,z+.01,r*.83,.83],[x*.98,.031,z,r*.8,.97],
      [x*.96,.011,z-.001,r*.75,.92],[x*.956,.006,z,r*.62],[x*.95,.002,z+.002,.001]],12);
    cord(crease,[[x-.006,y+.007,-.029,.00055],[x,y+.01,-.028,.00074],[x+.006,y+.007,-.029,.0005]],5);
    bead(nail,x,.013,z-.009,.0063,.0083,.0018);
  }
  // Opposed thumb, thenar pad and thumbnail under the inner rim.
  bead([0,.91],s*.026,-.014,.025,.026,.022,.022,14);
  cord([0,.97],[[s*.016,-.005,.035,.019,.86],[s*.037,-.016,.03,.020],
    [s*.048,-.031,.023,.018,1.04],[s*.052,-.043,.011,.016],
    [s*.052,-.05,-.002,.015,.93],[s*.048,-.054,-.014,.015,.84],
    [s*.042,-.056,-.022,.014,1.04],[s*.03,-.055,-.034,.013],
    [s*.022,-.054,-.038,.01],[s*.017,-.052,-.039,.002]],14);
  bead(nail,s*.045,-.061,-.028,.0071,.0031,.009,12);
  // A second pose relaxes the distal joints as the wrist lifts. The
  // same hand remains attached to the forearm across the entire handoff.
  const g=finish(),p=g.attributes.position,open=p.clone();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const d=T.MathUtils.smoothstep(-z,-.007,.083);
    if(y>0){
      open.setXYZ(i,x*(1+.16*d),y+(.056-Math.min(.055,y))*.94*d+.026*d,z-.021*d);
    }else open.setXYZ(i,x+s*.038*d,y-.024*d,z-.01*d);
  }
  g.morphAttributes.position=[open];g.morphTargetsRelative=false;
  return g;
}
// Relaxed fingers curl inward on the return stroke. Wrist at the origin.
function runningGrip(side){
  const {loft,bead,cord,finish}=handwork();
  loft(skin,[[-.09,.006,.021,side*.008],[-.077,.023,.043,side*.011],
    [-.048,.028,.05,side*.009],[-.015,.03,.042,side*.005],
    [.014,.033,.038],[.04,.035,.038],[.063,.031,.031]],16);
  for(let i=0;i<4;i++){
    const y=.034-i*.022,r=.0129-i*.00068,z=-[.088,.095,.089,.078][i];
    cord([0,.93-.024*i],[[side*.018,y*.8,-.048,r*1.22],[side*.018,y,-.067,r*1.14],
      [side*.011,y,z,r],[-side*.009,y,z-.008,r*.97,.88],
      [-side*.028,y,z-.003,r*.96],[-side*.036,y,z+.016,r*.90,.80],
      [-side*.034,y,z+.031,r*.84],[-side*.029,y,z+.036,.001]],9);
    bead(knuckle,side*.017,y,-.068,r*1.03,r*1.01,r*1.2);
  }
  cord(knuckle,[[side*.009,.019,-.015,.02],[-side*.008,.038,-.036,.018],
    [-side*.026,.041,-.056,.016],[-side*.037,.032,-.074,.014],
    [-side*.041,.018,-.08,.012],[-side*.041,.011,-.08,.001]],10);
  bead(nail,-side*.048,.024,-.072,.004,.012,.007);
  return finish();
}
// When the player keeps the original painted skin, sample the exposed part
// of the body in bind space. Use only 32 pixels, once per body map. Medians
// discard tattoos, highlights and creases without copying a full-size atlas.
const skinSamples=new WeakMap();
function paintedTone(avatar){
  if(!avatar?.v7||typeof document==='undefined')return null;
  for(const o of avatar.atlasMeshes||[]){
    const map=o.material?.map,img=map?.image;
    const w=img?.width,h=img?.height;
    if(!w||!h)continue;
    if(skinSamples.has(img))return skinSamples.get(img);
    const {position:p,uv,_tint:tag}=o.geometry.attributes;
    if(!p||!uv||!tag)continue;
    const points=[];
    for(let i=0;i<p.count;i++){
      const x=Math.abs(p.getX(i)),y=p.getY(i);
      if(Math.round(tag.getX(i))===0&&x>.218&&x<.378&&y>.623&&y<.875)points.push(i);
    }
    if(!points.length)continue;
    try{
      const cv=document.createElement('canvas');
      cv.width=Math.min(32,points.length);cv.height=1;
      const ctx=cv.getContext('2d',{willReadFrequently:true});
      if(!ctx)return null;
      ctx.imageSmoothingEnabled=false;
      for(let j=0;j<cv.width;j++){
        const i=points[Math.floor((j+.5)*points.length/cv.width)];
        const u=uv.getX(i),v=uv.getY(i);
        const x=Math.floor(w*(u-Math.floor(u))),y=Math.floor(h*(v-Math.floor(v)));
        ctx.drawImage(img,x,map.flipY?h-1-y:y,1,1,j,0,1,1);
      }
      const src=ctx.getImageData(0,0,cv.width,1).data,r=[],g=[],b=[];
      for(let j=0;j<src.length;j+=4){
        if(src[j+3]<128)continue;
        r.push(src[j]);g.push(src[j+1]);b.push(src[j+2]);
      }
      if(!r.length)continue;
      const mid=a=>a.sort((a,b)=>a-b)[a.length>>1];
      const tone=(mid(r)<<16)|(mid(g)<<8)|mid(b);
      skinSamples.set(img,tone);return tone;
    }catch{skinSamples.set(img,null);}
  }
  return null;
}

// Refit the actual worn top from bind space. Forearm panels, cuff edges,
// studs, dyes and privateer trim are copied together. Never parent, skin,
// recolour or dispose the world pirate's mesh. The player keeps ownership of the source.
function wornSleeve(item,side,female,base,detail=false){
  const src=item?.obj?.geometry,bones=item?.obj?.skeleton?.bones;
  const id=item?.id||'';
  const tee=id==='cloth_tshirt',linen=id==='shirt';
  if(!item?.nativeCut||!src?.index||!bones||
     !(tee||linen||id==='suit'||id==='cloth_coat'||id.startsWith('privateer_')))return null;
  const bone=bones.findIndex(b=>b.name.replace(/\W/g,'')===(side<0?'forearmL':'forearmR'));
  const {position:p,color:c,normal:n,skinIndex:j,_tint:trimTag}=src.attributes;
  if(bone<0||!p||!c||!n||!j)return null;
  const cuff=female?(tee?.227:linen?.327:.358):(tee?.258:linen?.315:.346);
  const start=tee?.445:linen?.149:.070;
  const shoulder=female?.090:.106;
  const zScale=(.68-start)/(cuff-(female?.172:.178));
  const pos=Array.from(base.attributes.position.array),norm=Array.from(base.attributes.normal.array);
  const rgb=Array.from(base.attributes.color.array),idx=Array.from(base.index.array);
  const roles=Array.from(base.userData.roles),tones=Array.from(base.userData.tones);
  const uv=base.getAttribute('aNativeUv'),mask=base.getAttribute('aNativeMask');
  const atlas=uv?Array.from(uv.array):null,areas=mask?Array.from(mask.array):null;
  // Only the exposed arm keeps its full radius. A covered forearm can
  // otherwise poke through the narrower linen panels as the elbow bends.
  for(let a=0;a<pos.length;a+=3){
    const z=pos[a+2],r=Math.hypot(pos[a],pos[a+1]);
    if(z<start-.052||r===0)continue;
    const room=(tee?.073:.042)-.014*T.MathUtils.smoothstep(z,start,start+.105);
    const k=Math.min(1,room/r);
    pos[a]*=k;pos[a+1]*=k;
  }
  const map=new Map();
  function add(i){
    if(map.has(i))return map.get(i);
    const index=pos.length/3;
    const x=-side*p.getX(i),t=(x-shoulder)/(cuff-shoulder);
    const height=(female?.795-.010*t:.736-.018*t);
    const z=start+(cuff-x)*zScale;
    const radial=Math.atan2(p.getY(i)-height,p.getZ(i)+.006);
    const fabric=ease(start+.014,start+.066,z)*(1-ease(.35,.59,z));
    const pleat=fabric*(.019*Math.sin(67*z+2*radial)+.013*Math.sin(103*z-3*radial));
    const k=((female?.93:.87)+.55*z+(tee?(female?.36:.14):0))*(1+pleat);
    pos.push(-side*(p.getZ(i)+(female?.010:.006))*k,(p.getY(i)-height)*k,z);
    const nx=-side*n.getZ(i)/k,ny=n.getY(i)/k,nz=side*n.getX(i)/zScale;
    const len=Math.hypot(nx,ny,nz)||1;
    norm.push(nx/len,ny/len,nz/len);
    const fold=1+2.1*pleat;
    rgb.push(c.getX(i)*fold,c.getY(i)*fold,c.getZ(i)*fold);roles.push(255);tones.push(1);
    if(atlas){
      atlas.push(0,0);
      // The native tailor's actual coat cuff is accent dye slot 3. Mark only
      // its existing surfaces for a woven trim finish; no extra accessory.
      const cuffTrim=detail&&(id==='suit'||id==='cloth_coat')&&trimTag?.getX(i)===3;
      areas.push(0,Math.abs(z-start)+(cuffTrim?2:0));
    }
    map.set(i,index);return index;
  }
  const keep=i=>(j.getY(i)===bone||j.getX(i)===bone)&&-side*p.getX(i)>.145&&p.getY(i)>.53;
  const triangles=src.userData.baseIndex||src.index;
  for(let f=0;f<triangles.count;f+=3){
    const a=triangles.getX(f),b=triangles.getX(f+1),d=triangles.getX(f+2);
    if(keep(a)&&keep(b)&&keep(d))idx.push(add(a),add(b),add(d));
  }
  if(map.size<12)return null;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setIndex(idx);g.userData.roles=Uint8Array.from(roles);g.userData.tones=Float32Array.from(tones);
  if(atlas){g.setAttribute('aNativeUv',new T.Float32BufferAttribute(atlas,2));g.setAttribute('aNativeMask',new T.Float32BufferAttribute(areas,2));}
  g.userData.sourceArm=!!base.userData.sourceArm;g.userData.sourceSleeve=item.obj.name;
  g.name='Worn sleeve / '+id;
  return g;
}
function forearm(){
  const {loft,finish}=handwork();
  loft([0,.98],[[-.012,.03,.027],[.004,.037,.032],[.036,.042,.035],[.073,.045,.039],
    [.126,.048,.043],[.214,.056,.051],[.32,.07,.061],[.42,.078,.071],[.54,.081,.074],[.61,.072,.071]],20);
  return finish();
}
// A little reflected skylight keeps fingers readable on dark decks. Detail is
// in model coordinates so grain does not slide during aiming or head movement.
// No screen-space pass, textures, dynamic lights or changes to shared materials.
function viewFinish(firearm=false){
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:firearm?.45:.77});
  m.customProgramCacheKey=()=>firearm?'view-steel-2':'view-leather-2';
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vCraft;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvCraft=position;');
    shader.fragmentShader='varying vec3 vCraft;\n'+shader.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
     vec3 base=diffuseColor.rgb;
     vec2 craftUV=vec2(vCraft.x*.68+vCraft.y,vCraft.z);
     float detail=1.-smoothstep(.001,.004,length(fwidth(vCraft)));
     float fibers=sin(940.*craftUV.x+3.*sin(27.*craftUV.y+sin(110.*craftUV.x)));
     vec3 seed=fract(floor(vCraft*970.)*vec3(.11369,.13787,.1651));
     seed+=dot(seed,seed.yzx+19.19);
     float wear=fract((seed.x+seed.y)*seed.z)-.5;
     ${firearm?`
     float wood=step(.018,base.r-base.g)*step(base.g,.19)*step(base.b,.105);
     float shine=1.-wood*.89;
     base*=1.+wood*(fibers*.098*detail+.058*sin(215.*craftUV.x+3.*sin(craftUV.y*11.)));
     `:`
     float shine=smoothstep(.47,.59,base.r)*(1.-smoothstep(.079,.126,base.b))*smoothstep(.19,.27,base.g);
     float stitches=sin(1360.*vCraft.z)*sin(1130.*craftUV.x);
     base*=1.+.052*detail*stitches;
     `}
     diffuseColor.rgb=base*(1.+.131*wear*detail);`)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=mix(.79,.34,shine);`)
    .replace('#include <opaque_fragment>',`
     vec3 viewEye=normalize(vViewPosition);
     vec3 refl=reflect(-viewEye,normal);
     float glaze=pow(1.-max(0.,dot(normal,viewEye)),3.);
     float bandNoise=.87*refl.y+.17*refl.x+.03*fibers*detail;
     float gleam=smoothstep(-.16,.06,bandNoise)*(1.-smoothstep(.09,.31,bandNoise))
         +.75*smoothstep(.39,.54,bandNoise)*(1.-smoothstep(.57,.67,bandNoise));
     float fill=.37+.29*max(0.,dot(normal,vec3(-.54,.76,.36)));
     outgoingLight=outgoingLight*.73+diffuseColor.rgb*fill
        +(.016+.052*shine)*glaze
        +shine*gleam*(.045+.49*sqrt(diffuseColor.rgb));
     #include <opaque_fragment>`);
  };
  return m;
}
// The close-up finish keeps original colours, maps and fittings. It modifies
// only a cached view material, never the equipped render material in the world.
const sculptedFinish=new WeakMap();
function eyeFinish(src){
  if(!src||(src.type!=='MeshToonMaterial'&&src.type!=='MeshStandardMaterial'))return src;
  let m=sculptedFinish.get(src);if(m)return m;
  m=src.clone();
  const shaderKey=src.customProgramCacheKey();
  m.customProgramCacheKey=()=>shaderKey+'#view-craft-928';
  m.onBeforeCompile=(s,r)=>{
    src.onBeforeCompile(s,r);
    s.vertexShader='varying vec3 vForge;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvForge=position;');
    s.fragmentShader='varying vec3 vForge;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 alloy=diffuseColor.rgb;
      float lum=dot(alloy,vec3(.21,.72,.07));
      float wood=smoothstep(.042,.086,alloy.r-alloy.g)*(1.-smoothstep(.13,.25,alloy.g))*
                 smoothstep(.012,.05,alloy.g-alloy.b);
      float metallic=(1.-wood)*smoothstep(.024,.095,lum);
      float detail=1.-smoothstep(.003,.013,length(fwidth(vForge)));
      float pr=sin(662.*(vForge.x+.5*vForge.y)+2.7*sin(13.*vForge.z+38.*vForge.x));
      float grain=sin(173.*(vForge.x+vForge.y)+2.5*sin(vForge.z*17.));
      float struck=sin(vForge.z*760.+2.9*sin(vForge.y*63.+vForge.x*89.));
      diffuseColor.rgb*=1.+detail*(wood*(.09*pr+.11*grain)+metallic*.038*struck);`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,mix(.70,.36,metallic),.7);`)
      .replace('#include <opaque_fragment>',`
      vec3 eyes=normalize(vViewPosition);
      float grazing=pow(1.-max(0.,dot(normal,eyes)),2.7);
      vec3 refl=reflect(-eyes,normal);
      float stripe=smoothstep(.09,.26,refl.y+.24*refl.x)*(1.-smoothstep(.28,.62,refl.y+.24*refl.x));
      outgoingLight*=.94;
      outgoingLight+=alloy*.105*(.22+max(0.,dot(normal,vec3(-.32,.80,.5))));
      outgoingLight+=metallic*(.043*grazing+.21*stripe)*(vec3(.40)+.60*sqrt(alloy));
      #include <opaque_fragment>`);
  };
  m.userData.viewSource=src.uuid;sculptedFinish.set(src,m);return m;
}
const hookForearms=new WeakMap();
function fitHookForearm(src,hook){
  let fits=hookForearms.get(src);if(!fits){fits=new WeakMap();hookForearms.set(src,fits);}
  if(fits.has(hook))return fits.get(hook);
  const g=src.clone(),p=g.attributes.position,{cup,bx,by}=hook.userData.hookFit;
  const c=g.attributes.color,mask=g.attributes.aNativeMask;
  const leather=new T.Color('#4a3127');
  // Stump and clothing terminate *inside* the cup, then blend into the
  // usual arm. No skin fingers remain behind the metal and no tangent seam.
  for(let i=0;i<p.count;i++){
    const z=p.getZ(i),k=1-ease(cup+.010,cup+.083,z);
    const x=p.getX(i),y=p.getY(i),r=Math.hypot(x/Math.max(.024,bx*.78),y/Math.max(.024,by*.78));
    const q=1-k*(1-1/Math.max(1,r));
    p.setXYZ(i,x*q,y*q,Math.max(cup-.009,z));
    // The socket's sewn lining wraps the residual wrist, rather than
    // letting peach-coloured skin read as a second hand inside the cup.
    if(mask)mask.setY(i,mask.getY(i)-3);
    if(c&&!mask&&z<cup+.063){
      const dark=.75+.23*ease(cup-.01,cup+.061,z);
      c.setXYZ(i,leather.r*dark,leather.g*dark,leather.b*dark);
    }
  }
  g.computeVertexNormals();g.computeBoundingSphere();
  g.userData={...src.userData,hookWrist:true};
  fits.set(hook,g);return g;
}
// Align a real hook's opening around the weapon support/trigger anchor.
// The gun itself stays at the existing draw, recoil and aiming transform.
function cradle(item,model,sourcePoint,fallback,delta,angle,bias,elbow){
  const aperture=item.geometry.userData.hookFit.aperture;
  item.rotation.set(0,0,angle);
  if(sourcePoint)delta.copy(sourcePoint).multiplyScalar(model.scale.x).applyQuaternion(model.quaternion).add(model.position);
  else delta.copy(fallback);
  elbow.copy(aperture).applyQuaternion(item.quaternion);
  item.position.copy(delta).add(bias).sub(elbow);
}
// Cache the profile once per equipped model. A streamed GLB swaps the base
// position buffer in place, so remeasure on that change as well. Project the
// whole row of attachments, including tall fitted scopes and muzzle blades.
function profile(item){
  const slices=new Map(),pt=new T.Vector3();
  item.updateWorldMatrix(true,true);
  const inv=item.matrixWorld.clone().invert(),rel=new T.Matrix4();
  item.traverseVisible(node=>{
    if(!node.isMesh||!node.layers.mask)return;
    rel.multiplyMatrices(inv,node.matrixWorld);
    const a=node.geometry.attributes.position;
    for(let i=0;i<a.count;i++){
      pt.fromBufferAttribute(a,i).applyMatrix4(rel);
      const k=Math.floor(pt.z*16);
      let box=slices.get(k);
      if(!box)slices.set(k,box=new T.Box3());
      box.expandByPoint(pt);
    }
  });
  return Array.from(slices.values());
}
// Positive optical clearance measured as a fraction of the half screen.
// Solve the support plane of each slice instead of testing just the muzzle.
function dropBelow(slices,mat,bottom,gap){
  const e=mat.elements;
  let delta=0;
  for(const {min:a,max:b} of slices){
    const k=a.z<.096?bottom:gap;
    const x=e[1]-k*e[2], y=e[5]-k*e[6], z=e[9]-k*e[10];
    const excess=e[13]-k*e[14]+x*(x>0?b.x:a.x)+y*(y>0?b.y:a.y)+z*(z>0?b.z:a.z);
    delta=Math.max(delta,excess);
  }
  return delta;
}

// The exact gameplay receiver, barrel, trim and attachments. The exterior
// ink overlay is omitted at eye distance, but not one authored part is reshaped.
function model(source,outline=true,root=true) {
  const mesh=source.isMesh?new T.Mesh(source.geometry,outline?source.material:Array.isArray(source.material)?source.material.map(eyeFinish):eyeFinish(source.material)):new T.Group();
  mesh.name=source.name;mesh.layers.mask=source.layers.mask;
  if(!root){
    mesh.position.copy(source.position);mesh.quaternion.copy(source.quaternion);
    mesh.scale.copy(source.scale);mesh.visible=source.visible;
  }
  for(const child of source.children){
    if(child.userData.outline&&!outline)continue;
    if(child.isMesh||child.isGroup)mesh.add(model(child,outline,false));
  }
  return mesh;
}
const clamp=T.MathUtils.clamp;
const ease=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
const guard=[.238,-.211,-.486,-.58,-.18,.065];
// Local +Y is the cutting edge. Both cuts pass through the reticle at the
// combat resolver's contact time, with a continuous velocity through contact.
// Knots are [x,y,z,pitch,yaw,roll] in the player's view.
const startA=[.346,-.069,-.402,-.52,.08,-.26], endA=[-.156,-.304,-.54,-1.67,-.32,.91];
const startB=[-.161,-.316,-.494,-1.51,-.4,1.01], endB=[.297,-.078,-.558,-.82,.26,-.45];
const impact=[.084,-.191,-.601,-1.289,0,.12];
export function swordPose(act,timing,out) {
  const hit=timing.hitAt,duration=timing.dur;
  const t=clamp(act.t,0,duration),wind=hit*.43,follow=hit+(duration-hit)*.43;
  const backhand=act.seq%2===0;
  const from=backhand?startB:startA,to=backhand?endB:endA;
  const a=ease(0,wind,t),b=ease(follow,duration,t);
  const pre=t<hit, span=pre?hit-wind:follow-hit;
  const f=clamp((t-(pre?wind:hit))/span,0,1);
  const f2=f*f, f3=f*f2, blend=3*f2-2*f3;
  for(let k=0;k<6;k++){
    const tangent=(to[k]-from[k])*1.45*span/(follow-wind);
    if(t<=wind)out[k]=T.MathUtils.lerp(guard[k],from[k],a);
    else if(t>=follow)out[k]=T.MathUtils.lerp(to[k],guard[k],b);
    else if(pre)out[k]=T.MathUtils.lerp(from[k],impact[k],blend)+(f3-f2)*tangent;
    else out[k]=T.MathUtils.lerp(impact[k],to[k],blend)+(f3-2*f2+f)*tangent;
  }
  return out;
}
export function reloadPhase(st){
  if(!(st?.reloadLength>0)||!(st.reloadTime>0))return 1;
  return clamp(1-st.reloadTime/st.reloadLength,0,1);
}
// Bend a copy of the active sleeve material. The body atlas, suit and
// wardrobe keep their original colour shaders and arm geometry.
function helmMaterial(source,u){
  // Do not serialize the live body texture when copying material userData.
  const mat=source.userData.armUniforms?new T.MeshStandardMaterial({
    vertexColors:true,roughness:source.roughness,side:source.side
  }):source.clone(),compile=source.onBeforeCompile;
  mat.customProgramCacheKey=()=>'helm-bend-3/'+source.customProgramCacheKey();
  mat.onBeforeCompile=(shader,renderer)=>{
    compile.call(source,shader,renderer);
    shader.uniforms.wheelWrist=u.wheelWrist;shader.uniforms.elbowTurn=u.elbowTurn;shader.uniforms.helmSleeveFit=u.helmSleeveFit;
    shader.vertexShader='uniform mat3 elbowTurn; uniform mat3 wheelWrist; uniform float helmSleeveFit;\n'+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
        float bend=smoothstep(.215,.335,position.z);
        float taper=1.-helmSleeveFit*smoothstep(.065,.31,position.z);
        float relax=smoothstep(.0,.068,position.z);
        objectNormal=normalize(mix(wheelWrist*objectNormal,mix(objectNormal,elbowTurn*objectNormal,bend),relax));`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vec3 pivot=vec3(0.,0.,.278);
        vec3 fitted=vec3(position.xy*taper,position.z);
        vec3 section=wheelWrist*vec3(position.xy,0.)+vec3(0.,0.,position.z);
        transformed=mix(section,mix(fitted,pivot+elbowTurn*(fitted-pivot),bend),relax);`);
  };
  return mat;
}
// Work in the grip's rim frame (X tangent, Y radially out, Z aft).
// The crew wheel's timber section is .060 x .052 before the 1.35 helm
// scale. Seat the metal on the outer chamfer, not the cuff in the rim.
const wheelHookFits=new WeakMap();
function fitWheelHook(geo){
  const {aperture}=geo.userData.hookFit,attr=geo.attributes.position;
  const roll=Math.PI/2-Math.atan2(aperture.y,aperture.x);
  const q=new T.Quaternion(),point=new T.Vector3(),points=[];
  const radius=.419*1.35,centerDepth=-.022*1.35;
  // Work only once per authored item. Try seats with the metal opening
  // facing inward, sat around the chamfer rather than on top of its crown.
  const seen=new Set();
  for(let i=0;i<attr.count;i++){
    point.fromBufferAttribute(attr,i);
    const key=[point.x,point.y,point.z].map(x=>Math.round(x*640)).join(',');
    if(!seen.has(key)){seen.add(key);points.push(point.clone());}
  }
  const coarse=points.filter((_,i)=>i%3===0);
  let best=null;
  function sweep(samples,p0,p1,dp,y0,y1,dy,z0,z1,dz,prior=null){
    const count=samples.length,X=new Float32Array(count),Y=X.slice(),Z=X.slice();
    let found=prior;
    for(let pitch=p0;pitch<=p1+.00001;pitch+=dp){
      q.setFromEuler(new T.Euler(pitch,0,roll,'XYZ'));
      for(let i=0;i<count;i++){
        point.copy(samples[i]).applyQuaternion(q);
        X[i]=point.x;Y[i]=point.y;Z[i]=point.z;
      }
      for(let y=y0;y<=y1+.00001;y+=dy)for(let z=z0;z<=z1+.00001;z+=dz){
        let pen=0,near=.12,cupPen=0,front=Infinity,contactCount=0;
        for(let i=0;i<count;i++){
          const depth=Z[i]+z-centerDepth,radial=Math.hypot(X[i],radius+Y[i]+y);
          const bevel=Math.max(0,Math.abs(depth)-.018*1.35)*.93;
          const d=Math.max(.39*1.35+bevel-radial,radial-.45*1.35+bevel,Math.abs(depth)-.026*1.35);
          if(samples[i].z>-.024){cupPen=Math.max(cupPen,.00035-d);continue;}
          if(radial>radius-.050&&radial<radius+.055)front=Math.min(front,depth);
          near=Math.min(near,d);pen+=Math.max(0,.00035-d);
          if(d<.0055)contactCount++;
        }
        // Reject intrusion, favour a positively seated metal-to-wood
        // contact, then put the tip where it actually spans the section.
        const score=Math.max(0,.00035-near)*130+pen*2+cupPen*160+
          Math.abs(near-.0008)*3+Math.max(0,front+.020)*.55+Math.max(0,6-contactCount)*.005+
          Math.abs(y+.033)*.09+Math.abs(pitch)*.002;
        if(!found||score<found.score){found={q:q.clone(),y,z,pitch,score};}
      }
    }
    return found;
  }
  best=sweep(coarse,-.45,.67,.14,-.066,0,.006,.033,.111,.006);
  let {pitch,y,z}=best;
  best=sweep(points,pitch-.10,pitch+.10,.05,y-.007,y+.007,.002,z-.007,z+.007,.002);
  ({pitch,y,z}=best);
  best=sweep(points,pitch-.02,pitch+.02,.02,y-.0018,y+.0018,.0006,z-.0018,z+.0018,.0006,best);
  return best;
}
function helmHookPose(tip,size,lift){
  let fit=wheelHookFits.get(tip.geometry);
  if(!fit){fit=fitWheelHook(tip.geometry);wheelHookFits.set(tip.geometry,fit);}
  tip.quaternion.copy(fit.q);
  tip.rotateX(-.20*lift*lift);
  tip.position.set(0,fit.y+.015*lift*lift,fit.z+.051*ease(.012,.76,lift)).multiplyScalar(size);
  tip.scale.setScalar(size);
}
function helmPose(){
  const v=()=>new T.Vector3(),q=()=>new T.Quaternion();
  const wrist=v(),shoulder=v(),direction=v(),pole=v(),elbow=v(),upper=v(),forward=v().set(0,0,1);
  const lower=q(),relative=q(),hinge=q(),twist=q(),rot=new T.Matrix4();
  return function pose(root,side,m,hook){
    const sleeve=root.children[1],style=root.userData.style;
    if(style.joint?.source!==sleeve.material){
      style.joint?.material.dispose();
      const uniforms={wheelWrist:{value:new T.Matrix3()},elbowTurn:{value:new T.Matrix3()},helmSleeveFit:{value:0}},source=sleeve.material;
      style.joint={source,uniforms,material:helmMaterial(source,uniforms),wrist:v(),elbow:v(),shoulder:v()};
    }
    const link=style.joint,u=link.uniforms;
    sleeve.material=link.material;sleeve.frustumCulled=false;
    const size=m.rimSize,base=m.helmFrame;
    u.helmSleeveFit.value=hook?.215:.085;
    if(hook)sleeve.position.copy(root.children[3].position);
    else if(style.native)sleeve.position.copy(root.children[0].position);
    else {
      sleeve.position.set(0,-.01,.051).multiplyScalar(size);
      sleeve.position.applyQuaternion(root.children[0].quaternion);
    }
    wrist.copy(sleeve.position).applyQuaternion(root.quaternion).add(root.position);
    shoulder.set(.196*side,-.23,.039).multiplyScalar(size).applyQuaternion(base).add(m.helmEye);
    direction.subVectors(shoulder,wrist);
    let distance=direction.length()/size;
    direction.normalize();
    // Roll the shoulder forward on the long reach. Keep both bone lengths
    // fixed, and let the elbow fall down and out on the short reach.
    if(distance>.578){
      shoulder.addScaledVector(direction,-(distance-.578)*size);
      distance=.578;
    }
    pole.set(.56*side,-1,.09).applyQuaternion(base);
    pole.addScaledVector(direction,-pole.dot(direction)).normalize();
    const along=(distance*distance+.278*.278-.316*.316)/(2*Math.max(.1,distance));
    const drop=Math.sqrt(Math.max(0,.278*.278-along*along));
    elbow.copy(wrist).addScaledVector(direction,along*size).addScaledVector(pole,drop*size);
    direction.subVectors(elbow,wrist).normalize();
    lower.copy(base);
    relative.setFromUnitVectors(upper.copy(forward).applyQuaternion(base),direction);
    lower.premultiply(relative);
    sleeve.quaternion.copy(relative.copy(root.quaternion).invert()).multiply(lower);
    sleeve.scale.setScalar(size);
    const worn=hook?root.children[3]:root.children[0];
    relative.copy(sleeve.quaternion).invert().multiply(worn.quaternion);
    twist.set(0,0,relative.z,relative.w).normalize();
    sleeve.quaternion.multiply(twist);lower.multiply(twist);
    upper.subVectors(shoulder,elbow).normalize().applyQuaternion(lower.invert());
    hinge.setFromUnitVectors(forward,upper);
    u.elbowTurn.value.setFromMatrix4(rot.makeRotationFromQuaternion(hinge));
    relative.copy(sleeve.quaternion).invert().multiply(worn.quaternion);
    u.wheelWrist.value.setFromMatrix4(rot.makeRotationFromQuaternion(relative));
    link.elbow.copy(elbow);link.shoulder.copy(shoulder);link.wrist.copy(wrist);
  };
}

export function createViewHands(scene) {
  const solveWheel=helmPose();
  const group=new T.Group(),mat=viewFinish();
  let profileAttr=null,slices=null,atlasMesh=null,atlasMat=null,diveMat=null;
  const toEye=new T.Matrix4();
  const scale=.645, trigger=.31*scale;
  const lengths={rusty:.786,navy:.804,dragoon:.75,bone:.777,blunder:.669,blunder_gold:.687};
  let gripDistance=.3;
  group.name='Local view hands';group.visible=false;scene.add(group);
  const hands=[-1,1].map(side=>{
    const root=new T.Group();
    root.name=side<0?'Left glove':'Right glove';
    for(const shape of ['grip','sleeve','open','hook']){
      const mesh=new T.Mesh(buildArm(side,shape),mat);
      mesh.name=shape;root.add(mesh);
    }
    // Swap geometry on the original four nodes. No new draws per arm.
    const [grip,sleeve]=root.children;
    root.userData.style={plain:grip.geometry,open:root.children[2].geometry,gun:gunGrip(side),stride:runningGrip(side),rim:rimGrip(side),coat:coat(side),bare:forearm(),dive:sleeve.geometry};
    group.add(root);return root;
  });
  const digGrip=createDigGrip(group);
  const wristOffset=new T.Vector3();
  let wetness=0;
  const palette=Array.from({length:4},()=>new T.Color());
  let lastAvatar,lastNative,lastTint,lastRed,lastGreen,lastBlue,lastGear,lastColors,lastDiving,lastSkin,lastCut,lastVersion,lastSkinIndex,lastDye,lastTop,lastBody,lastArmDetail,styled=false;
  const locked=[false,false],localZ=new T.Vector3(),bone=new T.Vector3();
  const deltaQ=new T.Quaternion(),correction=new T.Quaternion();
  function sabreGrip(root,side){
    const [hand,sleeve]=root.children;
    hand.rotation.set(.055,0,-side*Math.PI/2,'ZXY');
    hand.position.set(0,-.033,-.058).applyQuaternion(hand.quaternion).negate();
    sleeve.position.copy(hand.position);
  }
  function swordWrist(root,wet){
    // Keep the centre of the grasp exactly on the hilt as the blade turns.
    // Share the angle with the elbow instead of folding the wrist back.
    const [hand,sleeve]=root.children;
    bone.copy(axis).applyQuaternion(sleeve.quaternion);
    localZ.copy(axis).applyQuaternion(hand.quaternion);
    const angle=localZ.angleTo(bone);
    if(angle<.16)return;
    const flex=Math.min(angle*.62,wet?1.14:1.05);
    deltaQ.setFromUnitVectors(localZ,bone);
    hand.quaternion.premultiply(correction.identity().slerp(deltaQ,flex/angle));
    hand.position.set(0,-.033,-.058).applyQuaternion(hand.quaternion).negate();
    sleeve.position.copy(hand.position);
    sleeve.quaternion.premultiply(correction.identity().slerp(deltaQ.invert(),Math.max(0,1-(flex+.16)/angle)));
  }
  function trackedSleeve(root,camera,side){
    const [grip,sleeve,open,hook]=root.children;
    const palm=hook.visible?hook:open.visible?open:grip;
    // The upper arm follows the body's yaw, never the headset's roll.
    shoulder.set(0,0,-1).applyQuaternion(camera.quaternion);
    shoulder.y=0;
    if(shoulder.lengthSq()<.00001)shoulder.set(0,0,-1);
    shoulder.normalize();
    elbow.set(-side*.228*shoulder.z,-.32,side*.228*shoulder.x)
      .addScaledVector(shoulder,.045).add(camera.position).sub(root.position)
      .applyQuaternion(q.copy(root.quaternion).invert()).sub(sleeve.position);
    const distance=elbow.length();
    localZ.copy(axis).applyQuaternion(palm.quaternion);
    if(distance<.001)elbow.copy(localZ);
    // Solve back from the tracked palm, without pulling the controller,
    // sword or hook toward the simulated shoulder. Shorten near the eyes.
    const angle=elbow.angleTo(localZ);
    deltaQ.setFromUnitVectors(localZ,elbow.normalize());
    sleeve.quaternion.copy(palm.quaternion).premultiply(
      correction.identity().slerp(deltaQ,Math.min(.40,.096/Math.max(.001,angle))));
    sleeve.scale.z=clamp(.05+.69*distance,.115,.352)/holdSize;
  }
  function wardrobe(data){
    const gear=data?.gear, colors=data?.gearColors, diving=!!data?.scubaVisual;
    const avatar=data?.v4, item=avatar?.items?.outfit;
    // Choose the finished V9 body even when an extra skinned layer or a
    // clothing coverage clone precedes it in the scene.
    const body=avatar?.v9&&avatar._v9Body;
    const standard=(body&&avatar.atlasMeshes?.find(o=>o.isSkinnedMesh&&
      (o.geometry.userData.basePos||o.geometry.attributes.position)===body))||
      avatar?.atlasMeshes?.find(o=>o.isSkinnedMesh&&o.geometry.attributes.uv);
    const mesh=diving?standard:avatar?.footMesh||standard;
    const skeleton=avatar?.footSkin==='skeleton'||data?.pirateSkin==='skeleton';
    const real=data?.pirateSkin==='skeleton'||data?.pirateSkin==='pilly' ? (diving?mesh:avatar?.footMesh) : mesh;
    const cut=item?.nativeCut?item.obj?.geometry:null, version=cut?.attributes?.color?.version;
    const female=!!(avatar?.female??gear?.body);
    const active=avatar?._v7Tint;
    const tint=active?.v7On?.value?.x?active.v7Skin?.value:null;
    const armDetail=!!(body&&real===standard&&(Array.isArray(real?.material)?real.material[0]:real?.material)?.map&&avatar.lod==='hi'&&!avatar._compactV9&&gfxFlags.nativeTex&&!gfxFlags.compact&&!gfxFlags.phoneMode&&!avatar.footMesh&&data?.pirateSkin!=='skeleton'&&data?.pirateSkin!=='pilly');
    const refit=lastArmDetail!==armDetail||atlasMesh!==real||lastNative!==real?.geometry||lastCut!==cut||lastVersion!==version||lastBody!==female||lastTop!==gear?.outfit;
    if(!styled||refit||avatar!==lastAvatar||tint!==lastTint||tint?.r!==lastRed||tint?.g!==lastGreen||tint?.b!==lastBlue||
       gear!==lastGear||colors!==lastColors||diving!==lastDiving||data?.pirateSkin!==lastSkin||
       lastSkinIndex!==gear?.skinColor||lastDye!==gear?.outfitColor){
      lastArmDetail=armDetail;lastNative=real?.geometry;lastCut=cut;lastVersion=version;lastBody=female;lastTop=gear?.outfit;
      lastSkinIndex=gear?.skinColor;lastDye=gear?.outfitColor;
      styled=true;lastGear=gear;lastColors=colors;lastDiving=diving;lastSkin=data?.pirateSkin;
      const cloth=outfitColors(gear?.outfit,clothColors(gear,colors));
      lastAvatar=avatar;lastTint=tint;
      lastRed=tint?.r;lastGreen=tint?.g;lastBlue=tint?.b;
      const picked=SKIN_SWATCHES[(gear?.skinColor||0)-1]?.[1];
      const tone=picked??tint??(lastSkin==='skeleton'||lastSkin==='pilly'||diving?null:paintedTone(avatar))??(female?'#e8b48a':'#d99b6c');
      const skin=skeleton?'#e5dfcd':lastSkin==='pilly'?'#57a64e':tone;
      const bare=!gear?.outfit||/^(shirtless|tank|singlet|tshirt)$/.test(gear.outfit);
      palette[0].set(diving?'#1c282a':skin);
      palette[1].set(diving?'#263c42':bare?skin:cloth.cloth);
      palette[2].set(diving?'#5daab0':bare?skin:cloth.trim);
      palette[3].set('#92959b');
      if(refit||atlasMesh!==real){
        atlasMesh=real;atlasMat?.dispose();diveMat?.dispose();atlasMat=real?viewArmAtlas(real,armDetail):null;
        diveMat=real&&diving?suitMaterial(female,avatar?.lod==='lo',true):null;
      }
      if(!diving&&diveMat){diveMat.dispose();diveMat=null;}
      if(diving&&real&&!diveMat)diveMat=suitMaterial(female,avatar?.lod==='lo',true);
      if(diveMat){diveMat.emissive.setHex(0x22494f);diveMat.emissiveIntensity=.38;}
      if(atlasMat){
        const u=atlasMat.userData.armUniforms;
        u.armDyeOn.value=(!avatar?.footMesh&&(picked||tint))?1:0;u.armDye.value.set(picked||tint||0xffffff);
      }
      for(let i=0;i<2;i++){
        const h=hands[i],style=h.userData.style;
        const native=nativeViewArms(real,i?1:-1,female,!!(body&&real===standard&&avatar.lod==='hi'&&!avatar._compactV9));
        style.native=native;style.skinMat=native?(diving?diveMat:atlasMat):mat;
        if(refit){
          style.fitted?.dispose();
          style.fitted=cut&&(!avatar?.footMesh||skeleton)?wornSleeve(item,i?1:-1,female,native?.bare||style.bare,armDetail&&!!native):null;
        }
        const fore=diving?(native?.bare||style.dive):style.fitted||native?.bare||((bare||avatar?.footMesh)?style.bare:style.coat);
        style.fore=fore;h.children[1].geometry=fore;
        h.children[1].material=fore.hasAttribute('aNativeMask')?style.skinMat:mat;
        for(let i=1;i<3;i++)shade(h.children[i].geometry,palette);
        shade(style.plain,palette);shade(style.gun,palette);
        shade(style.rim,palette);shade(style.stride,palette);
      }
    }
  }
  const [,right]=hands, swing=new Float32Array(6);
  const handPosition=new T.Vector3(), target=new T.Vector3(), axis=new T.Vector3(0,0,1);
  const elbow=new T.Vector3(),orient=new T.Quaternion();
  let source=null,held=null,heldHand=1,drawTime=0,lastTime=0,wall=0,lag=0,priorYaw=null;
  const shoulder=new T.Vector3(),q=new T.Quaternion(),face=new T.Quaternion();
  const normal=new T.Vector3(0,1,0),supportSocket=new T.Vector3();
  const gripAnchor=new T.Vector3(),hookBend=new T.Vector3(),offsetBias=new T.Vector3();
  const defaultRear=new T.Vector3(0,.004,0),defaultFront=new T.Vector3();
  function update(camera,battle,w,mode,t,vr,m,appearance) {
    locked.fill(false);
    for(const root of hands){
      const hand=root.children[0],sleeve=root.children[1],style=root.userData.style;
      if(style.seal&&sleeve.material===style.seal.material)sleeve.material=style.seal.source;
      if(style.joint&&sleeve.material===style.joint.material)sleeve.material=style.joint.source;
      sleeve.position.set(0,0,0);hand.position.set(0,0,0);
      root.children[2].position.set(0,0,0);root.children[2].rotation.set(0,0,0);
      if(root.children[2].morphTargetInfluences)root.children[2].morphTargetInfluences[0]=0;
      if(hand.morphTargetInfluences)hand.morphTargetInfluences[0]=0;
    }
    wardrobe(appearance);
    group.visible=true;
    const rig=battle?.rig, st=rig?.st;
    const dig=!vr&&m?.kind==='ground'?m.dig:null;
    const climb=m?.kind==='ladder'||m?.kind==='boarding';
    const busy=!!dig||m?.kind==='ladder'||m?.kind==='boarding'||m?.kind==='mantle'||m?.kind==='gun'||m?.kind==='wheel';
    const swimming=m?.kind==='swim';
    const gun=!busy&&!swimming&&battle?.zone===2;
    const blade=!busy&&(swimming?!!battle?.swimSword:battle?.zone===1);
    const activeGear=appearance?.gear;
    const equippedHook=activeGear?.hook;
    const hook=equippedHook&&equippedHook!=='none'?(activeGear.hookSide==='L'?0:1):-1;
    const arm=blade?bladeIndex(activeGear,rig):1;
    const brace=blade?braceWeight(st?.act,battle.swordTiming):0;
    const gripSide=arm?1:-1;
    for(let i=0;i<2;i++){
      const h=hands[i],hasHook=i===hook;
      const dressed=hasHook?appearance?.v4?.items?.[i?'handR':'handL']:null;
      const obj=dressed?.id===(i?'hook_r':'hook_l')?dressed.obj:null;
      const matching=obj&&(!!obj.userData.gold===(equippedHook==='hook_gold'));
      const realHook=matching?nativeViewHook(obj,i?1:-1,lastBody):null;
      const hookNode=h.children[3];hookNode.rotation.set(0,0,0);hookNode.position.set(0,0,0);hookNode.scale.setScalar(1);
      if(realHook){hookNode.geometry=realHook;hookNode.material=obj.material;}
      const onGun=gun&&(i===1||(!vr&&!m?.contacts?.[0]));
      const jogging=!vr&&!blade&&!gun&&m?.kind==='ground';
      const style=h.userData.style;
      h.children[1].geometry=realHook?fitHookForearm(style.fore,realHook):style.fore;
      const tracked=vr&&(i?vr.right:vr.left);
      const squeeze=tracked?clamp(tracked.squeeze??(tracked.b?.[1]?1:0),0,1):0;
      const closed=!!dig||climb||(blade&&(i===arm||!swimming&&!vr))||!!(vr&&style.native);
      const shape=blade&&i===arm&&style.native?'sabre':onGun?(style.native&&!i?'support':'gun'):closed&&style.native?'grasp':jogging?'stride':'plain';
      h.children[0].geometry=style.native?.[shape]||style[shape];
      h.children[0].material=style.native?style.skinMat:mat;
      if(style.native){h.children[2].geometry=style.native.open;h.children[2].material=style.skinMat;}
      else if(h.children[2].geometry!==style.open){h.children[2].geometry=style.open;h.children[2].material=mat;}
      h.children[0].scale.setScalar(1);
      const open=!dig&&!hasHook&&!onGun&&!(blade&&i===arm)&&(vr?squeeze<=.01&&!climb:!gun&&(!blade||swimming)&&
        (m?.kind==='swim'||m?.kind==='mantle'||(m?.slide>.2&&i===0)||((m?.kind==='ladder'||m?.kind==='boarding')&&!style.native&&!m.rungs[i].closed)));
      h.children[0].visible=!open&&!hasHook;h.children[2].visible=open;h.children[3].visible=!!realHook;
      h.children[0].rotation.set(0,0,0);
      if(style.native&&!hasHook){
        const node=h.children[open?2:0];
        if(node.geometry.morphAttributes.position){
          if(!node.morphTargetInfluences)node.updateMorphTargets();
          const loose=vr?((blade&&i===arm)||onGun||open?0:swimming&&tracked.lastGrip?.94:1-squeeze):
            climb?m.rungs[i].release??(m.rungs[i].closed?0:1):
            swimming&&open?.035+.14*Math.max(0,-Math.sin(m.stroke+(m.dive?.84:Math.PI)*i)):
            blade&&i!==arm?.21-.15*brace:
            jogging&&!dig?clamp((m.flight||0)*(.62-.16*m.air)+.36*m.knee+.23*(1-m.run),0,.84):0;
          node.morphTargetInfluences[0]=loose;
        }
      }
      const width=style.native?1:lastBody?.91:1;
      h.children[1].scale.set(width,width,1);
    }
    const item=gun?rig?.musket:blade?rig?.sword:null;
    const dt=clamp(t-lastTime,0,.06);lastTime=t;
    if(source!==item||(item&&heldHand!==arm)) {
      held?.removeFromParent();held=null;source=item;heldHand=arm;drawTime=t;
      if(item) {
        if(gun){
          const base=(rig.musketId||'navy').replace(/^relic_/,'');
          gripDistance=((lengths[base]||.78)-.31)*scale;
          held=model(item,false);profileAttr=null;slices=null;
          held.name='View musket';held.scale.setScalar(scale);
          held.rotation.y=Math.PI;held.position.set(0,.012,trigger);
        }else held=model(item);
        hands[arm].add(held);
        if(!gun){held.scale.set(.70,.83,.70);held.position.y=.063;held.rotation.y=Math.PI;}
      }
    }
    const gripR=gun&&weaponEmpty('musket',rig?.musketId,'grip_r');
    const gripL=gun&&weaponEmpty('musket',rig?.musketId,'grip_l');
    const gx=gripR?gripR.x*scale:0,gy=.012-(gripR?.y||0)*scale,gz=gripR?gripR.z*scale:trigger;
    if(held&&gun){
      const detail=!vr&&appearance?.v4?.lod==='hi';
      const display=!item.userData.forge&&musketDisplay(rig.musketId,detail);
      held.geometry=display||item.geometry;
      held.visible=!!item.userData.forge||!!display||!item.geometry?.userData?.awaitingNativeView;
    }
    const recoil=clamp(st?.recoil||0,0,1), phase=reloadPhase(st);
    const frameWidth=clamp((camera.aspect||1)/.94,.47,1);
    digGrip.prepare(dig,hook,frameWidth,camera);
    wetness=swimming?1:Math.max(0,wetness-dt*.19);
    if(atlasMat)atlasMat.userData.armUniforms.armWet.value=wetness;
    const service=ease(.08,.32,phase)*(1-ease(.69,.99,phase));
    const ads=gun?(battle.tps?.st?.ads||0):0;
    const kick=recoil*recoil;
    if(vr){
      for(let i=0;i<2;i++){
        const root=hands[i], h=i?vr.right:vr.left;
        root.visible=h.tracked;
        const sleeve=root.children[1];
        sleeve.quaternion.copy(root.children[0].quaternion);sleeve.scale.z=.48;
        if(h.tracked){
          root.position.copy(h.position);
          // The pointing ray controls the bore. Palm roll and the sabre
          // follow the grip space, independent of camera pitch and gait.
          root.quaternion.copy(gun&&i===1?h.quaternion:h.palmQ||h.quaternion);
          if(blade&&i===arm&&root.userData.style.native)
            sabreGrip(root,i?1:-1);
          else if(gun&&i===1&&hook!==i&&root.userData.style.native){
            const palm=root.children[0];
            palm.rotation.set(.13,.19,-1.26,'YXZ');
            palm.position.set(0,-.024,-.076).applyQuaternion(palm.quaternion).negate();
            sleeve.position.copy(palm.position);
          }else if(h.grip&&!h.optical&&i!==hook){
            // Controller position is in the palm. Move the cuff back along
            // its own axis. An optical wrist already has the correct origin.
            root.position.addScaledVector(target.copy(axis).applyQuaternion(root.quaternion),.066);
          }
          if(h.optical){
            if(blade&&i===arm&&root.userData.style.native)
              root.quaternion.multiply(q.copy(root.children[0].quaternion).invert());
            root.position.sub(target.copy(sleeve.position).applyQuaternion(root.quaternion));
          }
        }
      }
      if(gun&&held){
        // Grip remains tracked in metres. Tuck the heel when raising the gun
        // close to the eye. Neither head transform nor controller ray moves.
        const near=1-ease(.20,.40,right.position.distanceTo(camera.position));
        held.rotation.x=.08*kick+.09*near;
        held.position.set(gx,gy-.023*near,gz+.012*kick-.045*near);
      }
    }else{
      if(gun&&held){
        held.rotation.x=0;held.position.set(gx,gy,gz);
        const attr=held.geometry?.attributes?.position;
        if(!slices||profileAttr!==attr){slices=profile(held);profileAttr=attr;}
      }
      // Quick draw. A turn lags the wrists a little but never changes the aim ray.
      const draw=1-ease(0,.21,t-drawTime);
      const turn=(w?.camYaw||0)-(priorYaw??w?.camYaw??0);priorYaw=w?.camYaw??null;
      lag=clamp(lag*Math.exp(-dt*14)+Math.sin(turn)*.125,-.039,.039);
      wall=T.MathUtils.damp(wall,w?.eyeWall||0,21,dt);
      const moving=Math.min(1,(w?.speed||0)/6);
      const sway=Math.sin(t*8)*.014*moving, breath=.005*Math.sin(t*2.4);
      if(blade&&!swimming&&st?.act)swordPose(st.act,battle.swordTiming,swing);
      for(let i=1;i>=0;i--){
        const root=hands[i],side=i?1:-1;
        root.visible=true;
        const bob=sway*side+breath;
        if(gun&&i){
          const sight=ads*(1-service);
          const relaxed=(1-sight)*(1-service)*(1-recoil);
          const sprint=(m?.run||0)*relaxed,slide=(m?.slide||0)*relaxed;
          const rest=1-sight, tuck=wall*.32+draw*.36;
          const slim=1-ease(.52,1.25,camera.aspect);
          const tangent=Math.tan(camera.fov*Math.PI/360)/camera.zoom;
          const scope=ease(1.57,2.92,camera.zoom);
          const carry=.192-.091*slim;
          const pump=sprint*(m?.quiet?.5:1),stride=m?.stride||0;
          const swayX=.023*pump*Math.sin(stride);
          const swayY=.012*pump*Math.sin(2*stride-.62);
          // Shoulder the butt below the eye, slide the trigger hand in and
          // align the bore. Aim is independent of breath, stride and turn lag.
          root.position.set(carry*rest+lag*rest+.052*service+swayX,
            -.224+.065*sight+bob*rest*(1-sprint)+swayY-.052*service-.20*draw-.050*wall-.059*sprint+.028*slide-.067*(m?.knee||0)*relaxed,
            -.438+.136*sight+.028*kick+.032*service+.036*wall-.020*slim);
          root.rotation.set(.084*rest+.022*sight+.072*kick-.24*service-tuck-.17*sprint,
            (.193-.092*slim)*rest+.28*service+.31*sprint+.50*swayX,
            -.46*service-.052*rest-.28*slide,'YXZ');
          if(held){
            // Keep the rear plate completely below the frame at full aim.
            // At 3× the optical overlay takes over the whole field of view.
            root.updateMatrix();held.updateMatrix();
            toEye.multiplyMatrices(root.matrix,held.matrix);
            const gap=tangent*(.128+.054*sight+.95*scope);
            const bottom=Math.max(gap,tangent*1.04*ease(.43,.97,sight));
            root.position.y-=dropBelow(slices,toEye,bottom,gap);
          }
        }else if(gun){
          const reach=ease(.23,.48,phase)*(1-ease(.63,.89,phase));
          if(gripL&&held){
            supportSocket.copy(gripL).multiplyScalar(scale).applyQuaternion(held.quaternion).add(held.position);
            handPosition.copy(supportSocket);handPosition.y-=.012;
          }else handPosition.set(-.004,-.004,-gripDistance);
          // Nest the natural support palm against the underside, at a
          // slight inward angle instead of flat across the stock.
          handPosition.x-=.012;handPosition.y-=.016;
          target.set(-.077,.036+.016*Math.sin(phase*41),-.044);
          handPosition.lerp(target,reach);
          handPosition.x-=.079*Math.sin(Math.PI*reach);
          root.position.copy(handPosition).applyQuaternion(right.quaternion).add(right.position);
          root.rotation.set(.39*reach,-.57*reach-.095*(1-reach),.74*reach+.23*(1-reach),'YXZ');
          root.quaternion.premultiply(right.quaternion);
        }else if(blade&&i===arm&&swimming){
          swimSwordPose(root,i,m,st?.act,battle.swordTiming,frameWidth,draw);
        }else if(blade&&i===arm){
          const a=st?.act?swing:guard;
          const resting=st?.act?0:1;
          root.position.set(gripSide*a[0]*frameWidth+lag*resting,a[1]+(bob-.21*draw-.087*wall)*resting,a[2]+.062*wall*resting);
          root.rotation.set(a[3]-(draw*.55+wall*.42)*resting,gripSide*a[4],gripSide*a[5],'YXZ');
          if(resting&&m&&!swimming){
            root.position.y+=.028*m.run*Math.sin(m.stride)-.075*m.knee-.045*m.slide;
            root.rotation.z-=gripSide*.36*m.slide;root.rotation.x-=.17*m.run;
          }
        }else if(dig){
          digGrip.point(root,i);
        }else if(m?.kind==='mantle'){
          const brace=Math.sin(Math.PI*clamp(m.mantle+(i?.032:-.032),0,1));
          const press=ease(.41,.86,m.mantle);
          root.position.set(side*(.245-.018*brace),-.306+.161*brace-.09*press,-.46-.163*brace+.081*press);
          root.rotation.set(.25-.73*brace,-side*.16,side*.33,'YXZ');
        }else if(m?.kind==='swim'){
          swimPose(root,i,m,brace,true);
        }else if(blade&&m?.kind==='ground'){
          offGuard(root,i,m,brace);
        }else if(m?.kind==='ground'&&!blade){
          groundPose(root,i,m,true);
        }else if(w?.swim||w?.ridePose==='ladder'){
          const phase=t*(w.swim?3.4:4.5)+i*Math.PI;
          root.position.set(.25*side,-.18+.17*Math.sin(phase),-.45-.15*Math.cos(phase));
          root.rotation.set(.2,-side*.28,.23*side);
        }else{
          const brace=blade&&st?.act?Math.sin(Math.PI*clamp(st.act.t/battle.swordTiming.dur,0,1)):0;
          root.position.set(side*(.26+.035*brace),-.251+bob+.06*brace,-.476-.05*side*Math.cos(t*8)*moving);
          root.rotation.set(.12,-side*.16,side*.29);
        }
      }
      // Aim the sleeves toward elbows just outside the frame. A blade turn
      // moves the wrist without rotating the elbow across the player's sight.
      for(let i=0;i<2;i++){
        const root=hands[i],sleeve=root.children[1];
        if(!gun&&!dig&&!(blade&&i===arm))root.position.x*=frameWidth;
        const side=i?1:-1,hooked=hook===i;
        if(dig)seatGrip(root,side,hooked,hooked?side*.80:0);
        else if(blade&&i===arm&&root.userData.style.native)
          sabreGrip(root,side);
        else if(gun&&!hooked&&root.userData.style.native){
          // Independent trigger and support wrists. The weapon retains
          // its authoritative parent, scale and optic alignment.
          const hand=root.children[0];
          hand.rotation.set(i?.16:.24,i?.21:-1.04,i?-1.26:2.97,'YXZ');
          hand.position.set(0,i?-.024:-.030,-.076).applyQuaternion(hand.quaternion).negate();
          if(i){hand.position.y-=.016;hand.position.x+=.009;}
          else{hand.position.y+=.018;hand.position.x+=.014;}
          sleeve.position.copy(hand.position);
        }
        const free=!gun&&!dig&&!(blade&&i===arm)&&!m?.contacts?.[i];
        if(free){
          const length=freeWrist(root,i,m,frameWidth,blade,brace);
          sleeve.scale.z=(swimming?swimForearmLength(length):clamp(length,.21,.58))/holdSize;
          sleeve.quaternion.identity();
        }else{
          if(gun)elbow.set((i?.386:-.322)*(.52+.48*frameWidth),-.51,-.053);
          else if(swimming)swimElbow(elbow,root.position,side,frameWidth);
          else elbow.set((i?.345:-.345)*frameWidth,-.60,.02);
          wristOffset.copy(sleeve.position).applyQuaternion(root.quaternion);
          elbow.sub(root.position).sub(wristOffset);
          sleeve.scale.z=swimming?swimForearmLength(elbow.length())/holdSize:clamp(elbow.length()/holdSize,.24,1.74);
          orient.setFromUnitVectors(axis,elbow.normalize());
          sleeve.quaternion.copy(root.quaternion).invert().multiply(orient);
          if(blade&&i===arm&&root.userData.style.native)
            swordWrist(root,swimming);
        }
        root.position.applyQuaternion(camera.quaternion).add(camera.position);
        root.quaternion.premultiply(camera.quaternion);
      }
    }
    // World-space grips stay on their targets while the camera pans. A held VR
    // controller only snaps the last few centimetres, never the entire arm.
    if(m){
      face.setFromAxisAngle(normal,m.heading+Math.PI);
      for(let i=0;i<2;i++){
        const root=hands[i],side=i?1:-1,h=vr&&(i?vr.right:vr.left);
        const contact=m.contacts[i]&&!(i===arm&&(gun||blade));
        if(!vr&&mode==='helm'&&!contact){root.visible=false;continue;}
        if(!root.visible)continue;
        const hold=contact&&(!vr||(h.b[1]&&h.position.distanceTo(m.reach[i])<.205));
        if(hold){
          locked[i]=true;
          root.position.copy(m.reach[i]);
          root.rotation.set(m.kind==='wheel'?-.13:.08,-side*.12,side*(m.kind==='wheel'?.92:1.33),'YXZ');
          root.quaternion.premultiply(face);
          const hooked=hook===i;
          if(m.kind==='wheel'&&m.rimQ){
            root.quaternion.copy(m.rimQ[i]);
            if(hooked){
              const tip=root.children[3];
              if(tip.visible)helmHookPose(tip,m.rimSize,m.rimLift[i]);
            }else{
              const hand=root.children[0];
              hand.geometry=root.userData.style.native?.rim||root.userData.style.rim;
              hand.scale.setScalar(m.rimSize);
              if(!hand.morphTargetInfluences)hand.updateMorphTargets();
              hand.morphTargetInfluences[0]=m.rimLift[i];
              if(root.userData.style.native){
                // Clear the rim radially before opening the fingers to regrip.
                hand.position.set(0,-.009+.075*Math.sqrt(m.rimLift[i]),.064).multiplyScalar(m.rimSize);
                hand.rotation.set(.10-.11*m.rimLift[i],0,0);
              }else hand.rotation.set(-.11*m.rimLift[i],0,0);
            }
          }else if(climb&&(hooked||root.userData.style.native)){
            const release=vr?0:m.rungs[i].release||0;
            root.rotation.set(.12-.39*release,-side*.09,side*.05,'YXZ');
            root.quaternion.premultiply(face);
            seatGrip(root,side,hooked,hooked?side*.67:0,.08,release);
          }else root.children[0].rotation.x=.10;
          if(vr&&!hooked){
            root.children[0].visible=true;root.children[2].visible=false;
            if(m.kind!=='wheel'&&root.children[0].morphTargetInfluences)root.children[0].morphTargetInfluences[0]=0;
          }
          if(m.kind==='wheel'&&m.helmFrame){
            solveWheel(root,side,m,hooked);
            continue;
          }
        }
        if(hold){
          // Aim from the wrist toward an elbow below the shoulder. Avoid the
          // eyes when looking back or bringing controllers near the face.
          shoulder.set(.275*side,-.48,-.075).applyQuaternion(vr?camera.quaternion:face).add(camera.position);
          const sleeve=root.children[1];
          elbow.copy(shoulder).sub(root.position).sub(wristOffset.copy(sleeve.position).applyQuaternion(root.quaternion));
          const length=elbow.length();
          sleeve.scale.z=clamp(length/holdSize,.15,1.62);
          if(length>.001){
            orient.setFromUnitVectors(axis,elbow.normalize());
            sleeve.quaternion.copy(q.copy(root.quaternion).invert()).multiply(orient);
          }
        }
      }
    }
    if(hook>=0){
      const root=hands[hook],sleeve=root.children[1],tip=root.children[3];
      // Exclusive even after rim/mantle/tracked-grip overrides. An asset
      // that is not ready leaves a cuff, never a skin or substitute hand.
      root.children[0].visible=root.children[2].visible=false;
      if(tip.visible&&!vr&&!gun&&!dig&&!(blade&&hook===arm)&&(swimming||(!blade&&m?.kind==='ground'))){
        // The genuine cup and hook share a pivot. Turn the wrist slightly
        // outward on free strokes so the metal curve doesn't disappear behind
        // the cup in an eye-on-axis pose. Never turn authored station contacts.
        const flip=hook?1:-1;
        tip.rotation.set(.028,flip*.04,flip*(swimming?.53:.24));
      }
      if(gun&&held?.visible&&tip.visible){
        // On VR keep independent 6DoF hands, except for the wrist which
        // already owns the gun. Never pull the free controller off its pose.
        if(hook===1){
          cradle(tip,held,gripR,defaultRear,gripAnchor,.83,offsetBias.set(.028,-.023,-.012),hookBend);
          sleeve.position.copy(tip.position);
        }else if(!vr){
          defaultFront.set(0,.004,-gripDistance);
          cradle(tip,held,gripL,defaultFront,gripAnchor,-.57,offsetBias.set(.012,-.020,0),hookBend);
          const serviceGrip=ease(.23,.48,phase)*(1-ease(.63,.89,phase));
          if(serviceGrip<.999){
            const alpha=1-serviceGrip;
            // Preserve the shoulder destination while the wrist finds the
            // socket. A change of the grip cannot shear the cuff off the arm.
            shoulder.set(0,0,holdSize*sleeve.scale.z).applyQuaternion(sleeve.quaternion)
              .applyQuaternion(root.quaternion).add(root.position);
            gripAnchor.copy(tip.position).applyQuaternion(right.quaternion).add(right.position);
            root.position.lerp(gripAnchor,alpha);
            root.quaternion.slerp(right.quaternion,alpha);
            elbow.copy(shoulder).sub(root.position).applyQuaternion(q.copy(root.quaternion).invert());
            sleeve.scale.z=clamp(elbow.length()/holdSize,.24,1.74);
            if(elbow.lengthSq()>.000001)sleeve.quaternion.setFromUnitVectors(axis,elbow.normalize());
          }
          tip.position.set(0,0,0);
        }
      }
    }
    for(let i=0;i<2;i++){
      const root=hands[i];
      if(!root.visible)continue;
      if(vr&&!locked[i])trackedSleeve(root,camera,i?1:-1);
      if(!vr&&m?.kind!=='wheel')sealWrist(root);
    }
    // Transmit only the local display transform to the cosmetic tracer. Keep
    // combat origin, cover, cooldowns and the network weapon rig unchanged.
    if(w?.eyeRay) {
      const ray=w.eyeRay;
      ray.barrel=null;
      if(gun&&held?.visible&&right.visible){
        held.updateWorldMatrix(true,false);ray.barrel=held.matrixWorld;
      }
    }
    if(mode==='canoe'||(mode==='helm'&&!m))group.visible=false;
  }
  return {update,hide(){group.visible=false;}};
}
