// Architectural surfaces, lettering, oil lamps and seals in four draws per shop.
import * as T from 'three';
import { powderTarget } from './powderRange.js';
import { guildArchitecture } from './guildArchitecture.js';
import { onGuildMark,drawGuildMark } from './guildMark.js';
import { masonryBatch } from '../beaconSurface.js';
import { finishMaterial, STREET_BOUNCE } from './courtFinish.js';

const layers=[1,0,1,2,4,3,3,3,15,15,5,15,15,6,5,0,0,5,15,15,8,0];
const size=[3.15,2.64,1.62,1.25,2.17,1.2,.7,.88,1,1,.33,1,1,1.78,.62,2.3,2.54,.81,1,1,.4,1.3];
const clock={value:0}, shared=new Map();
export function tickGuild(t){clock.value=t%4096;}
function project(g,lanterns,site){
  const {position:p,normal:n,lhKind:k}=g.attributes;
  const st=new Float32Array(3*p.count), glow=new Uint8Array(4*p.count), motion=new Int8Array(p.count);
  // Keep the original room spill in R. The other bytes locate the two
  // carriage lamps in shop space, even across a single wide plaster quad.
  // The range, aviary and practice target have no street-facing portal.
  const portal=site?.portal??(site?.style!=null?site:null);
  const center=portal?Math.round(128+portal.dx*16):0;
  const facadeDepth=portal?Math.round(portal.d*8):0;
  const arm=portal?Math.round((portal.door*.5+.414)*32):0;
  for(let i=0;i<p.count;i++){
    const kind=k.getX(i), m=size[kind], flat=Math.abs(n.getY(i))>.71, front=Math.abs(n.getZ(i))>=Math.abs(n.getX(i));
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    st[i*3]=(flat||front?x:z)/m;st[i*3+1]=(flat?-z:y)/m;st[i*3+2]=layers[kind];
    // Positive weights measure the distance to a halyard. Negative weights
    // only mark the hot tips of the swordsmith's fire, leaving the logs still.
    let wave=0;
    if(site?.id==='range'&&kind===14){
      if(y>6.8&&z>12)wave=(Math.abs(x)-4.27)/2.19;
      if(y>3.6&&z< -12)wave=(11.737-Math.abs(x))/1.97;
    }else if(site?.style!=null&&y>9.5&&(kind===14||kind===6)){
      const X=site.w*.5-.018;
      if(z>site.d*.5+.18&&z<site.d*.5+.57&&y>6.42+2.76*(site.storeys-1)+1.31)
        wave=((site.style===0?-1:1)*(X-.83)-x)/1.8;
    }
    if(site?.style===1&&kind===11&&x< -2.4&&Math.abs(z)<1.25&&y<1.95)
      wave=-Math.max(0,(y-1.12)/.56);
    motion[i]=Math.round(Math.max(-1,Math.min(1,wave))*127);
    let lit=0;
    for(let j=0;j<lanterns.length;j++){
      const l=lanterns[j], dx=x-l[0],dy=y-l[1],dz=z-l[2];
      const r2=dx*dx+dy*dy+dz*dz;
      if(r2<15)lit+=l[3]*(1-r2/15)/(1+1.3*r2);
    }
    const j=i*4;
    glow[j]=Math.min(255,lit*255);
    glow[j+1]=center;
    glow[j+2]=facadeDepth;
    glow[j+3]=arm;
  }
  g.setAttribute('aCourt',new T.BufferAttribute(st,3));
  g.setAttribute('aGust',new T.BufferAttribute(motion,1,true));
  g.setAttribute('aLamp',new T.BufferAttribute(glow,4,true));
}
// Local coordinates relative to the fire bed. Darken the base of the
// fixtures and the soot line under the hood, with a falloff over the
// floor independent of the triangulation of the stone slabs.
const smithyLight=`
  vec3 hearthPos=vec3(vEntry.x,vShop.z,vEntry.y+5.8125);
  vec2 groundPt=hearthPos.xz;
  if(abs(hearthPos.x)<6.375 && hearthPos.z<5.8 && hearthPos.z> -4.58){
    float ash=0.;
    if(hearthPos.y<.081){
      float anvil=length(groundPt-vec2(-2.67,1.02));
      float tub=length(groundPt-vec2(-4.13,.13));
      float wheel=length((groundPt-vec2(4.65,0.))*vec2(1.28,.8));
      float bench=length(max(abs(groundPt-vec2(4.43,-3.66))-vec2(1.41,.57),vec2(0.)));
      float lip=length(max(abs(groundPt-vec2(0.,-3.21))-vec2(1.9,1.32),vec2(0.)));
      float woodwall=min(6.25-abs(groundPt.x),groundPt.y+4.4);
      float furniture=min(min(anvil-.39,tub-.47),min(wheel-.42,bench));
      float contact=min(min(woodwall,lip),furniture);
      ash=.66*(1.-smoothstep(-.17,.55,contact))+.28*(1.-smoothstep(0.,1.46,contact));
      ash+=.36*(1.-smoothstep(0.,.87,length((groundPt-vec2(-2.44,.29))*vec2(.86,1.26))));
    }
    vec3 bed=hearthPos-vec3(0.,1.37,-2.33);
    float flare=flame+.04*sin(6.8*shopTime+bed.z)+.026*sin(11.3*shopTime+bed.x);
    float lightPool=1./(1.+dot(bed,bed)*.55);
    vec3 strike=hearthPos-vec3(-2.67,1.12,1.02);
    float work=1./(1.+dot(strike,strike)*5.6);
    float pulse=1.-smoothstep(.0,.11,abs(mod(shopTime,1.4)-1.115));
    float arch=length(vec2(hearthPos.x,(hearthPos.y-2.06)*1.34));
    float soot=(1.-smoothstep(.99,1.64,arch+.026*sin(hearthPos.x*25.)))*smoothstep(1.38,2.31,hearthPos.y);
    ash+=.81*soot*(1.-smoothstep(-2.16,-2.,hearthPos.z));
    // Dark, irregular scale stains around the working areas. Use local
    // space so the marks stay locked to the floor when the camera moves.
    vec2 grain=groundPt*vec2(4.11,5.72);
    float wear=.55+.21*sin(grain.x+sin(grain.y*1.76))+.2*sin(grain.y+sin(grain.x*3.1));
    if(hearthPos.y<.081){
      ash+=wear*(.21*lightPool+.24*work+.089);
      ash+=.44*(1.-smoothstep(.19,.88,length((groundPt-vec2(-3.21,-2.45))*vec2(.62,1.))));
    }
    float shade=clamp(1.-ash,.087,1.);
    if(sku==11. && abs(strike.x)<.395 && abs(strike.y)<.086 && abs(strike.z)<.12){
      // Continuous heat gradient from the working face back toward the jaws.
      float heat=1.-smoothstep(.025,.27,abs(strike.x+.049));
      outgoingLight=mix(vec3(.71,.035,.003),vec3(2.81,.939,.081),heat)
        +vec3(.73,.58,.19)*(pulse+.28)*heat;
    }
    if(sku!=11.){
      outgoingLight*=shade*vec3(.747,.736,.734);
      if(sku==8.){
        float pane=smoothstep(1.12,3.81,hearthPos.y);
        float grime=.94+.043*sin(23.*hearthPos.z+3.4*hearthPos.y)+.016*sin(72.*hearthPos.z);
        outgoingLight*=mix(vec3(.54,.36,.28),vec3(1.83,1.92,2.23),pane)*grime;
      }
      outgoingLight+=shade*flare*diffuseColor.rgb*vec3(1.0,.39,.078)*
        (lightPool*(hearthPos.y<.09?3.74:1.16)+work*.75);
      if(castMetal){
        vec3 radiance=vec3(.083,.026,.004)*flare*(work*(.62+pulse)+lightPool*.37)*shade;
        outgoingLight=outgoingLight*vec3(.71,.85,.99)+radiance;
        if(hearthPos.y>2.68 && hearthPos.z< -1.56 && abs(hearthPos.x)<1.83)
          outgoingLight+=vec3(.162,.042,.009)*flare*(1.-smoothstep(2.68,3.33,hearthPos.y));
      }
      // Char and reflected firelight on the recessed firebrick.
      if(hearthPos.z< -2.38 && abs(hearthPos.x)<1.072 && hearthPos.y>1.06 && hearthPos.y<2.86){
        float glow=1.-smoothstep(1.19,2.94,hearthPos.y);
        outgoingLight=diffuseColor.rgb*vec3(.48,.31,.21)*(.47+glow)+
          vec3(.219,.036,.006)*glow*glow*flare;
      }
      vec3 tool=hearthPos-vec3(-2.67,1.02,1.02);
      if(castMetal&&abs(tool.x)<.754&&abs(tool.z)<.278&&tool.y>-.367&&tool.y<.045){
        float polished=smoothstep(-.016,.04,tool.y);
        float glint=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
        float patina=sin(39.*tool.x+3.62*sin(tool.y*29.))*cos(73.*tool.y+26.*tool.z);
        float surface=.75+.23*patina+.12*sin(218.*tool.z+354.*tool.y+21.*tool.x)*sin(127.*tool.x);
        vec3 metal=mix(vec3(.021,.039,.061),vec3(.195,.227,.255),polished);
        outgoingLight=(.56+.44*abs(normal.y))*metal*surface+outgoingLight*.12
          +glint*.079+vec3(.16,.052,.006)*(.29+pulse)*work*exp(-13.*abs(tool.y));
      }
      // A single block of sandstone. Keep the wall mortar off the grinding wheel.
      vec3 wheelPos=hearthPos-vec3(4.67,1.07,.02);
      float radius=length(wheelPos.yz);
      if(abs(wheelPos.x)<.201&&radius<.55&&radius>.191){
        float grit=sin(117.*wheelPos.y+13.*sin(wheelPos.z*23.))*sin(138.*wheelPos.z+6.*wheelPos.y);
        float score=.025*sin(radius*193.)+.013*cos(radius*83.);
        outgoingLight=vec3(.27,.229,.177)*(.74+.17*normal.y+grit*.108+score+.17*smoothstep(.5,.55,radius));
      }
      vec2 water=groundPt-vec2(-4.13,.13);
      if(abs(hearthPos.y-.812)<.001 && dot(water,water)<.264){
        float ripple=sin(water.y*46.+shopTime*1.73+sin(9.*water.x));
        float reflection=1.-smoothstep(.0,.22,abs(water.x*.86+water.y*.53-.16+.04*ripple));
        outgoingLight=vec3(.009,.029,.032)*(1.+.153*ripple)+vec3(.46,.153,.044)*reflection*(.7+.28*ripple)*flare;
      }
    }
  }
`;
function surface(low,far,smithy=false){
  const tag=(far?'distant':low?'compact':'full')+(smithy?'_smithy':'');
  if(shared.has(tag))return shared.get(tag);
  const opts={side:T.DoubleSide,vertexColors:true};
  const m=finishMaterial(new T.MeshStandardMaterial({...opts,roughness:.79}),low||far);
  const finish=m.onBeforeCompile;
  m.name='harbor_guild_'+tag;
  // The compact and distant masonry use the same Low finish shader.
  // Keep separate LOD materials/names, but one program for identical source.
  m.customProgramCacheKey=()=>(low||far?'harbor_guild_compact':'harbor_guild_full')+(smithy?'_smithy':'');
  m.onBeforeCompile=(s,r)=>{
    finish(s,r);
    s.uniforms.shopTime=clock;
    s.vertexShader='uniform float shopTime; attribute float aGust; attribute float lhKind; attribute vec4 aLamp; varying vec3 vShop; varying vec3 vEntry;\n'+s.vertexShader
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vShop=vec3(lhKind,aLamp.x,position.y);
        vec3 jamb=aLamp.yzw*255.;
        vEntry=vec3(position.x-(jamb.x-128.)/16.,position.z-jamb.y/16.,jamb.z/32.);
        if(aGust>0.){
          float phase=4.23*shopTime-6.4*aGust+position.x*.12;
          transformed.z+=aGust*(.13*sin(phase)+.039*sin(1.8*phase+position.y*.4));
          transformed.y+=.047*aGust*sin(phase*.8);
        }else if(aGust<0.){
          transformed.x+=aGust*.061*sin(9.*shopTime+position.z*21.);
          transformed.y+=aGust*.105*sin(13.*shopTime+position.z*13.);
        }
      `);
    s.fragmentShader='uniform float shopTime; varying vec3 vShop; varying vec3 vEntry;\n'+s.fragmentShader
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
        float phase=vEntry.x*.64+vEntry.y*.22;
        float flame=1.+.027*sin(shopTime*4.21+phase)+.012*sin(shopTime*7.67+phase*1.72);
        ${STREET_BOUNCE}
        vec3 room=vec3(.19,.141,.107)+vec3(1.75,.89,.34)*vShop.y*flame;
        float outside=step(.1,vEntry.z)*max(smoothstep(-.64,-.08,vEntry.y),smoothstep(4.55,5.2,vShop.z));
        // The falloff is evaluated on the wall, not across the triangle.
        vec3 delta=vec3(abs(vEntry.x)-vEntry.z,vEntry.y-.494,vShop.z-2.861);
        // Shade the beam underneath the cap and warm the lower wall.
        float down=1.-smoothstep(-.26,.61,delta.z);
        float pool=(.55+.62*down)/(1.+1.38*dot(delta,delta));
        vec3 frontage=streetFill+vec3(.83,.396,.135)*pool*flame*mix(.39,1.,streetNight);
        totalEmissiveRadiance+=diffuseColor.rgb*mix(room,frontage,outside);
        if(sku==11.){
          float face=.78+.22*abs(dot(normal,normalize(vViewPosition)));
          totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.86,.68)*mix(2.37,1.61,outside)*face*flame;
        }
        if(sku==8.)totalEmissiveRadiance+=diffuseColor.rgb*mix(.72,.54,outside);
        if(castMetal||enamel){
          float fres=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
          totalEmissiveRadiance+=vec3(.83,.9,1.)*clamp(fres,0.,1.)*(enamel?.21:.09);
        }
      `);
  };
  if(smithy){
    const prepare=m.onBeforeCompile;
    m.onBeforeCompile=(s,r)=>{
      prepare(s,r);
      s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',smithyLight+'\n#include <opaque_fragment>');
    };
  }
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
  mesh.name='painted_guild_signs';return mesh;
}
function lamps(lights,compact){
  if(!lights.length)return;
  const points=new T.BufferGeometry(),s=[],p=[];
  for(const [x,y,z,r] of lights){s.push(r);p.push(x,y,z);}
  points.setAttribute('position',new T.Float32BufferAttribute(p,3));
  points.setAttribute('power',new T.Float32BufferAttribute(s,1));
  const m=new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    uniforms:{clock},vertexShader:!compact?`attribute float power;uniform float clock;varying float oil;
    void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      float depth=max(.01,-p.z);
      float phase=dot(position,vec3(.64,.77,.22));
      oil=(.96+.027*sin(4.21*clock+phase)+.012*sin(7.67*clock+phase*1.72))*
          smoothstep(.03,.7,depth)*(1.-smoothstep(51.,104.,depth));
      p.xyz*=1.-min(.3,.223/depth);
      gl_Position=projectionMatrix*p;
      gl_PointSize=clamp(power*740./max(1.,depth),2.,125.);
    }`:`attribute float power;uniform float clock;
    void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      p.xyz-=normalize(p.xyz)*.23;
      gl_Position=projectionMatrix*p;
      gl_PointSize=clamp((1.+sin(clock*4.+position.x)*.06)*power*740./max(1.,-p.z),2.,125.);
    }`,
    fragmentShader:!compact?`varying float oil;void main(){
      vec2 c=gl_PointCoord*2.-1.;float d=dot(c,c);
      float glow=(.265*exp(-5.8*d)+.33*exp(-29.*d))*(1.-smoothstep(.66,1.,d));
      gl_FragColor=vec4(1.,.479,.138,oil*glow);
    }`:`void main(){
      vec2 c=gl_PointCoord*2.-1.;float d=dot(c,c);
      gl_FragColor=vec4(1.,.51,.17,.38*exp(-5.*d)+.39*exp(-34.*d));
    }`});
  const mesh=new T.Points(points,m);mesh.name='oil_lamps';return mesh;
}
function seals(list,low){
  if(!list.length||typeof document==='undefined')return;
  const N=low?96:192,cols=Math.ceil(Math.sqrt(list.length)), rows=Math.ceil(list.length/cols);
  const canvas=document.createElement('canvas');canvas.width=cols*N;canvas.height=rows*N;
  const c=canvas.getContext('2d'),vs=[],uv=[],idx=[];
  if(!c)return;
  list.forEach(([x,y,z,d,fg,bg,yaw=0],i)=>{
    const X=i%cols,Y=Math.floor(i/cols);
    c.save();c.translate((X+.5)*N,(Y+.5)*N);c.scale(N,N);
    c.fillStyle=css(bg);c.strokeStyle=css(fg);
    for(const r of [.482,.418]){
      c.lineWidth=r>.45?.028:.009;c.beginPath();c.arc(0,0,r,0,2*Math.PI);
      c.fill();c.stroke();
    }
    c.fillStyle=css(fg);
    for(let j=0;j<28;j++){c.rotate(Math.PI/14);c.fillRect(-.009,.437,.018,.016);}
    c.restore();
    for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      vs.push(x+a*d*.5*Math.cos(yaw),y+b*d*.5,z-a*d*.5*Math.sin(yaw));
      uv.push((X+.5+.499*a)/cols,1-(Y+.5-.499*b)/rows);
    }
    const v=4*i;idx.push(v,v+1,v+2,v,v+2,v+3);
  });
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=low?1:4;
  onGuildMark(img=>{
    list.forEach((item,i)=>drawGuildMark(c,img,(i%cols+.169)*N,(Math.floor(i/cols)+.169)*N,N*.662,N*.662,css(item[4])));
    tex.needsUpdate=true;
  });
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vs,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);
  const obj=new T.Mesh(g,new T.MeshBasicMaterial({map:tex,alphaTest:.44,toneMapped:false,side:T.DoubleSide}));
  obj.name='guild_seals';return obj;
}
// Continuous street grade at the threshold. Ease the rake out across the
// spandrels, keeping upper sills plumb. Transform normals by inverse transpose.
function fitGrade(g,m){
  if(!m)return;
  const {position:p,normal:n}=g.attributes;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),u=Math.max(0,Math.min(1,(y-3.26)/1.46));
    const k=m*(1-u*u*(3-2*u));p.setY(i,y+k*x);
    if(!n)continue;
    const b=n.getY(i)/(1-m*x*6*u*(1-u)/1.46),a=n.getX(i)-k*b,c=n.getZ(i),l=Math.hypot(a,b,c)||1;
    n.setXYZ(i,a/l,b/l,c/l);
  }
  g.computeBoundingSphere();
}
export function newRangeTarget(low=false){
  const P=masonryBatch({low,far:false});powderTarget(P,{low});
  const g=P.finish();project(g,[]);
  const obj=new T.Mesh(g,surface(low,false));obj.name='practice_drop_target';
  obj.receiveShadow=true;obj.castShadow=!low;return obj;
}
function describe(site,low,far,P){
  const signs=[],lights=[],marks=[];
  P.sign=(...args)=>signs.push(args);
  P.crest=(...args)=>marks.push(args);
  P.lamp=(x,y,z,intensity=1)=>lights.push([x,y,z,intensity]);
  if(site.style!=null)guildArchitecture(P,site,{low,far});
  site.dress(P,site,{low,far});
  return {signs,lights,marks};
}
function finishGuild(site,low,far,P,{signs,lights,marks,projectLights=lights}){
  const group=new T.Group();
  const g=P.finish();project(g,projectLights,site);
  fitGrade(g,site.grade);
  const mesh=new T.Mesh(g,surface(low,far,!far&&site.id==='cape_ember'));
  group.name=site.id+(far?'_distant':'_detail');mesh.name=site.id+'_masonry';
  mesh.castShadow=!low&&!far;mesh.receiveShadow=!far;
  group.userData.noMerge=true;group.add(mesh);
  {
    for(const o of [lettering(signs,low||far),lamps(lights,far||(low&&!site.id.startsWith('gilly_'))),seals(marks,low||far)]){
      if(o){fitGrade(o.geometry,site.grade);group.add(o);}
    }
    group.userData.signs=signs.map(s=>s[0]);group.userData.crests=marks.length;
  }
  return group;
}

