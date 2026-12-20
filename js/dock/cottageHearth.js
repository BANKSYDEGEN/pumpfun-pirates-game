// Carved limestone hearth on the inland wall. The assembly stays within
// the existing 2.9 × 1.1 m footprint, including the projecting stone sill.
export function cottageHearth({THREE,g,D,low,m,box,cyl,bar,torus,geo}) {
  const {stone,stoneD,woodD,woodL,timber,brass,gold,iron,shadow,cream,glow}=m;
  const {PI,sin,cos}=Math, wall=-D/2, spring=1.105, dial=3.354;
  const steps=low?20:44;
  const block=(mat,x,y,z,w,h,d)=>box(mat,x,y,wall+z,w,h,d);
  const shaft=(mat,x,y,z,a,b,h,n=low?6:10)=>cyl(mat,x,y,wall+z,a,b,h,n);
  const ring=(mat,x,y,z,r,s,n=steps)=>torus(mat,x,y,wall+z,r,s,0,0,0,n);
  const disc=(mat,x,y,z,r,h,n=steps)=>cyl(mat,x,y,wall+z,r,r,h,n,0,PI/2);
  const rod=(mat,x,y,X,Y,z,r,n=low?4:6)=>bar(mat,[x,y,wall+z],[X,Y,wall+z],r,n);

  // Cut the masonry as actual tapered blocks. A narrow bevel catches light
  // on each arris without duplicating a visible dark grout line.
  function relief(mat,outline,back,front,bevel=0) {
    const shape=new THREE.Shape(outline.map(([x,y])=>new THREE.Vector2(x,y)));
    const cut=low ? 0 : bevel;
    const mesh=new THREE.ExtrudeGeometry(shape,{
      depth:front-back-2*cut,steps:1,bevelEnabled:!!cut,
      bevelThickness:cut,bevelSize:cut,bevelSegments:1,
    });
    return geo(mat,mesh,0,0,wall+back+cut);
  }
  function arcPath(ri,ro,a,b,n=1) {
    const path=[];
    for(let j=0;j<=n;j++) {
      const t=a+(b-a)*j/n;
      path.push([ro*cos(t),spring+ro*sin(t)]);
    }
    for(let j=n;j>=0;j--) {
      const t=a+(b-a)*j/n;
      path.push([ri*cos(t),spring+ri*sin(t)]);
    }
    return path;
  }

  // A shadow gap follows the three courses of the plinth.
  block(stoneD,0,.193,.688,2.86,.106,1.071);
  block(shadow,0,.253,.675,2.78,.019,1.035);
  block(stone,0,.296,.700,2.90,.067,1.10);
  block(shadow,0,1.32,.293,2.71,2.00,.244);
  // Soot-stained firebrick lining, staggered mortar joints.
  for(let j=0;j<(low?4:8);j++){
    const h=low? .395:.1975;
    for(let k=0;k<(low?3:5);k++){
      const span=low? .71:.433;
      const x=(k-(low?1:2)+(j%2? .25:-.25))*span;
      block((j*3+k)%5 ? timber : shadow,x,.33+h*(j+.5),.433,span-.011,h-.008,.057);
    }
  }
  for (const s of [-1,1]) {
    block(stoneD,s*1.10,.722,.69,.519,.781,.548);
    for(let j=0;j<4;j++){
      const y=.426+j*.195;
      block(j===2 ? stoneD : stone,s*1.106,y,.723,.516,.182,.559);
    }
    block(shadow,s*.844,.721,.718,.023,.781,.523);
    block(stoneD,s*1.196,1.712,.681,.35,1.227,.572);
    const haunch=[[s*1.359,spring],[s*1.359,2.316],[0,2.316]];
    for(let i=0;i<=12;i++) {
      const t=PI*.5*(1-i/12);
      haunch.push([s*1.098*cos(t),spring+1.098*sin(t)]);
    }
    relief(stone,haunch,.465,.970);
    // Turned side pilasters with a stepped base and banded capital.
    block(stoneD,s*1.211,.42,.984,.366,.183,.302);
    block(stone,s*1.211,.529,.989,.344,.044,.308);
    shaft(stone,s*1.211,1.250,.987,.114,.125,1.404);
    for (const y of [.59,1.885]) {
      shaft(brass,s*1.211,y,.987,.139,.139,.03);
      shaft(stoneD,s*1.211,y+.045,.987,.14,.137,.057);
    }
    shaft(stone,s*1.211,1.998,.987,.17,.102,.112);
    block(stoneD,s*1.211,2.082,.985,.352,.06,.347);
    block(stone,s*1.211,2.172,.963,.368,.13,.367);
    if(!low) for(let i=-1;i<=1;i++){
      const a=i*.616;
      shaft(stoneD,s*1.211+.109*sin(a),1.25,.11*cos(a)+.99,.012,.016,1.19,5);
    }
  }
  // A continuous dark intrados behind the individual voussoirs.
  relief(shadow,arcPath(.827,1.117,0,PI,36),.447,.985);
  const voussoirs=13;
  for(let i=0;i<voussoirs;i++){
    const key=i===6;
    const a=i*PI/voussoirs+.011, b=(i+1)*PI/voussoirs-.011;
    relief(key || i%4===1 ? stoneD : stone,
      arcPath(key? .797:.839,key?1.179:1.087,a,b,low?1:3),
      .947,key?1.128:1.083+.006*(i%3),.007);
  }
  relief(brass,[[-.048,2.028],[0,1.958],[.048,2.028],[0,2.158]],1.120,1.145,.004);

  // Dark walnut and gilded cornice, then a recessed, paneled overmantel.
  for(const [y,w,d,h,mat] of [
    [2.313,2.78,.918,.058,stoneD],[2.359,2.82,.962,.035,brass],
    [2.432,2.858,.986,.115,woodD],[2.499,2.886,1.009,.021,gold],
    [2.547,2.898,1.042,.076,woodL],
  ]) block(mat,0,y,.178+d/2,w,h,d);
  if(!low)for(let i=-11;i<=11;i++)block(timber,i*.118,2.422,1.17,.063,.078,.058);
  const enamel=new THREE.MeshStandardMaterial({
    color:0x0c4750,roughness:.41,metalness:.16,side:THREE.DoubleSide,fog:false,
  });
  enamel.userData.key='hs-astrolabe';
  block(timber,0,3.385,.418,2.547,1.606,.514);
  block(enamel,0,3.357,.690,2.255,1.48,.047);
  for(const y of [2.651,4.066]) {
    block(woodL,0,y,.718,2.524,.092,.116);
    block(brass,0,y,.778,2.454,.015,.016);
  }
  for(const s of [-1,1]){
    block(woodD,s*1.164,dial,.695,.187,1.497,.185);
    block(woodL,s*1.164,dial,.795,.128,1.265,.053);
    block(gold,s*1.164,dial,.826,.025,1.277,.016);
    for (const y of [2.797,3.912]) block(brass,s*1.164,y,.807,.157,.042,.061);
    for(const dir of [-1,1]) {
      // Corner marquetry fillets follow the outline of the central dial.
      const y=dial+dir*.587;
      rod(brass,.492*s,y,.978*s,y,.733,.014);
      rod(brass,.978*s,y,.978*s,dial+dir*.185,.733,.014);
      rod(brass,.951*s,dial+dir*.563,.706*s,dial+dir*.295,.738,.014);
      disc(gold,.706*s,dial+dir*.295,.745,.031,.023,8);
    }
  }
  block(woodL,0,4.150,.487,2.641,.084,.641);

  // Eight-point mariner's rose on a shadowed enamel face, with a second
  // concentric register, divided limb and two independent needle facets.
  disc(woodD,0,dial,.749,.701,.082);
  disc(brass,0,dial,.795,.656,.049);
  disc(enamel,0,dial,.825,.619,.029);
  ring(gold,0,dial,.839,.637,.022);
  ring(brass,0,dial,.841,.518,.012);
  if(!low)ring(gold,0,dial,.844,.473,.006);
  for (let i=0;i<(low?24:48);i++) {
    const a=i*PI/(low?12:24), major=i%(low?3:6)===0;
    const ca=cos(a),sa=sin(a);
    box(major ? gold : brass,.577*sa,dial+.577*ca,wall+.847,
       major? .027:.012,major? .073:.038,.015,0,0,-a);
  }
  for (let i=0;i<8;i++){
    const a=i*PI/4,s=sin(a),c=cos(a), h=i%2 ? .338 : .501;
    for(const dir of [-1,1]){
      // Adjacent facets terminate at the same half angle, never overlap.
      const join=a+dir*PI/8;
      const points=[[0,dial],[s*h,dial+c*h],[.16*sin(join),dial+.16*cos(join)]];
      relief(dir===1 ? brass : cream,points,.852,.876);
    }
  }
  disc(gold,0,dial,.887,.092,.05,low?10:20);
  disc(enamel,0,dial,.914,.054,.017,low?8:16);
  disc(gold,0,dial,.929,.022,.019,8);
  for(const s of [-1,1]){
    // Octagonal ship lanterns on square feet. The warm glass sits behind
    // the guard wires so the silhouette remains clear from oblique views.
    const x=s*1.057,z=1.01;
    block(woodD,x,2.604,z,.288,.042,.282);
    shaft(brass,x,2.651,z,.157,.139,.059,8);
    shaft(glow,x,2.855,z,.115,.096,.363,8);
    shaft(brass,x,3.032,z,.156,.156,.040,8);
    shaft(iron,x,3.106,z,.055,.164,.116,8);
    shaft(gold,x,3.179,z,.037,.047,.044,8);
    ring(brass,x,3.247,z,.056,.011,low?8:12);
    for (let i=0;i<(low?4:8);i++) {
      const a=i*PI/(low?2:4);
      shaft(brass,x+.117*sin(a),2.85,z+.117*cos(a),.012,.01,.36,5);
    }
    if(!low) shaft(brass,x,2.857,z,.119,.119,.022,8);
  }

  // Firedogs, log cradle and a bed of coals. The glowing chips share a
  // local pivot so a flicker never scales their distance from the room.
  for(const s of [-1,1]) {
    const x=.593*s;
    block(iron,x,.372,.815,.067,.088,.582);
    shaft(iron,x,.604,1.073,.035,.04,.533);
    shaft(brass,x,.389,1.073,.053,.071,.117);
    shaft(brass,x,.824,1.073,.052,.042,.056);
    shaft(gold,x,.901,1.073,.021,.062,.098);
  }
  for(const y of [.483,.631])block(iron,0,y,1.044,1.213,.034,.037);
  for(let i=-3;i<=3;i++) {
    const x=.14*i;
    block(iron,x,.432,.8,.032,.036,.483);
    shaft(iron,x,.565,1.034,.016,.019,.231,5);
  }
  const coal=new THREE.IcosahedronGeometry(.097,0);
  const chips=[];
  for(let j=0;j<(low?8:19);j++) {
    const x=.46*sin(j*2.4), y=.043*cos(j*3.3), z=.109*sin(j*6.6);
    const P=coal.attributes.position;
    for(let i=0;i<P.count;i++)chips.push(x+P.getX(i),y+P.getY(i)*.67,z+P.getZ(i));
  }
  coal.dispose();
  const bed=new THREE.BufferGeometry();
  bed.setAttribute('position',new THREE.Float32BufferAttribute(chips,3));
  bed.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(chips.length/3*2),2));
  bed.computeVertexNormals();
  geo(m.ember,bed,0,.53,wall+.805);
  for(const side of [-1,1]) {
    const start=[-.485*side,.57,wall+.91], end=[.423*side,.715,wall+.692+.071*side];
    bar(timber,start,end,.096,8);
    if(!low) {
      for(let j=-1;j<=1;j++)bar(shadow,
        [start[0],start[1]+.04*j,start[2]+.08],
        [end[0],end[1]+.04*j,end[2]+.08],.017,4);
    }
  }

  // Each tongue narrows and twists around its own root. Three colour bands
  // let the flame cool at its tips and stay bright where it meets the log.
  const fire=new THREE.MeshBasicMaterial({
    vertexColors:true,toneMapped:false,side:THREE.DoubleSide,fog:false,
  });
  fire.userData.key='hs-flame';
  const tongues=[
    [-.28,.68,.71,.142], [.048,.675,1.02,.173], [.325,.728,.624,.122],
    [-.12,.855,.55,.133],[.168,.888,.469,.093],
    [-.407,.834,.425,.088],[.386,.867,.35,.085],
  ];
  for(let k=0;k<(low?4:tongues.length);k++) {
    const [x,z,h,r]=tongues[k], rows=low?6:11, n=low?5:8;
    const pos=[], colors=[], uv=[], index=[], phase=k*3.813;
    const c=new THREE.Color(), yellow=new THREE.Color(k<3 ? 0xffc433 : 0xfff39b);
    const mid=new THREE.Color(k<3 ? 0xff7413 : 0xffc627), red=new THREE.Color(k<3 ? 0xff3416 : 0xff7114);
    for (let j=0;j<=rows;j++) {
      const f=j/rows;
      const rad=r*(.05+.95*sin(PI*(.13+.87*f))**.63)*(1-.67*f);
      const dx=r*(.49*sin(f*7.8+phase)*f+.29*sin(f*5.8+1.97*phase));
      const dz=.035*cos(phase+f*9);
      if(f<.5)c.copy(yellow).lerp(mid,f*2);
      else c.copy(mid).lerp(red,2*f-1);
      for(let i=0;i<n;i++){
        const a=2*PI*i/n+f*1.6;
        pos.push(dx+rad*cos(a),f*h,dz+.74*rad*sin(a));
        colors.push(c.r,c.g,c.b);
        uv.push(i/n,f);
        if(j) {
          const v=(j-1)*n+i, w=(j-1)*n+(i+1)%n;
          index.push(v,v+n,w,w,v+n,w+n);
        }
      }
    }
    const tongue=new THREE.BufferGeometry();
    tongue.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    tongue.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    tongue.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    tongue.setIndex(index);
    tongue.computeVertexNormals();
    geo(fire,tongue,x,.57,wall+z).name='hs_flame_'+String.fromCharCode(97+k);
  }
  if(!low) {
    const points=[];
    for(let j=0;j<19;j++)points.push(.405*sin(j*13),.69+(j*.237)%1.094,wall+.75+.11*cos(j*5));
    const embers=new THREE.BufferGeometry();
    embers.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    const spark=new THREE.PointsMaterial({color:0xffae42,size:.022,transparent:true,opacity:.84,depthWrite:false,fog:false});
    spark.userData.key='hs-spark';
    const sparks=new THREE.Points(embers,spark);
    sparks.name='hs_sparks';
    g.add(sparks);
  }
}
