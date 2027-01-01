// All geometry here lives under the existing foot-world transform.
import { dockLadderGeometry } from './dockLadder.js';
import { FOOT_SWIM } from './coast.js';
import * as T from 'three';
import {eastQuay,eastQuayDistant} from './eastQuay.js';

function labels(){
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=512;
  const g=canvas.getContext('2d');
  for(const [i,title,note] of [[0,'CRIMSON WHARF','EAST COAST    •    BERTHS   11 – 14'],[1,'CRIMSON TRAIL','INLAND    •    196 m']]){
    g.save();g.translate(0,i*256);
    g.fillStyle='#2d2018';g.fillRect(0,0,1024,256);
    for(let j=0;j<86;j++){
      g.fillStyle=j%2?'#854a2128':'#1d100f45';
      g.fillRect((j*349)%797,(j*71)%244,193+j%11*27,1+j%3);
    }
    g.fillStyle='#682b24';g.fillRect(14,13,996,230);
    g.fillStyle='#371d16';g.fillRect(21,19,982,218);
    g.strokeStyle='#ce954e';g.lineWidth=4;g.strokeRect(23,21,978,214);
    g.fillStyle='#fff1c9';g.font='bold 88px Georgia,serif';g.textAlign='center';g.fillText(title,512,130,898);
    g.fillStyle='#f2c37e';g.font='bold 39px Georgia,serif';g.fillText(note,512,199,893);
    for(const x of [43,981])for(const y of [40,216]){g.beginPath();g.arc(x,y,7,0,7);g.fill()}
    g.restore();
  }
  const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=2;
  return new T.MeshBasicMaterial({map:t,toneMapped:false});
}

export function landingDetail(H,ladders){
  const root=new T.Group(),matrix=new T.Matrix4(),rot=new T.Quaternion(),p=new T.Vector3(),sc=new T.Vector3(),up=new T.Vector3(0,1,0);
  const pieces=[];
  function box(x,y,z,w,h,d,color,yaw=0){
    rot.setFromAxisAngle(up,yaw);matrix.compose(p.set(x,y,z),rot,sc.set(w,h,d));
    pieces.push([matrix.clone(),new T.Color(color)]);
  }
  const rails=new T.Mesh(dockLadderGeometry(ladders,FOOT_SWIM.seaY),new T.MeshLambertMaterial({vertexColors:true}));
  rails.name='east_ladders';rails.userData.noMerge=true;root.add(rails);
  if(typeof document!=='undefined'&&typeof document.createElement==='function'&&document.createElement('canvas').getContext?.('2d')){
    const material=labels();
    function waymark(x,y,z,r,index){
      const w=4.8,h=1.2;
      box(x,y+1.57,z,.26,3.37,.26,0x472619,r);box(x,y+3.31,z,.31,.15,.31,0xaf7437,r);
      box(x,y+2.5,z,w+.15,h+.15,.30,0x603720,r);
      for(const side of [0,Math.PI]){
        const g=new T.PlaneGeometry(w,h),uv=g.attributes.uv;
        for(let i=0;i<uv.count;i++)uv.setY(i,(uv.getY(i)*.99+.005+(side===0?1-index:index))*.5);
        const m=new T.Mesh(g,material);m.rotation.y=r+side;
        m.position.set(x+Math.sin(r+side)*.165,y+2.5,z+Math.cos(r+side)*.165);root.add(m);
      }
    }
    waymark(307,H(307,-146.55),-146.55,-1.83,0);
    waymark(488.1,2.95,-151.98,Math.PI/2,1);
  }
  if(!pieces.length)return root;
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),pieces.length);
  pieces.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
  mesh.name='east_waymarks';mesh.userData.noMerge=true;root.add(mesh);return root;
}

export function createEastLanding(parent,H,ladders,low=false,assets={}){
  const horizon=eastQuayDistant();horizon.visible=false;parent.add(horizon);
  let wharf=null,detail=null,close=false;
  function build(){
    const loader=new T.TextureLoader(), read=(src,asset)=>typeof Image==='undefined'?null:loader.load(asset||src);
    const texture=read('assets/island/tex/wharf-oak.webp',assets.wood),skull=read('assets/skull_transparent.png',assets.skull);
    if(texture){
      texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.colorSpace=T.SRGBColorSpace;
      texture.anisotropy=low?1:4;skull.colorSpace=T.SRGBColorSpace;
    }
    wharf=eastQuay({low,texture,skull});detail=landingDetail(H,ladders);
    parent.add(wharf,detail);
  }
  return function update(x,z){
    const d=Math.hypot(x-551,z+166),near=d<(low?281:370)+(close?36:0);
    if(near&&!wharf)build();
    close=near; horizon.visible=!near&&d<(low?760:1120);
    if(wharf){wharf.visible=near;detail.visible=near;}
  };
}
