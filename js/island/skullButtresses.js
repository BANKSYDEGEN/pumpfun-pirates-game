import * as THREE from 'three';

const tau=Math.PI*2;
// Closed outcrops. Shape every ledge around the collision boundary before
// either indexing or batching it. There is no invisible second cliff.
export function addButtresses(emit,low){
  const p=new THREE.Vector3(),u=new THREE.Vector3(),v=new THREE.Vector3();
  function volume(points,index,c,solid=true){
    let vol=0;
    for(let i=0;i<index.length;i+=3){
      p.fromArray(points,3*index[i]);u.fromArray(points,3*index[i+1]);v.fromArray(points,3*index[i+2]);
      vol+=p.dot(u.cross(v));
    }
    if(vol<0)for(let i=0;i<index.length;i+=3)[index[i+1],index[i+2]]=[index[i+2],index[i+1]];
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));g.setIndex(index);g.computeVertexNormals();
    emit(g,c,'rock',solid);
  }
  // Short vaulted reveal between the original walk-in threshold and the
  // projecting row of teeth. The arch rises clear of the old aperture.
  function bridge(){
    const ix=[],pt=[],n=low?20:32;
    for(let j=0;j<=n;j++){
      const x=4.44*(2*j/n-1);
      const y=3.56+2.34*Math.sqrt(Math.max(0,1-(x/3.33)**2))+.044*Math.sin(x*6.3);
      const Z=9.98-.079*x*x+.117*Math.sin(x*2.12);
      const row=[[6.065,y+.06],[7.11,y+.135],[Z-.21,y+.07],[Z,y+.24],[Z+.046,7.64],[6.04,8.62]];
      for(const [z,h] of row)pt.push(x,h,z);
      if(j>0)for(let l=0;l<6;l++){
        const a=6*(j-1)+l,b=6*(j-1)+(l+1)%6;
        ix.push(a,b,a+6,a+6,b,b+6);
      }
    }
    for(let i=1;i<5;i++)ix.push(0,i+1,i,n*6,n*6+i,n*6+i+1);
    volume(pt,ix,0x615748);
  }
  bridge();
  const seed=(i,j)=>{const a=Math.sin(i*132.7+j*39.9)*19471.73;return a-Math.floor(a);};
  const sq=(a)=>Math.sign(a)*Math.pow(Math.abs(a),.76);
  for(const side of [-1,1]){
    let id=side>0?0:100;
    function ledge(x,z,w,d,bottom,top,lean,back,c,narrow=false){
      id++;const steps=low?8:12;
      const rings=low?[[.036,.74],[.28,1],[.78,.95],[.95,.69]]:
        [[.016,.73],[.18,.961],[.43,1],[.72,.94],[.89,.88],[.977,.55]];
      const pt=[],ix=[];
      for(let j=0;j<rings.length;j++){
        const [t,r]=rings[j];
        for(let i=0;i<steps;i++){
          const a=tau*(i+.16*seed(id,8)+.044*Math.sin(j*6+i))/steps;
          const radial=r*(.81+.26*seed(id,i)+.164*seed(id*5+j,i));
          const y=bottom+(top-bottom)*(t+.084*sq(Math.sin(a+seed(id,78)*6.28))*(.35+seed(id,15))+.049*seed(id+j,i));
          let X=x+lean*t+w*sq(Math.cos(a))*radial,Z=z+back*t+d*sq(Math.sin(a))*radial;
          // Behind the jamb the room extends to ±6.5. The pillars have a
          // straight inner cut so that even a slanted face stays outside it.
          if(narrow){
            X=Math.max(X,3.11+.045*seed(i,j+id));
            Z=Math.max(6.055,Z);
            if(X>4.47&&X<6.94&&y<4.4)Z=Math.min(Z,8.135+.047*Math.sin(X*3.8+y));
          }else {
            X=Math.max(X,6.68+.07*seed(id+i,j));
            if(X<9.88&&y>2.33)Z=Math.min(Z,8.86+.06*Math.sin(2.78*y));
          }
          pt.push(side*X,y,Z);
          if(j){
            const a=(j-1)*steps+i,b=(j-1)*steps+(i+1)%steps;
            ix.push(a,b,a+steps,b,b+steps,a+steps);
          }
        }
      }
      const m=pt.length/3,last=m-steps;
      pt.push(side*x,bottom,z,side*(x+lean),top,z+back);
      for(let i=0;i<steps;i++){
        const k=(i+1)%steps;ix.push(m,k,i,m+1,last+i,last+k);
      }
      volume(pt,ix,c);
    }
    ledge(5.44,7.26,2.57,1.01,-1.86,7.69,-.19,.11,0x827663,true);
    // Squared jamb beneath each chain bracket, dressed flush to the wall.
    const block=new THREE.BoxGeometry(1.43,3.4,.64).translate(side*5.63,2.13,7.82);
    emit(block,0x756958,'rock',true);
    ledge(3.96,7.42,.96,1.55,-.86,6.58,.18,-.05,0x887b68,true);
    ledge(8.87,4.26,2.81,4.29,-3.58,10.1,-.28,-.31,0x797260);
    ledge(9.17,-1.74,3.17,4.68,-2.21,12.4,.27,-.77,0x6e685b);
    ledge(10.59,-7.65,3.53,5.72,-1.92,13.03+side*.7,-.89,-.41,0x746c62);
    ledge(13.33,-4.9,3.52,5.21,-3.65,12.93+side*1.36,1.29,.04,0x69685e);
    ledge(14.21,1.95,3.65,5.27,-4.7,9.55-side*1.45,-.79,.34,0x726e65);
    ledge(11.81,5.24,3.49,3.15,-3.63,8.94+side,1.66,-.71,0x7a7267);
    ledge(8.47,7.63,2.24,2.13,-3.23,5.89-side*.53,.24,-.59,0x8c816c);
    ledge(13.36,6.82,3.67,2.53,-4.02,5.08+side*.58,-.45,-.54,0x827663);
    // West outcrop leaves the treasury side-exit trail clear at both LODs.
    ledge(side<0?15.06:16.86,3.64,2.81,3.68,-6.55,4.21-side*.82,-.88,-.58,0x645d52);
    ledge(11.18,8.48,2.38,1.81,-3.63,2.07+side*.52,.26,-.75,0x6e695f);
    ledge(7.61,8.42,1.22,1.54,-1.71,2.83,.42,-.31,0x736a54);
    // Faded sailcloth fastened to wall spars. The embroidered compass shares
    // the floor inlay's north point and the treasury's garnet dye.
    const X=8.36*side,Y=7.24+side*.22,Z=9.27;
    const flag=new THREE.PlaneGeometry(1.84,3.74,low?8:18,low?5:11);
    const pos=flag.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),t=(1.87-pos.getY(i))/3.74;
      const torn=t>.995?.055*Math.sin(i*14.64)+.09*Math.cos(i*2.35)+.14*seed(i,42):0;
      const folds=.143*Math.sin(6.23*x+t*2.26)+.061*Math.sin(12.31*x-t*3.71);
      pos.setXYZ(i,X+x+.058*t*Math.sin(t*5.),Y-t*(3.77-.56*(1-Math.abs(x)/.92)+torn),
        Z+.145*t+(.34+t*.89)*folds+.135*Math.sin(t*5.6));
    }
    flag.computeVertexNormals();emit(flag,0x8b2b1e,'cloth');
    emit(new THREE.CylinderGeometry(.064,.064,2.34,8).rotateZ(Math.PI/2).translate(X,Y,Z),0x7e5628,'bronze');
    for(const s of [-1,1]){
      emit(new THREE.CylinderGeometry(.066,.104,3.75,6).rotateX(Math.PI/2).translate(X+1.02*s,Y,Z-1.81),0x403a32,'iron');
      emit(new THREE.IcosahedronGeometry(.135,0).translate(X+1.17*s,Y,Z),0xb58643,'bronze');
    }
    for(let j=0;j<(low?5:11);j++){
      const x=6.94+seed(id*21,48)*7.3;
      const h=.66+seed(id*7,17)*2.02;
      ledge(x,8.04+seed(id*3,11)*1.61,.49+h*.42,.72+h*.29,-2.02,h-1.04+side*.56,side*.08,-.24,0x756e5f);
    }
  }
}