export function buildGuildHall(site,low=false,far=false){
  const P=masonryBatch({low,far});
  return finishGuild(site,low,far,P,describe(site,low,far,P));
}
// Record scalar authoring operations once, then replay them into a deterministic
// batch with a small per-update CPU allowance. Mesh creation happens only once
// the entire mesh is ready, preserving frontage on every intermediate frame.
export function beginGuildHall(site,low=false){
  const P=masonryBatch({low,far:false}),commands=[],rec={};
  for(const name of ['box','cyl','rod','tri','quad','add'])rec[name]=(...args)=>commands.push([name,args]);
  const props=describe(site,low,false,rec);
  let cursor=0;
  return {step(budget=3.5){
    const start=performance.now();
    while(cursor<commands.length){
      const [name,args]=commands[cursor++];P[name](...args);
      if(cursor%8===0&&performance.now()-start>=budget)return null;
    }
    return finishGuild(site,low,false,P,props);
  }};
}
// A persistent, production-authored compact frontage and a separate room.
// Each command belongs to exactly one partition; no coplanar duplicates.
// Compact proxies use the actual display furniture/lighting, not substitute
// masonry or an opaque billboard. Fine fittings are admitted with the room.
function recordGuildParts(site,low){
  const front={commands:[],signs:[],lights:[],marks:[]},room={commands:[],signs:[],lights:[],marks:[]};
  const rec={};
  let phase='front';
  const zEdge=site.d/2-.37;
  const frontAt=z=>phase==='front'||(site.style!=null&&z>=zEdge);
  const pointZ=(n,a)=>{
    if(n==='box')return a[4]+Math.abs(a[7]||0)*.5;
    if(n==='rod')return Math.max(a[2][2],a[3][2])+Math.max(a[4],a[6]||0);
    if(n==='tri'||n==='quad')return Math.max(...a.slice(2,n==='tri'?5:6).map(p=>p[2]));
    return -Infinity;
  };
  for(const n of ['box','cyl','rod','tri','quad','add'])rec[n]=(...args)=>{
    (frontAt(pointZ(n,args))?front:room).commands.push([n,args]);
  };
  rec.sign=(...a)=>(frontAt(a[3])?front:room).signs.push(a);
  rec.crest=(...a)=>(frontAt(a[2])?front:room).marks.push(a);
  rec.lamp=(...a)=>(frontAt(a[2])?front:room).lights.push(a);
  rec.phase=p=>{phase=p;};
  if(site.style!=null){guildArchitecture(rec,site,{low:true,far:false});phase='interior';}
  site.dress(rec,site,{low,far:false});
  return {front,room};
}
function proxyCommand([name,a]){
  if(a[0]==='light'||a[0]==='window')return true;
  if(name==='box'){
    const v=[a[5],a[6],a[7]].sort((x,y)=>y-x);return v[0]>.46&&v[1]>.09;
  }
  if(name==='rod'){
    const p=a[2],q=a[3];
    return a[4]>.047&&Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])>.14;
  }
  if(name==='tri'||name==='quad'){
    const p=a[2],q=a[3],r=a[4],x=q.map((v,i)=>v-p[i]),y=r.map((v,i)=>v-p[i]);
    // Keep larger panels, planks and curves; fine engraving is room-only.
    return Math.hypot(x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0])>.075;
  }
  return false;
}
function beginPart(site,low,part,name,allLights){
  const P=masonryBatch({low:true,far:false});let cursor=0;
  return {step(budget=3.5){
    const start=performance.now();
    while(cursor<part.commands.length){
      const [n,a]=part.commands[cursor++];P[n](...a);
      if(cursor%8===0&&performance.now()-start>=budget)return null;
    }
    const group=finishGuild(site,low,false,P,{...part,projectLights:allLights});
    group.name=site.id+'_'+name;
    return group;
  }};
}
export function beginGuildFacade(site,low){
  // Same exact Low exterior on both tiers; High keeps its material/lighting.
  const {front,room}=recordGuildParts(site,true);
  const lights=[...front.lights,...room.lights];
  const proxy={...room,commands:room.commands.filter(proxyCommand)};
  const a=beginPart(site,low,front,'frontage',lights);
  const b=beginPart(site,low,proxy,'window_display',lights);
  let frontage;
  return {step(budget=3.5){
    if(!frontage){frontage=a.step(budget);if(!frontage)return null;if(budget!==Infinity)return null;}
    const display=b.step(budget);
    return display?{frontage,display}:null;
  },cancel(){if(frontage)disposeGuildHall(frontage);}};
}
export function beginGuildInterior(site,low){
  const {front,room}=recordGuildParts(site,low);
  return beginPart(site,low,room,'interior',[...front.lights,...room.lights]);
}
// Only dispose room-owned resources; mapped surface and GLB textures stay shared.
export function disposeGuildHall(room){
  room.removeFromParent();
  room.traverse(o=>{
    o.geometry?.dispose();
    if(o.material&&!o.material.userData.shared){o.material.map?.dispose();o.material.dispose();}
  });
}
