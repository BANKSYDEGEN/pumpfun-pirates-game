// Architectural surfaces, brass lettering and oil lamps in three draws per shop.
import * as T from 'three';
import { workDecks } from './tradeConfig.js';
import { masonryBatch } from '../beaconSurface.js';
import { finishMaterial } from './courtFinish.js';
import { fishDisplaySkin } from './fishDisplaySkin.js';

const layers=[1,0,1,2,4,3,3,3,15,15,5,15,15,6,5,0,0,5,15,15,8,0];
const size=[3.15,2.64,1.62,1.25,2.17,1.2,.7,.88,1,1,.33,1,1,1.78,.62,2.3,2.54,.81,1,1,.4,1.3];
const clock={value:0}, shared=new Map();
export function tickTrade(t){clock.value=t%4096;}
function projection(g,lanterns){
  const {position:p,normal:n,lhKind:k}=g.attributes;
  const st=new Float32Array(3*p.count), glow=new Uint8Array(p.count);
  let next=0;
  function step(limit=p.count){
  const stop=Math.min(p.count,next+limit);
  for(let i=next;i<stop;i++){
    const kind=k.getX(i), m=size[kind], flat=Math.abs(n.getY(i))>.71, front=Math.abs(n.getZ(i))>=Math.abs(n.getX(i));
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    st[i*3]=(flat||front?x:z)/m;st[i*3+1]=(flat?-z:y)/m;st[i*3+2]=layers[kind];
    let lit=0;
    for(let j=0;j<lanterns.length;j++){
      const l=lanterns[j], dx=x-l[0],dy=y-l[1],dz=z-l[2];
      const r2=dx*dx+dy*dy+dz*dz;
      if(r2<15)lit+=l[3]*(1-r2/15)/(1+1.3*r2);
    }
    glow[i]=Math.min(255,lit*255);
  }
  next=stop;
  if(next<p.count)return false;
  if(g.userData.localUV){
    for(const [first,uv] of g.userData.localUV)for(let j=0;j<uv.length;j++){
      st[(first+j)*3]=uv[j][0];st[(first+j)*3+1]=uv[j][1];st[(first+j)*3+2]=16;
    }
    delete g.userData.localUV;
  }
  g.setAttribute('aCourt',new T.BufferAttribute(st,3));
  g.setAttribute('aLamp',new T.BufferAttribute(glow,1,true));
  return true;
  }
  return {step};
}
function surface(low,painted=false){
  const tag=low?'compact':painted?'fish_full':'full';
  if(shared.has(tag))return shared.get(tag);
  const opts={side:T.DoubleSide,vertexColors:true};
  const m=finishMaterial(new T.MeshStandardMaterial({...opts,roughness:.79}),low);
  const finish=m.onBeforeCompile;
  const paintedSkin=painted?fishDisplaySkin():null;
  m.name='harbor_trade_'+tag;
  m.customProgramCacheKey=()=>m.name;
  m.onBeforeCompile=(s,r)=>{
    finish(s,r);
    // Keep real plaster, roof and wood texture farther down the pier. This
    // only changes the existing blend, with no new map sample or material.
    s.fragmentShader=s.fragmentShader.replace('smoothstep(52.,129.,length(vViewPosition))',
      low?'smoothstep(60.,145.,length(vViewPosition))':'smoothstep(80.,190.,length(vViewPosition))');
    if(paintedSkin){
      s.uniforms.fishDisplay={value:paintedSkin};
      // This module's original court program still calculated both map
      // reads for untextured enamel/glass, throwing their results away.
      // Fish-body UV is a different atlas page. Do exactly one texture
      // read there, and keep every original textured wall/wood calculation.
      // All derivatives stay outside the per-face conditional.
      s.fragmentShader='uniform sampler2D fishDisplay;\n'+s.fragmentShader.replace(
        /vec3 cTex=textureLod\(courtRGB,cUV,cLOD\)\.rgb;[\s\S]*?if\(cLayer<14\.5\)diffuseColor\.rgb\*=mix\(vec3\(1\.\),cMod,cFade\);/,
        `if(cLayer==16.)diffuseColor.rgb*=textureGrad(fishDisplay,vCourt.xy,cDx,cDy).rgb;
          else if(cLayer<14.5){
            vec3 cTex=textureLod(courtRGB,cUV,cLOD).rgb;
            vec3 cMod=clamp(cTex*cTex*1.676,vec3(.22),vec3(1.58));
            diffuseColor.rgb*=mix(vec3(1.),cMod,cFade);
          }`).replace(
        'vec3 cN=textureLod(courtN,cUV,cLOD).xyz*2.-1.;', '')
        .replace('vec3 cR1=cross(cQy,normal),cR2=cross(normal,cQx);',
          'if(cLayer<14.5){vec3 cN=textureLod(courtN,cUV,cLOD).xyz*2.-1.;vec3 cR1=cross(cQy,normal),cR2=cross(normal,cQx);')
        .replace('if(cLayer<14.5)normal=normalize(normal+(cT*cN.x+cB*cN.y)*cInv*cWeight*reliefFade*cRelief);',
          'normal=normalize(normal+(cT*cN.x+cB*cN.y)*cInv*cWeight*reliefFade*cRelief);}')

    }
    s.uniforms.shopTime=clock;
    s.vertexShader='attribute float lhKind; attribute float aLamp; varying vec3 vShop;\n'+s.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvShop=vec3(lhKind,aLamp,position.y);');
    s.fragmentShader='uniform float shopTime; varying vec3 vShop;\n'+s.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        float sku=floor(vShop.x+.5);
        bool castMetal=sku>=5.&&sku<=7.;
        bool enamel=sku==9.||sku==16.||sku==19.||sku==21.;
        if(enamel)roughnessFactor=.29;
        if(sku==4.)roughnessFactor=.57;
      `)
      .replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        if(castMetal)metalnessFactor=.33;
      `)
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        float flame=1.+.054*sin(shopTime*5.2+vShop.z)+.028*sin(shopTime*13.);
        totalEmissiveRadiance+=diffuseColor.rgb*(vec3(.19,.141,.107)+vec3(1.75,.89,.34)*vShop.y*flame);
        if(sku==11.)totalEmissiveRadiance+=diffuseColor.rgb*2.6*flame;
        if(sku==8.)totalEmissiveRadiance+=diffuseColor.rgb*.72;
        if(castMetal||enamel){
          float fres=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
          totalEmissiveRadiance+=vec3(.83,.9,1.)*clamp(fres,0.,1.)*(enamel?.21:.09);
        }
      `);
  };
  shared.set(tag,m);return m;
}

const css=hex=>'#'+new T.Color(hex).getHexString();
function lettering(boards,low){
  if(!boards.length||typeof document==='undefined')return;
  const canvas=document.createElement('canvas'), W=low?512:1024,H=low?92:184;
  canvas.width=W;canvas.height=boards.length*H;
  const c=canvas.getContext('2d');
  if(!c)return;
  const vs=[],uv=[],idx=[];
  boards.forEach(([text,x,y,z,w,h,fg,bg,yaw=0],i)=>{
    const Y=i*H, center=Y+H/2;
    const shade=c.createLinearGradient(0,Y,0,Y+H);
    shade.addColorStop(0,css(new T.Color(bg).multiplyScalar(.52)));
    shade.addColorStop(.52,css(bg));
    shade.addColorStop(1,css(new T.Color(bg).multiplyScalar(.57)));
    c.fillStyle=shade;c.fillRect(0,Y,W,H);
    c.strokeStyle=css(fg);c.lineWidth=H*.013;c.strokeRect(.014*W,Y+.074*H,W*.972,H*.852);
    c.save();c.translate(W*.5,center+H*.024);
    c.font='bold '+Math.floor(H*.72)+'px Georgia, "Times New Roman", serif';
    c.textAlign='center';c.textBaseline='middle';
    const pitch=c.measureText(text).width+H*.082*(text.length-1);
    c.scale(Math.min(.88*W/pitch,(w/h>7?.15:.2)*W/H),1);
    let at=-.5*pitch;
    for(const ch of text){
      const step=c.measureText(ch).width;
      c.fillStyle='rgba(0,0,0,.64)';c.fillText(ch,at+step/2+2,H*.025);
      c.fillStyle=css(fg);c.fillText(ch,at+step/2,0);
      at+=step+H*.082;
    }
    c.restore();
    for(const sign of [-1,1]){
      c.save();c.translate(W*(.5+.458*sign),center);c.rotate(Math.PI/4);
      c.fillStyle=css(fg);c.fillRect(-H*.039,-H*.039,H*.078,H*.078);c.restore();
    }
    const base=vs.length/3;
    for(const [sx,sy] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      vs.push(x+sx*w*.5*Math.cos(yaw),y+sy*h*.5,z-sx*w*.5*Math.sin(yaw));
      uv.push((sx+1)*.5,1-(Y+H*(.5-sy*.488))/canvas.height);
    }
    idx.push(base,base+1,base+2,base,base+2,base+3);
  });
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=low?1:4;
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vs,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial({map:tex,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
  mesh.name='painted_trade_signs';return mesh;
}
function lamps(lights){
  if(!lights.length)return;
  const points=new T.BufferGeometry(),s=[],p=[];
  for(const [x,y,z,r] of lights){s.push(r);p.push(x,y,z);}
  points.setAttribute('position',new T.Float32BufferAttribute(p,3));
  points.setAttribute('power',new T.Float32BufferAttribute(s,1));
  const m=new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    uniforms:{clock},vertexShader:`attribute float power;uniform float clock;
    void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      p.xyz-=normalize(p.xyz)*.23;
      gl_Position=projectionMatrix*p;
      gl_PointSize=clamp((1.+sin(clock*4.+position.x)*.06)*power*740./max(1.,-p.z),2.,125.);
    }`,
    fragmentShader:`void main(){
      vec2 c=gl_PointCoord*2.-1.;float d=dot(c,c);
      gl_FragColor=vec4(1.,.51,.17,.38*exp(-5.*d)+.39*exp(-34.*d));
    }`});
  const mesh=new T.Points(points,m);mesh.name='oil_lamps';return mesh;
}
// Geometry authoring is deterministic. The stage builder records only scalar
// geometry commands, then emits them in short slices. The public synchronous
// builder (editor/full-map preview and instant interior teleport) still uses
// the exact same operations and materials.
function describe(site,low,far,P,signs,lights){
  P.localUv=!low&&!far&&site.id==='fishmarket'&&(typeof document==='undefined'||!!fishDisplaySkin());
  P.sign=(...args)=>signs.push(args);
  P.lamp=(x,y,z,intensity=1)=>lights.push([x,y,z,intensity]);
  // High keeps the actual exterior trim and shutters even at sea. The
  // facade path still omits full interiors/figures and uses one masonry mesh.
  site.build(P,{low,far:false,facade:far,facadeHigh:far&&!low});
  if(!far)for(const [x,z,h,d] of workDecks[site.id]){
    P.box('wood',0x5d3321,x,.032+h*.5,z,1.27,h,d);
    for(const side of [-1,1]){
      P.box('wood',0x8b5130,x+side*.8,.032+h*.25,z,.32,h*.5,d);
      P.box('brass',0xa8753b,x+side*.615,.022+h,z,.032,.023,d+.006);
    }
  }
}
function finishHall(site,low,far,g,signs,lights){
  const group=new T.Group(),mesh=new T.Mesh(g,surface(low,!low&&!far&&site.id==='fishmarket'&&!!fishDisplaySkin()));
  group.name=site.id+(far?'_distant':'_detail');mesh.name=site.id+'_masonry';
  mesh.castShadow=!low&&!far;mesh.receiveShadow=true;
  group.userData.noMerge=true;group.add(mesh);
  // The compact facade keeps its paint, signs and lanterns at every range.
  // Only the detailed room and figures are streamed independently.
  const board=lettering(signs,low);
  if(board)group.add(board);
  const glow=lamps(lights);if(glow)group.add(glow);
  group.userData.signs=signs.map(s=>s[0]);
  return group;
}
export function buildTradeHall(site,low=false,far=false){
  const P=masonryBatch({low:low||far,far}),signs=[],lights=[];
  describe(site,low,far,P,signs,lights);
  const g=P.finish();projection(g,lights).step();
  return finishHall(site,low,far,g,signs,lights);
}
export function beginTradeHall(site,low=false){
  const commands=[], signs=[],lights=[];
  // Snapshot array operands so the staged emitter cannot observe later
  // mutations by a procedural builder.
  const copy=a=>Array.isArray(a)?a.map(copy):a;
  const record={};
  for(const key of ['box','rod','tri','quad','cyl'])record[key]=(...args)=>commands.push([key,args.map(copy)]);
  describe(site,low,false,record,signs,lights);
  let P=masonryBatch({low,far:false}),at=0,g=null,projector=null,room=null,cancelled=false;
  function step(budget=4){
    if(cancelled||room)return room;
    const now=()=>performance.now(), end=now()+budget;
    // Check the deadline every eight geometry commands, not per vertex.
    while(at<commands.length){
      const [key,args]=commands[at++];P[key](...args);
      if(at%8===0&&now()>=end)return null;
    }
    if(!g){
      g=P.finish();P=null;commands.length=0;at=0;
      projector=projection(g,lights);
      if(now()>=end)return null;
    }
    while(projector){
      if(projector.step(256)){projector=null;break;}
      if(now()>=end)return null;
    }
    if(now()>=end)return null;
    room=finishHall(site,low,false,g,signs,lights);
    return room;
  }
  function dispose(){
    if(cancelled||room)return;
    cancelled=true;commands.length=0;P=null;projector=null;g?.dispose();g=null;
  }
  return {step,dispose};
}
export function disposeTradeHall(hall){
  if(!hall)return;
  hall.removeFromParent();
  for(const child of hall.children){
    child.geometry?.dispose();
    const mat=child.material;
    if(mat&&!mat.userData.shared){mat.map?.dispose();mat.dispose();}
  }
  hall.clear();
}
