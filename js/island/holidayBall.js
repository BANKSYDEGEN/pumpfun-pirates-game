import * as T from 'three';
import {newYearTarget,ballState,formatNewYearRemaining} from '../holidayCalendar.js';
import {createTrimmings} from './winterCraft.js';
import {charm} from './holidayCraft.js';

const tau=2*Math.PI, brass=0xc38b43, gold=0xffdf8a, deep=0x09172a, enamel=0x123650, patina=0x71452a;
const point=(i,n,y,r)=>[r*Math.sin(tau*i/n),y,r*Math.cos(tau*i/n)];
const front=(side,x,y,z)=>{
  const c=Math.cos(side*Math.PI/2),s=Math.sin(side*Math.PI/2);
  return [x*c+z*s,y,z*c-x*s];
};
const faceY=2.48, faceZ=1.716, halfW=1.463, halfH=.931;
function tower(b,low){
  if(low){
    // Fitted four-dial case, same silhouette as High, but only broad plates,
    // rings and posts at mobile distance. Retain the compact original mast.
    const drum=(y,Y,r,R,c,n=16)=>b.rod([0,y,0],[0,Y,0],r,c,R,n);
    const quad=(a,c,d,e,col,k=1)=>{b.triangle(a,c,d,col,k);b.triangle(a,d,e,col,k);};
    drum(.808,1.03,2.135,2.15,patina);drum(1.03,1.18,2.12,1.96,deep);
    drum(1.18,1.19,2.11,.001,brass);
    for(let side=0;side<4;side++){
      const f=(x,y,z=1.675)=>front(side,x,y,z);
      const panel=(w,y,Y,z,c)=>quad(f(-w,y,z),f(w,y,z),f(w,Y,z),f(-w,Y,z),c);
      panel(1.51,1.19,3.801,1.676,deep);
      quad(f(1.51,1.19,1.676),f(1.676,1.19,1.51),f(1.676,3.8,1.51),f(1.51,3.8,1.676),patina);
      for(const y of [1.22,1.47,3.415,3.7])panel(1.513,y,y+.067,1.735,brass);
      for(const x of [-1.485,1.485])b.rod(f(x,1.48,1.724),f(x,3.455,1.724),.049,gold,.049,5);
      b.rod(f(1.57,1.15,1.57),f(1.57,3.81,1.57),.113,brass,.113,6);
      b.bulb(f(1.65,2.45,1.65),gold,.048,.57);
      b.triangle(f(-1.52,3.78,1.706),f(1.52,3.78,1.706),f(0,4.35,1.716),enamel);
      for(const x of [-1.5,1.5])b.rod(f(x,3.802,1.742),f(0,4.35,1.742),.039,brass,.039,5);
    }
    drum(3.735,4.148,1.664,1.304,deep);drum(4.203,4.81,1.331,2.08,enamel);
    drum(4.81,4.95,2.15,2.19,brass);drum(4.95,4.98,2.19,.005,deep);
    for(let i=0;i<12;i++)b.bulb(point(i,12,4.899,2.17),i%2?gold:0x9eeaff,.055,.68);
    for(let k=0;k<3;k++){
      b.rod(point(k,3,4.95,.33),point(k,3,19.14,.33),.064,brass);
      for(let i=0;i<16;i++){
        const p=point(k,3,4.95+i*.85,.33);
        b.rod(p,point(k+1,3,5.8+i*.85,.33),.024,0xc7ad82);
        b.bulb(p,i%2?0x5be2ff:gold,.064);
      }
    }
    drum(18.36,18.48,.68,.68,brass);drum(18.48,18.51,.68,.005,deep);
    b.rod([0,18.48,0],[0,19.6,0],.13,gold);
    charm(b,'newyear',[0,19.59,0],[1,0,0],1.25,0,true);
    return;
  }

  // The brass casing, clocks and four supporting columns fit inside the
  // original circular footing. Each face is square to one street axis.
  const drum=(h,y,r,R,col,n=32)=>b.rod([0,h,0],[0,y,0],r,col,R,n);
  const ring=(y,r,h,col)=>drum(y,y+h,r,r,col);
  const quad=(a,c,d,e,col,k=1)=>{b.triangle(a,c,d,col,k);b.triangle(a,d,e,col,k);};
  drum(.808,.975,2.135,2.19,patina);
  ring(.968,2.21,.064,gold);
  drum(1.024,1.213,2.124,1.97,deep);
  for(let i=0;i<24;i++){
    const a=point(i,24,1.027,2.186),c=point(i+1,24,1.027,2.186);
    b.triangle(a,c,point(i+.5,24,1.193,2.08),i%2?brass:0x246181);
  }
  ring(1.191,2.114,.054,brass);
  drum(1.18,1.182,2.111,.001,patina);
  for(let s=0;s<4;s++){
    const f=(x,y,z=1.675)=>front(s,x,y,z);
    const plate=(w,y,Y,z,c)=>quad(f(-w,y,z),f(w,y,z),f(w,Y,z),f(-w,Y,z),c);
    plate(1.51,1.19,3.801,1.676,deep);
    const side=(y,x,z)=>f(x,y,z);
    quad(side(1.19,1.51,1.676),side(1.19,1.676,1.51),side(3.8,1.676,1.51),side(3.8,1.51,1.676),patina);
    // Stepped brass fillets with inset highlights and shadow reveals.
    for(const [h,w,z,c] of [[1.13,.065,1.694,0x382126],[1.19,.088,1.71,brass],[1.277,.041,1.735,gold],[1.319,.107,1.701,enamel],
      [1.426,.073,1.724,brass],[1.497,.042,1.748,gold],[3.41,.042,1.748,gold],
      [3.452,.075,1.724,brass],[3.527,.108,1.701,enamel],[3.635,.037,1.733,gold],[3.672,.117,1.71,brass]]){
      plate(1.513,h,h+w,z,c);
      quad(f(-1.51,h+w,z),f(1.51,h+w,z),f(1.51,h+w,1.67),f(-1.51,h+w,1.67),c,.8);
      quad(f(-1.51,h,z),f(1.51,h,z),f(1.51,h,1.67),f(-1.51,h,1.67),c,.46);
    }
    for(const x of [-1.485,1.485])b.rod(f(x,1.48,1.724),f(x,3.455,1.724),.049,gold,.049,6);
    for(const y of [1.365,3.58]){
      for(let j=-4;j<=4;j++){
        const x=j*.32;
        quad(f(x-.078,y,1.708),f(x,y-.041,1.708),f(x+.078,y,1.708),f(x,y+.041,1.708),j%2?brass:gold);
      }
    }
    const pole=(y,Y,r,R,col)=>b.rod(f(1.57,y,1.57),f(1.57,Y,1.57),r,col,R,10);
    pole(1.15,3.81,.113,.113,brass);
    for(const y of [1.26,3.42]){
      pole(y,y+.233,.133,.133,patina);
      for(const d of [0,.192])pole(y+d,y+d+.049,.142,.142,gold);
    }
    for(let k=0;k<4;k++){
      const l=k*Math.PI/2,off=(t,y)=>f(1.57+.119*Math.sin(t),y,1.57+.119*Math.cos(t));
      b.rod(off(l,1.489),off(l,3.42),.017,gold);
    }
    for(let j=0;j<3;j++)b.bulb(f(1.65,1.69+.76*j,1.65),0xffdd9e,.048,.57);
    // Small compass roses on the four raised pediments.
    const top=f(0,4.35,1.716);
    plate(1.517,3.71,3.756,1.729,0x492721);
    plate(1.517,3.756,3.79,1.736,gold);
    quad(f(-1.51,3.784,1.68),f(1.51,3.784,1.68),f(1.276,4.085,1.28),f(-1.276,4.085,1.28),patina);
    b.triangle(f(1.51,3.786,1.68),f(1.68,3.786,1.51),f(1.28,4.087,1.28),brass);
    for(const d of [-1,1]){
      b.triangle(f(d*1.52,3.78,1.706),f(0,3.78,1.706),top,enamel);
      b.triangle(f(d*1.52,3.78,1.706),top,f(0,4.16,1.23),deep);
      b.rod(f(d*1.49,3.773,1.717),f(0,4.322,1.717),.047,0x613c29);
      b.rod(f(d*1.5,3.802,1.742),f(0,4.35,1.742),.039,brass);
      b.rod(f(d*1.5,3.826,1.753),f(0,4.374,1.753),.012,gold);
    }
    charm(b,'newyear',f(0,4.021,1.759),f(1,0,0),.258,s,false);
  }

  drum(3.735,4.148,1.664,1.304,deep);
  ring(4.132,1.359,.073,brass);
  drum(4.203,4.81,1.331,2.08,enamel);
  for(let i=0;i<16;i++){
    b.rod(point(i,16,4.165,1.335),point(i,16,4.801,2.12),i%2?.046:.082,i%2?brass:gold);
  }
  ring(4.781,2.148,.098,brass);
  ring(4.873,2.159,.074,deep);
  drum(4.94,5.006,2.169,.001,gold);
  for(let i=0;i<32;i++)b.bulb(point(i,32,4.899,2.17),i%4?gold:0x9eeaff,i%4?.041:.061,.68);
  const levels=16,dy=.854;
  drum(4.997,18.79,.135,.135,deep,12);
  for(let k=0;k<4;k++){
    b.rod(point(k,4,4.975,.345),point(k,4,18.759,.345),.053,brass,.053,6);
    for(let i=0;i<levels;i++){
      const p=point(k,4,4.999+i*dy,.343);
      b.rod(p,point(k+1,4,4.999+(i+1)*dy,.343),.024,gold);
      if(!low)b.rod(point(k+1,4,4.999+i*dy,.337),point(k,4,4.999+(i+1)*dy,.337),.019,0x478497);
      b.bulb(point(k,4,5.041+i*dy,.39),i%4?0xffcc7a:0x8be9ff,.048,.57,i*.57);
    }
  }
  for(const y of [5.06,8.41,11.83,15.24,18.66])ring(y,.445,.084,brass);
  drum(18.56,18.77,.414,.754,patina);
  ring(18.769,.755,.085,gold);
  drum(18.85,19.23,.761,.066,enamel);
  for(let i=0;i<12;i++)b.bulb(point(i,12,18.765,.769),gold,.059,.69);
  b.rod([0,18.7,0],[0,20.2,0],.099,gold);
  for(const x of [[1,0,0],[0,0,1]])charm(b,'newyear',[0,20.12,0],x,1.19,0,true);
}