// Camera-facing flame sheets and lifting cinders share one transparent pass.
// The fire starts between the chains inside each basket, at its bed of coals.
export function beaconFlames(uTime,low){
  const points=[],uv=[],id=[],ix=[];
  for(const sign of [-1,1]){
    for(let i=0;i<=(low?4:13);i++){
      const j=points.length/3;
      for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        points.push(sign*5.63,2.24,9.17);
        uv.push(u,v);id.push(i);
      }
      ix.push(j,j+1,j+2,j,j+2,j+3);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('aId',new THREE.Float32BufferAttribute(id,1));g.setIndex(ix);
  g.computeBoundingSphere();g.boundingSphere.radius+=2.4;
  const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{uTime},
    vertexShader:`
     uniform float uTime;
     attribute float aId;
     varying vec2 q;
     varying float strength,t;
     void main(){
       q=uv;t=uTime+position.x*.98;
       vec4 p=modelViewMatrix*vec4(position,1.);
       if(aId<.5){
         p.xy+=q*1.23+vec2(.0,.285);
         strength=-1.;
       }else{
         float k=fract(.588*t+aId*.151+sin(aId)*.41);
         p.xy+=vec2((.18+.13*k)*sin(t*2.2+aId*1.74)+k*k*.28,1.8*k)+q*vec2(.008,.016);
         strength=1.-k;
       }
       gl_Position=projectionMatrix*p;
     }`,
    fragmentShader:`
     varying vec2 q;
     varying float strength,t;
     float hash(vec2 p){
       vec3 s=fract(p.xyx*vec3(.1031,.1198,.133));
       s+=dot(s,s.yzx+31.417);return fract((s.x+s.y)*s.z);
     }
     float noise(vec2 p){
       vec2 s=floor(p),f=fract(p);f=f*f*(3.-2.*f);
       return mix(mix(hash(s),hash(s+vec2(1,0)),f.x),mix(hash(s+vec2(0,1)),hash(s+1.),f.x),f.y);
     }
     void main(){
       float r=dot(q,q);
       if(strength>=0.)gl_FragColor=vec4(1.,.42,.079,strength*max(0.,1.-r));
       else{
         vec3 outLight=vec3(1.,.32,.053)*.34*max(0.,1.-r)/(1.+r*14.);
         if(abs(q.x)<.53&&q.y>-.26&&q.y<.87){
           vec2 a=q*1.23+vec2(0.,.285);
           a.x-=.065*a.y+.102*sin(t*5.-a.y*6.)*a.y;
           vec2 flow=vec2(a.x*6.,a.y*3.-t*3.7);
           float v=.61*noise(flow)+.27*noise(flow*2.31)+.12*noise(flow*5.31);
           float width=.31+.23*v;
           float f=1.-a.y*1.33-abs(a.x)/width+(v-.52)*1.13;
           float fire=smoothstep(-.01,.054,a.y)*smoothstep(.0,.21,f);
           outLight+=fire*mix(vec3(1.05,.24,.016),vec3(1.57,1.335,.58),smoothstep(.15,.84,f));
         }
         gl_FragColor=vec4(outLight,1.);
       }
     }`
  });
  const fire=new THREE.Mesh(g,mat);fire.renderOrder=5;
  return fire;
}
