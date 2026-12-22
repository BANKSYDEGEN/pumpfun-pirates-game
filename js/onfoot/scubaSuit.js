import * as THREE from 'three';

// Copy the complete bind-pose index, even when boots, belts or a coat have cut
// pieces out of the displayed body. The head retains the live face/hair shader.
// The suit uses the same skin weights and the same surface as the hidden body.
export function suitGeometry(source, female) {
  const g = new THREE.BufferGeometry(), at = source.attributes;
  const pos = source.userData.basePos || at.position;
  for (const [key,attr] of Object.entries(at)) g.setAttribute(key,attr);
  g.setAttribute('position', pos);
  const index = source.userData.baseIndex || source.index;
  const face = [], fabric = [], keep = source.userData.braidKeep;
  // Stow the end of the long braid between the tank boots. Only the dive
  // copy changes. The wardrobe keeps its original positions and normals.
  if (female) {
    const fit=pos.clone(), normal=at.normal.clone(), n=new THREE.Vector3();
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i);
      if (y>.29 && y<.68 && Math.abs(x)<.087 && z<-.097) {
        const k=1-THREE.MathUtils.smoothstep(y,.296,.68);
        fit.setXYZ(i,x,y+.144*k,z-.042*k);
      } else if(y>.34 && y<.53) {
        // The sewn-in base shorts have a torn edge. Ease that ridge into
        // the smooth thermal panels without altering joint weights.
        const sign=x<0?-1:1, dx=x-sign*.084, dz=z-.008;
        const k=THREE.MathUtils.smoothstep(y,.34,.409)*(1-THREE.MathUtils.smoothstep(y,.46,.53))
          *THREE.MathUtils.smoothstep(Math.abs(x),.008,.051);
        const radius=Math.hypot(dx,dz);
        if(!k || radius<.001)continue;
        const u=.79*k*(.074/radius-1);
        fit.setXYZ(i,x+dx*u,y,z+dz*u);
        n.fromBufferAttribute(normal,i).multiplyScalar(1-.95*k);
        n.x+=.95*k*dx/radius;n.z+=.95*k*dz/radius;n.normalize();
        normal.setXYZ(i,n.x,n.y,n.z);
      }
    }
    g.setAttribute('position',fit);g.setAttribute('normal',normal);
  }
  // Secure her braid between the cylinders. Do not apply any worn cape's lift.
  if (at._v8Plait) g.setAttribute('_v8Plait',new THREE.BufferAttribute(new Float32Array(pos.count),1));
  const bare = new Uint8Array(pos.count);
  for (let i=0;i<pos.count;i++) {
    const x=Math.abs(pos.getX(i)), y=pos.getY(i), z=pos.getZ(i);
    bare[i] = female ? y>.871 || (x<.11 && z<-.097 && y>.29 && (keep?.[i] || z<-.10 || y>.61)) ||
      (y>.799 && x>.112 && x<.204 && z>.087 && at._tint?.getX(i)>.55)
      : y>.812 || (y>.694 && z>.123 && x<.172);
  }
  for(let i=0;i<index.count;i+=3){
    const a=index.getX(i), b=index.getX(i+1), c=index.getX(i+2);
    (bare[a]+bare[b]+bare[c]>=2?face:fabric).push(a,b,c);
  }
  g.setIndex(face.concat(fabric));
  g.addGroup(0,face.length,0);
  g.addGroup(face.length,fabric.length,1);
  return g;
}