// One opaque draw for all four dials. Back faces are culled. Positions,
// winding and UVs are written once and never follow a camera or player.
function board(low){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');
  const scale=low?.5:1;
  canvas.width=1024*scale;canvas.height=652*scale;
  const g=canvas.getContext('2d',{alpha:false});
  if(!g)return null;
  g.scale(scale,scale);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.minFilter=T.LinearMipmapLinearFilter;map.anisotropy=4;
  const geo=new T.BufferGeometry(),p=[],uv=[],ix=[];
  for(let i=0;i<4;i++){
    const u=i*4;
    for(const [x,y] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
      p.push(...front(i,x*halfW,faceY+y*halfH,faceZ));
      uv.push((1+x)*.5,(1+y)*.5);
    }
    ix.push(u,u+1,u+2,u+1,u+3,u+2);
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(ix);
  const mat=new T.MeshBasicMaterial({map,toneMapped:false});
  const mesh=new T.Mesh(geo,mat);
  mesh.name='newyear_clock';mesh.matrixAutoUpdate=false;mesh.userData.noMerge=true;
  const ink='#f8df9e',teal='#98eee4',pale='#fff3cd',edge='#af7938';
  const text=(str,x,y,font,color,width,blur=0)=>{
    g.textAlign='center';g.font=font;g.fillStyle=color;
    g.shadowColor='#ffbc51';g.shadowBlur=scale*blur;
    g.fillText(str,x,y,width);g.shadowBlur=0;
  };
  const stroke=(col,w,...pts)=>{
    g.beginPath();g.strokeStyle=col;g.lineWidth=w;
    for(const [x,y] of pts)g.lineTo(x,y);
    g.stroke();
  };
  function star(x,y,r){
    for(let j=0;j<8;j++){
      const a=j*tau/8,d=r*(j%2?.53:1);
      for(const s of [-1,1]){
        g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.sin(a)*d,y+Math.cos(a)*d);
        g.lineTo(x+Math.sin(a+s*tau/16)*r*.25,y+Math.cos(a+s*tau/16)*r*.25);
        g.fillStyle=s===1?ink:edge;g.fill();
      }
    }
  }
  const bg=g.createRadialGradient(512,208,1,512,320,580);
  bg.addColorStop(0,'#16445a');bg.addColorStop(.59,'#0b253e');bg.addColorStop(1,'#05111e');
  let previous='';
  function update(state){
    const n=state.remaining,key=state.year+'-'+n;
    if(previous===key)return;
    previous=key;
    g.fillStyle=bg;g.fillRect(0,0,1024,652);
    for(const d of [16,27]){
      const r=49,a=1024-d,c=652-d;
      stroke(d===16?edge:ink,d===16?7:2,[d,d+r],[d+r,d],[a-r,d],[a,d+r],[a,c-r],[a-r,c],[d+r,c],[d,c-r],[d,d+r]);
    }
    for(const x of [52,972])for(const y of [52,600])star(x,y,19);
    const final=n<=10&&n>0;
    if(n>10){
      text('N E W   Y E A R',512,108,'bold 56px Georgia,serif',ink,620);
      for(const s of [-1,1]){
        stroke(edge,3,[512+s*257,86],[512+s*408,86]);star(512+s*321,86,32);
      }
      const vals=formatNewYearRemaining(n).split(':');
      const sizes=[Math.max(2,vals[0].length),2,2],unit=824/(sizes[0]+4);
      let l=54;
      for(let i=0;i<3;i++){
        const w=sizes[i]*unit,mid=l+w/2;
        g.fillStyle='#050f1c';g.fillRect(l,161,w,228);
        g.strokeStyle='#976c39';g.lineWidth=3;g.strokeRect(l,161,w,228);
        for(let j=0;j<vals[i].length;j++)text(vals[i][j],l+unit*(j+.5),352,'bold 211px Arial,sans-serif',i===2&&n<=60?teal:pale,unit*.88,7);
        text(['HOURS','MINUTES','SECONDS'][i],mid,453,'bold 41px Arial,sans-serif',ink,w-6);
        if(i<2)for(const y of [238,309]){
          g.beginPath();g.arc(l+w+23,y,11,0,tau);g.fillStyle=ink;g.fill();
        }
        l+=w+46;
      }
      stroke(edge,3,[72,491],[952,491]);
      text('LOCAL MIDNIGHT',408,577,'bold 56px Georgia,serif',teal,590);
      star(732,558,20);
      text(String(state.year),849,580,'bold 69px Georgia,serif',ink,170);
    }else{
      text(final?'LOCAL MIDNIGHT':'HAPPY NEW YEAR',512,155,'bold 84px Georgia,serif',ink,823,6);
      for(const s of [-1,1]){
        stroke(edge,3,[512+s*46,212],[512+s*414,212]);
        if(final)star(512+s*329,378,72);
      }
      star(512,212,35);
      text(String(final?n:state.year),512,final?516:466,final?'bold 334px Arial':'bold 288px Georgia,serif',pale,855,15);
      text(final?(n===1?'SECOND':'SECONDS')+' TO '+state.year:'P U M P F U N   P I R A T E S',512,587,'bold 44px Arial',teal,750);
    }
    map.needsUpdate=true;
  }
  return {mesh,update,dispose(){mat.dispose();map.dispose();}};
}

