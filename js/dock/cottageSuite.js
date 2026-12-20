// Cottage bunk and dressing cabinet. Anchors match cabinRestSpots. Keep the
// open, north-facing side of the bed clear of the sleeper's camera.
export function cottageSuite({THREE,W,D,low,m,box,cyl,orb,bar,torus,geo,linen,aoPad,wardrobeName='hs_wardrobe'}) {
  const {woodL,woodD,timber,gold,brass,iron,curtain,cream,glow}=m;
  const {sin,cos,PI}=Math;
  const bx=-W/2+1.85, bz=D/2-1.55;
  const plinth=(mat,x,y,z,w,h,d)=>box(mat,bx+x,y,bz+z,w,h,d);
  const radial=low?6:10;
  // Swept cloth, carved profiles and their bindings share the same curves.
  // Every face carries UVs so it can join the room's static material batches.
  function cloth(mat,nx,ny,at,flip=false) {
    const p=[],uv=[],ix=[];
    for(let j=0;j<=ny;j++) for(let i=0;i<=nx;i++){
      const u=i/nx,v=j/ny;
      p.push(...at(u,v));uv.push(u,v);
      if(i && j) {
        const a=j*(nx+1)+i,b=a-1,c=b-nx-1,d=c+1;
        if(flip)ix.push(c,b,a,c,a,d);else ix.push(c,d,a,c,a,b);
      }
    }
    const q=new THREE.BufferGeometry();
    q.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    q.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    q.setIndex(ix);q.computeVertexNormals();
    return geo(mat,q);
  }
  function turned(mat,x,z,rows) {
    const profile=rows.map(([y,r])=>new THREE.Vector2(r,y));
    geo(mat,new THREE.LatheGeometry(profile,radial),x,0,z);
  }

  aoPad(2.8,1.6,bx,bz,.45);
  plinth(timber,-.06,.36,.04,2.48,.31,1.32);
  plinth(woodD,-.06,.53,.04,2.51,.16,1.32);
  plinth(woodL,-.06,.616,.04,2.52,.048,1.33);
  plinth(brass,-.06,.588,.04,2.49,.016,1.345);
  // Two drawers below the mattress, with ring handles and recessed centres.
  for(const x of [-.62,.45]){
    plinth(woodL,x,.393,-.62,1.026,.298,.034);
    plinth(woodD,x,.398,-.638,.925,.208,.023);
    plinth(brass,x,.43,-.659,.095,.077,.03);
    torus(brass,bx+x,.384,bz-.673,.055,.011,0,0,0,low?8:14);
  }
  plinth(woodL,1.082,.399,.036,.075,.317,1.16);
  plinth(woodD,1.124,.398,.036,.022,.235,1.05);
  // Upholstered shell at the pillow end. The crown ripples outward from
  // a low fan pivot. Its rim and buttoned ribs follow the velvet relief.
  const shell=(u,v,d=0)=>{
    const q=u*2-1;
    const y=.68+v*(1.008+.21*cos(q*PI*.7)+.017*cos(q*7*PI));
    const z=bz+.029+q*(.43+.167*v);
    const x=bx-1.25+d+.058*sin(v*PI)*cos(q*PI*.47)+.015*sin(v*PI)*cos(q*7*PI);
    return [x,y,z];
  };
  cloth(curtain,low?14:42,low?5:12,(u,v)=>shell(u,v),true);
  for(const [mat,lo,hi] of [[gold,.953,.976],[woodL,.976,1.02]]) {
    cloth(mat,low?14:42,1,(u,v)=>shell(u,lo+(hi-lo)*v,.008),true);
  }
  for(let j=1;j<7;j++){
    cloth(cream,1,low?4:10,(u,v)=>shell((j+.04*(u-.5))/7,.31+.64*v,.005),true);
  }
  // Six original linen patterns preserve pose contacts and the Ultra-only
  // sculpted cloth. The open frame leaves the blanket visible from the door.
  geo(m.sheet,linen(2.35,.18,1.25,'sheet'),bx,.74,bz);
  geo(m.blanket,linen(1.35,.16,1.2,'quilt'),bx+.4,.9,bz);
  geo(m.blanketTrim,linen(1.3,.05,.12,'trim'),bx+.4,.99,bz-.55);
  geo(m.blanket,linen(.9,.08,.35,'fold'),bx+.55,.98,bz+.25,.2);
  geo(m.pillow,linen(.55,.24,.45,'pillow'),bx-.85,.98,bz);
  geo(m.pillow,linen(.45,.2,.38,'pillow'),bx-.55,.95,bz+.15);

  const head=-1.342, foot=1.07, front=-.624, back=.696;
  const railH=2.59;
  for(const px of [head,foot]) for(const pz of [front,back]){
    const x=bx+px,z=bz+pz;
    turned(woodL,x,z,[[.14,.076],[.235,.076],[.296,.053],[.555,.055],
      [.626,.08],[.692,.052],[1.36,.041],[2.39,.052],[2.49,.078],[2.65,.078]]);
    for(const h of [.64,2.49,2.645]) cyl(brass,x,h,z,.081,.081,.034,radial);
    turned(gold,x,z,[[2.65,.037],[2.695,.067],[2.74,.053],[2.795,.002]]);
  }
  for(const z of [front,back]){
    plinth(woodD,-.136,railH,z,2.42,.125,.094);
    plinth(brass,-.136,railH+.038,z,2.42,.019,.104);
  }
  for(const x of [head,foot]){
    plinth(woodD,x,railH,.035,.098,.126,1.35);
    plinth(brass,x,railH+.04,.035,.104,.02,1.35);
  }
  // Tiebacks gather the hanging fabric into a soft hourglass below
  // triangular pleats. On the open side keep the drape close to its post.
  for(const left of [true,false]) for(const near of [true,false]){
    const x=bx+(left?head:foot),z=bz+(near?front:back);
    const dx=left?1:-1,dz=near?-1:1;
    function drape(u,v,out=0){
      const bell=Math.max(0,.39-v)/.39;
      const shoulder=Math.max(0,v-.39)/.61;
      const width=.078+.102*bell+shoulder*shoulder*(near ? (left ? .175 : .318) : .432);
      const fold=.016+.013*(bell+shoulder);
      const edge=.015*cos(6*PI*u)+.03*u;
      return [x+dx*(u*width-.018+.026*sin(v*PI)),.72+1.83*v+edge*(1-v),
        z+dz*(.035+fold*cos(6*PI*u+v*.64)+out)];
    }
    const n=low?8:16, rows=low?5:10;
    cloth(curtain,n,rows,(u,v)=>drape(u,v),near===left);
    cloth(cream,1,rows,(u,v)=>drape(.925+.075*u,v,.006),near===left);
    cloth(gold,n,2,(u,v)=>drape(u,.349+.035*v+.016*u,.024),near===left);
    const knot=drape(.5,.37,.024);
    const tip=[knot[0]+dx*.094,knot[1]-.129,knot[2]];
    bar(brass,knot,tip,.009,5);
    cyl(gold,...tip,.013,.037,.11,6);
  }
  // Deeper ivory coming through at the ends of each scallop. The middle
  // is deliberately high so the bed camera can look across the coverlet.
  function swag(x,z,ax,az,len,arches){
    const n=arches*(low?10:22);
    const point=(u,v,d=0)=>{
      const t=u*arches;
      const fall=.141+.201*sin(t*PI)**2;
      const relief=.019*cos(t*PI*8+v*.6)+.035*sin(v*PI)+d;
      return [x+ax*u*len+az*relief,2.555-v*fall,z+az*u*len-ax*relief];
    };
    cloth(curtain,n,low?3:7,(u,v)=>point(u,v));
    cloth(cream,n,1,(u,v)=>point(u,.88+.12*v,.008));
    cloth(gold,n,1,(u,v)=>point(u,.84+.052*v,.01));
  }
  swag(bx+head,bz+front-.033,1,0,foot-head,2);
  swag(bx+foot+.022,bz+front,0,1,back-front,1);
  swag(bx+foot,bz+back+.022,-1,0,foot-head,2);
  cloth(cream,low?8:20,low?5:9,(u,v)=>[bx+head+u*(foot-head),
    2.58-.118*sin(u*PI)*sin(v*PI)+.014*cos(v*8*PI),bz+front+v*(back-front)]);
  // Built-in nightstand on the far rail instead of a free obstacle where
  // the player turns toward the doorway. A closed logbook sits below a lamp.
  plinth(woodD,.795,.818,.673,.53,.413,.082);
  plinth(woodL,.789,1.058,.53,.55,.078,.416);
  plinth(gold,.789,1.041,.318,.53,.014,.019);
  for(const y of [1.109,1.177]) box(m.bookR,bx+.678,y,bz+.5,.296,.013,.21,-.14);
  box(cream,bx+.678,1.143,bz+.5,.275,.054,.199,-.14);
  const lx=bx+.934,lz=bz+.508;
  turned(brass,lx,lz,[[1.097,.098],[1.135,.102],[1.18,.064],[1.205,.097]]);
  cyl(glow,lx,1.33,lz,.068,.076,.25,8);
  for(const side of [-1,1]) for(const f of [-1,1]){
    bar(iron,[lx+side*.061,1.19,lz+f*.061],[lx+side*.056,1.465,lz+f*.056],.009,5);
  }
  turned(brass,lx,lz,[[1.45,.096],[1.486,.099],[1.54,.046],[1.555,.045]]);
  torus(brass,lx,1.596,lz,.046,.009,0,PI*.35,0,low?8:14);

  // Armoire faces west. Turned stiles, glass, indented lower panels and a
  // shell pediment repeat the silhouettes of the bed and the window crowns.
  const wx=W/2-.6,wz=D/2-1.35;
  const cabinet=(mat,inset,y,z,w,h,d)=>box(mat,wx-inset,y,wz+z,d,h,w);
  aoPad(.92,1.57,wx-.06,wz,.4);
  cabinet(woodD,0,1.381,0,1.2,2.22,.6).name=wardrobeName;
  cabinet(timber,0,.225,0,1.244,.17,.62);
  for(const [y,width,depth,h,material] of [
    [.344,1.27,.682,.081,woodL],[.392,1.26,.676,.014,brass],
    [2.418,1.24,.644,.054,gold],[2.5,1.275,.66,.105,woodL],
    [2.57,1.32,.693,.04,brass]
  ]) cabinet(material,.025,y,0,width,h,depth);
  const glass=new THREE.MeshStandardMaterial({color:0x81a8aa,metalness:.69,roughness:.18,
    envMapIntensity:.78,emissive:0x183236,emissiveIntensity:.35,side:THREE.DoubleSide});
  glass.userData.key='hs-sea-glass';
  for(const side of [-1,1]){
    const z=.266*side;
    cabinet(woodL,.311,1.39,z,.51,1.947,.05);
    cabinet(woodD,.345,.718,z,.41,.482,.025);
    cabinet(curtain,.362,.721,z,.338,.418,.021);
    cabinet(woodD,.35,1.673,z,.414,1.254,.021);
    // Fan-topped panes with gilded inner and outer glazing bars.
    const pane=(u,v,pad=0)=>{
      const a=2*u-1;
      return [wx-.37-pad,1.099+v*(.985+.177*Math.sqrt(Math.max(0,1-a*a))),wz+z+.182*a];
    };
    const n=low?8:20;
    cloth(glass,n,1,(u,v)=>pane(u,v));
    for(const k of [0,.978]) cloth(gold,n,1,(u,v)=>pane(u,k+.022*v,.006));
    for(const sign of [-1,1]) cabinet(brass,.373,1.6,z+sign*.177,.019,1.028,.022);
    cabinet(woodL,.366,1.005,z,.446,.07,.036);
    if(!low){
      for(const sign of [-1,1]) {
        bar(brass,pane(.5,.91,.01),pane(.5+sign*.47,.728,.01),.009,6);
        bar(brass,pane(.5,.047,.01),pane(.5+sign*.47,.182,.01),.009,6);
      }
      for(const y of [.58,2.192])cabinet(iron,.37,y,side*.508,.129,.061,.044);
    }
    // Anchor rings and twin engraved lozenges.
    cabinet(brass,.377,1.307,side*.061,.065,.181,.03);
    torus(gold,wx-.406,1.284,wz+side*.061,.056,.012,0,PI/2,0,low?8:14);
    box(brass,wx-.384,.718,wz+z,.021,.187,.187,0,PI*.25);
    box(woodD,wx-.397,.718,wz+z,.012,.122,.122,0,PI*.25);
    turned(woodD,wx-.311,wz+side*.562,[[.385,.052],[.55,.054],[.61,.032],[2.23,.032],[2.36,.055],[2.45,.053]]);
    cyl(gold,wx-.311,2.616,wz+side*.562,.058,.059,.08,radial);
  }
  const crest=(u,v,d=0)=>{
    const a=2*u-1;
    return [wx-.313-d,2.587+v*(.058+.191*(1-a*a)**2+.049*cos(a*PI*3)*(1-a*a)),wz+a*.535];
  };
  const n=low?14:32;
  cloth(woodD,n,1,(u,v)=>crest(u,v));
  cloth(gold,n,1,(u,v)=>crest(u,.84+.16*v,.006));
  torus(brass,wx-.343,2.715,wz,.085,.012,0,PI/2,0,low?10:16);
  for(const a of [0,PI/2]) box(gold,wx-.352,2.715,wz,.022,.212,.022,0,a);
}