// Bind-space panels stay aligned to the moving neoprene across all UV islands.
export function suitMaterial(female,low,view=false){
  const mat = new THREE.MeshStandardMaterial({name:'Deepwater • neoprene',
    roughness:.62,metalness:.08,side:THREE.DoubleSide});
  mat.customProgramCacheKey=()=> 'dive-neoprene-2-'+Number(female)+Number(low)+Number(view);
  mat.onBeforeCompile = shader=>{
    shader.vertexShader = (view?'attribute vec3 aNativeBind;\n':'')+'varying vec3 vDive;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vDive='+(view?'aNativeBind;':'position;'));
    shader.fragmentShader = 'varying vec3 vDive;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 q=vDive;
      float ax=abs(q.x), h=q.y, shoulder=${female?'.83':'.727'}, waist=${female?'.58':'.48'};
      vec3 navy=vec3(.007,.020,.035), coal=vec3(.004,.010,.017), pad=vec3(.027,.069,.102);
      vec3 aqua=vec3(.028,.485,.525), gold=vec3(.965,.48,.032);
      vec3 fabric=navy;
      if(h<waist-.034){
        // Continuous hip-to-ankle piping and a ribbed knee guard.
        float knee=${female?'.29':'.217'};
        float seam=ax-(.142+.040*(1.-smoothstep(.03,waist,h)))-.24*q.z;
        fabric=mix(navy,pad,smoothstep(-.033,-.027,seam));
        fabric=mix(fabric,aqua,1.-smoothstep(.003,.006,abs(seam+.027)));
        float k=length(vec2((h-knee)/.092,(ax-.117)/.060));
        if(q.z>-.004)fabric=mix(fabric,mix(coal,pad,.43+.18*sin(h*372.)),1.-smoothstep(.87,1.06,k));
        if(h<.12) fabric=coal;
      } else if(ax>${female?'.152':'.184'} && h>waist+.058){
        float v=ax+.31*(h-shoulder);
        fabric=mix(pad,navy,smoothstep(.242,.247,v));
        if(v<.205)fabric=vec3(.012,.19,.214);
        if(abs(v-.218)<.009 || abs(v-.237)<.003) fabric=aqua;
        float cuff=${female?'.39':'.378'};
        if(ax>cuff)fabric=coal;
        if(abs(ax-cuff)<.008) fabric=gold;
        if(abs(ax-cuff+.022)<.004) fabric=aqua;
      } else {
        float s=ax-(.041+.038*smoothstep(waist,shoulder,h));
        fabric=mix(pad,navy,smoothstep(-.012,.005,s));
        if(abs(s+.013)<.003)fabric=vec3(.015,.17,.187);
        if(q.z>.04 && ax<.008)fabric=coal;
        if(q.z>.04 && ax<.002)fabric=vec3(.18,.23,.26);
      }
      if(h>waist-.15 && h<waist-.034) {
        float flank=smoothstep(.087,.139,ax);
        fabric=mix(coal,vec3(.009,.073,.089),flank);
        if (abs(h-waist+.125-.21*ax)<.004)fabric=pad;
      }
      ${low?'':`
        vec2 thread=vec2((q.x+q.z)*710.,q.y*810.);
        vec2 fade=1.-smoothstep(vec2(1.),vec2(3.14),fwidth(thread));
        fabric*=1.+.075*dot(sin(thread),fade);
      `}
      diffuseColor.rgb=fabric;
    `);
  };
  return mat;
}

export function harness(k,female,low){
  const ink=0x101c25, trim=0x2b4251, yellow=0xf7b434, brass=0xe7ae5c, aqua=0x29c5c7, steel=0xaeccce;
  const y=female?.588:.488, front=female?.126:.142;
  const box=(x,y,z,w,h,d,c,finish,rz=0)=>k.add(new THREE.BoxGeometry(w,h,d)
    .rotateZ(rz).translate(x,y,z),c,finish);
  function line(points,r,c,finish,steps){
    const path=new THREE.CatmullRomCurve3(points.map(a=>new THREE.Vector3(...a)));
    k.add(new THREE.TubeGeometry(path,steps|| (low?10:20),r,low?5:8,false),c,finish);
  }
  function band(h,r,d,z,c){
    k.add(new THREE.CylinderGeometry(r*.97,r,h,low?14:26,1,false)
      .scale(1,1,d/r).translate(0,y+z,.016),c);
  }
  // Raised, rolled neck seal covers the moving seam between suit and skin.
  const collarY=female?.866:.811, collarZ=female?-.014:-.012;
  const collar = (r,h,off,c) => k.add(new THREE.CylinderGeometry(r*.93,r,h,low?14:28)
    .scale(1,1,female?.85:.96).translate(0,collarY+off,collarZ),c);
  collar(female?.078:.092,.062,-.003,ink);
  collar(female?.080:.094,.006,-.003,aqua);
  collar(female?.078:.091,.012,.019,trim);
  // Weight belt with a locking brass clasp and stitched upper and lower welts.
  const rad=female?.144:.157, depth=female?.116:.125;
  band(.067,rad,depth,0,ink);
  for (const s of [-1,1]) band(.007,rad+.002,depth+.002,.028*s,trim);
  box(0,y,front,.113,.064,.025,brass,'metal');
  box(0,y,front+.014,.095,.049,.01,ink);
  box(0,y,front+.020,.065,.036,.010,trim);
  box(0,y,front+.026,.025,.026,.005,yellow,'metal',Math.PI/4);
  const chest=y+.135, top=female?.873:.80;
  for(const side of [-1,1]) {
    const strap=female?
      [[.108,.568,.108],[.091,.648,.123],[.070,.74,.144],[.078,.809,.123],[.087,.868,.071],[.091,top,-.017],[.094,.811,-.097],[.096,.713,-.112],[.096,.568,-.11]]:
      [[.119,.467,.104],[.095,.552,.123],[.085,.645,.131],[.111,.736,.107],[.121,.792,.043],[.122,top,-.035],[.112,.753,-.095],[.10,.659,-.104],[.098,.467,-.11]];
    const pts=strap.map(([x,y,z])=>[side*x,y,z]);
    // Two broad padded webs, with binding around the outer seams.
    const path=new THREE.CatmullRomCurve3(pts.map(v=>new THREE.Vector3(...v)));
    const rows=low?13:22, ring=low?6:10, width=female?.032:.038;
    const vertices=[], ids=[], strip=[];
    for(let j=0;j<=rows;j++){
      const p=path.getPoint(j/rows),t=path.getTangent(j/rows);
      strip.push([p.x+side*(width-.009),p.y-.017*t.z,p.z+.017*t.y]);
      for(let i=0;i<ring;i++){
        const a=2*Math.PI*i/ring, d=.019*Math.sin(a);
        vertices.push(p.x+width*Math.cos(a),p.y-d*t.z,p.z+d*t.y);
        const m=j*ring+i,n=j*ring+(i+1)%ring;
        if(j<rows)ids.push(m,m+ring,n,n,m+ring,n+ring);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setIndex(ids);
    g.computeVertexNormals();k.add(g,trim);
    line(strip,.0035,aqua,null,rows);
    // Stepped quick releases, keepers and attachment D-rings.
    const z=female?.158:.151, x=side*(female?.075:.089);
    box(x,chest,z,.071,.068,.024,ink);
    box(x,chest+.010,z+.012,.058,.035,.012,steel,'metal');
    box(x,chest+.010,z+.020,.043,.019,.006,ink);
    box(x,chest-.018,z+.014,.029,.010,.006,yellow);
    box(x,y+.064,front-.008,.059,.024,.022,ink);
    const hook=side*(female?.1:.12);
    line([[hook,.012+y,front-.016],[hook-.015*side,y-.018,front-.004],
      [hook,y-.045,front],[hook+.016*side,y-.029,front-.005],[hook+.016*side,y+.01,front-.021]],.0045,brass,'metal',low?6:12);
    // Webbing keeper on each shoulder.
    if(!low)box(side*(female?.079:.116),top-.054,female?.125:.104,.071,.015,.023,ink);
  }
  const z=female?.161:.146;
  box(0,chest-.011,z,.154,.026,.012,ink);
  box(0,chest-.011,z+.011,.051,.032,.012,steel,'metal');
  box(0,chest-.011,z+.019,.029,.018,.006,ink);
  // Compass mounted to the left breast strap.
  const x=female?.085:.094, h=y+.064;
  const dial=(r,d,off,c,finish)=>k.add(new THREE.CylinderGeometry(r,r,d,low?12:22)
    .rotateX(Math.PI*.5).translate(x,h,front+.012+off),c,finish);
  dial(.031,.024,0,ink); dial(.027,.009,.014,brass,'metal');dial(.023,.004,.020,ink);
  for(let i=0;!low&&i<12;i++){
    const a=i*Math.PI/6;
    box(x+.019*Math.sin(a),h+.019*Math.cos(a),front+.035,.002,.005,.002,steel,'metal',-a);
  }
  box(x,h,front+.036,.004,.032,.003,aqua,'rubber',-.56);
}