function crystal(materials,low){
  const brass=0xc99342, gold=0xffce67;
  const b=createTrimmings(low), n=low?16:24, rows=low?10:16;
  const colors=[0x6886f0,0x83e7ff,0xffe993,0xf3ffff,0x36cdda,0xb092ef,0xffb847];
  const at=(i,j,r=1.87)=>{
    const a=Math.PI*(j/rows-.5);
    return point(i+(j%2)*.5,n,Math.sin(a)*r,r*Math.cos(a));
  };
  for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
    const p=at(i,j), q=at(i+1,j), d=at(i,j+1), e=at(i+1,j+1);
    const shade=.76+.22*Math.cos(7*i+3*j);
    const a=colors[(i+3*j)%colors.length],c=colors[(3*i+j+1)%colors.length];
    if(j)b.triangle(p,q,j%2?e:d,a,shade);
    if(j<rows-1)b.triangle(j%2?p:q,d,e,c,shade);
    if(j){
      b.rod(p,q,.016,brass);
      if(!low)b.rod(p,d,.012,0x141737);
      if((i+j)%2===0 && j>1 && j<rows-1)
        b.bulb(at(i,j,1.91),i%2?0xffdb74:0xe0ffff,.046,.76,i*.41+j*.82);
    }
  }
  const group=b.finish('crystal',materials);
  group.name='newyear_ball';
  return group;
}


// Barycentric facets give the globe narrow metal joints without drawing
// hundreds of separate frame pieces. The cell borders fade at a distance.
function facetedCrystal(materials){
  const group=new T.Group();group.name='newyear_ball';
  const geo=new T.IcosahedronGeometry(1.862,7);
  const pos=geo.attributes.position,uv=[],seed=[];
  for(let i=0;i<pos.count;i++){
    uv.push(i%3===0?1:0,i%3===1?1:0);
    const a=Math.sin(56.281*Math.floor(i/3))*83271.542;
    seed.push(a-Math.floor(a));
  }
  geo.setAttribute('cell',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('spark',new T.Float32BufferAttribute(seed,1));
  const clock={value:0},midnight={value:0};
  const material=new T.ShaderMaterial({
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),clock,midnight},toneMapped:false,fog:true,
    vertexShader:`
      attribute vec2 cell;
      attribute float spark;
      varying vec3 vCell,local,eye;
      varying float key;
      #include <fog_pars_vertex>
      void main(){
        vCell=vec3(cell,1.-cell.x-cell.y);key=spark;
        local=position/1.862;
        vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        eye=-mvPosition.xyz;
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      varying vec3 vCell,local,eye;
      varying float key;
      uniform float clock,midnight;
      #include <fog_pars_fragment>
      void main(){
        vec3 plane=cross(dFdx(eye),dFdy(eye));
        vec3 n=plane*inversesqrt(max(dot(plane,plane),1.e-10));
        vec3 v=eye*inversesqrt(max(dot(eye,eye),1.e-10));
        vec3 ray=reflect(-v,n);
        float rim=pow(1.-clamp(dot(v,n),0.,1.),3.);
        float h=local.y*3.45+local.x*1.94+local.z*1.58;
        float w=.5+.5*cos(h*2.-clock*7.+key*.96);
        float gleam=pow(max(0.,sin(31.41*key+clock*13.)),8.);
        float white=pow(max(0.,dot(ray,normalize(vec3(.45,.48,.68)))),8.);
        vec3 ocean=mix(vec3(.009,.055,.23),vec3(.035,.83,.97),w);
        vec3 amber=mix(vec3(.69,.202,.029),vec3(1.,.92,.51),w);
        float band=1.-smoothstep(.055,.27,abs(local.y));
        float warm=clamp(band*.89+smoothstep(.8,.89,key)+midnight*.64,0.,1.);
        vec3 col=mix(ocean,amber,warm)*(.35+.59*key+.41*gleam);
        float edge=min(min(vCell.x,vCell.y),vCell.z);
        float d=max(.0001,fwidth(edge));
        float line=(1.-smoothstep(.017-d*.5,.017+d*.5,edge))*(1.-smoothstep(.046,.166,d));
        float bevel=1.-smoothstep(.01,.095,edge);
        float cut=abs(max(vCell.x,max(vCell.y,vCell.z))-.58);
        col=col*(1.+.16*bevel)+vec3(.15,.26,.28)*rim+vec3(.63,.87,1.)*white;
        col+=vec3(.26,.19,.11)*(1.-smoothstep(0.,.043,cut))*gleam;
        col=mix(col,vec3(.066,.035,.018)+vec3(.14,.086,.025)*white,line*.91);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
  const globe=new T.Mesh(geo,material);globe.name='newyear_faceted_globe';globe.userData.noMerge=true;group.add(globe);
  const b=createTrimmings(false);
  for(const s of [-1,1]){
    b.rod([0,s*1.77,0],[0,s*1.878,0],.628,brass,.553,24);
    b.rod([0,s*1.875,0],[0,s*1.905,0],.568,gold,.325,24);
    for(let j=0;j<12;j++)b.bulb(point(j,12,s*1.813,.627),gold,.044,.58);
  }
  const m=16;
  for(let i=0;i<m;i++){
    for(const s of [-1,1]){
      const a=point(i,m,0,1.901),c=point(i+.5,m,.314*s,1.881),d=point(i+1,m,0,1.901);
      b.rod(a,c,.021,brass);b.rod(c,d,.021,gold);
      const r=3;
      for(let j=1;j<=r;j++){
        const t=j*1.27/r;
        b.bulb(point(i+.5+j*.19,m,s*1.884*Math.sin(t),1.884*Math.cos(t)),j%2?0xebffff:0xffda89,.032,.5,i*.42+j*.93);
      }
    }
    b.bulb(point(i,m,0,1.924),0xffeebf,.061,.77,i*.35);
  }
  group.add(b.finish('crystal',materials));
  return {group,update(now,state){
    // Cosmetic phase only, a common period for all integer-frequency shader
    // terms. The physical carriage position and rotation remain unchanged.
    clock.value=(now%36000)*tau/36000;
    midnight.value=state.celebrating?Math.min(1,-state.seconds*2,25+state.seconds):0;
  },dispose(){material.dispose();}};
}
// High receives the faceted crystal finish. Low keeps the original globe,
// and both tiers retain exactly the established local ball-drop trajectory.
export function createBallDrop(b,materials,low){
  tower(b,low);
  const group=new T.Group(),rich=low?null:facetedCrystal(materials),ball=rich?.group??crystal(materials,true),sign=board(low);
  group.name='newyear_timepiece';
  group.add(ball);if(sign)group.add(sign.mesh);
  return {group,update(now,rehearsal,_camera,localNow=now){
    const target=newYearTarget(localNow);
    const state=ballState(rehearsal?target+(now-rehearsal):localNow,target);
    ball.position.y=16.46-9.60*state.drop;
    ball.rotation.y=(now%60000)*tau/30000;
    rich?.update(now,state);
    sign?.update(state);
  },dispose(){sign?.dispose();rich?.dispose();}};
}
