import * as THREE from 'three';
import {gfxFlags} from './phoneMode.js';

// Painted once into the existing animated cloth. The two faces and every
// instance share these maps. Fixed stitching keeps the ship's look stable.
const maps=new Map();
export function commodoreCloth(flag=false){
  const low=!!(gfxFlags.compact||gfxFlags.phoneMode);
  const key=(flag?'flag':'sail')+(low?'-low':'-high');
  if(maps.has(key))return maps.get(key);
  const c=document.createElement('canvas');
  c.width=flag?512:1024;c.height=flag?340:512;
  const g=c.getContext('2d'),w=c.width,h=c.height;
  const gold='#ecc276',ink='#072523',ivory='#fff3cd';
  function gradient(a,b,colors){
    const t=g.createLinearGradient(0,a,0,b);
    colors.forEach((v,i)=>t.addColorStop(i/(colors.length-1),v));
    return t;
  }
  function path(points,color,width=0){
    g.beginPath();
    points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
    if(width){g.lineWidth=width;g.strokeStyle=color;g.stroke();}
    else{g.closePath();g.fillStyle=color;g.fill();}
  }
  function diamond(x,y,d,color){
    path([[x,y-d],[x+d*.65,y],[x,y+d],[x-d*.65,y]],color);
  }
  g.fillStyle=gradient(0,h,['#082829','#124e42','#0d4038','#062124']);
  g.fillRect(0,0,w,h);
  g.lineJoin='round';g.lineCap='round';
  const span=flag?64:128;
  for(let x=0;x<w;x+=span){
    g.fillStyle=x/span%2?'#ffffff05':'#0000000a';g.fillRect(x,0,span,h);
    g.fillStyle='#031b1e66';g.fillRect(x,0,2,h);
    g.fillStyle='#f4d99c22';g.fillRect(x+2,0,1,h);
  }
  for(const [inset,width,color] of [[7,14,'#091f22'],[16,5,gold],[27,2,'#d5a653']]){
    g.strokeStyle=color;g.lineWidth=width;g.strokeRect(inset,inset,w-2*inset,h-2*inset);
  }
  g.save();g.translate(w/2,h/2);g.scale(h/512,h/512);
  const edge=w*256/h;
  for(const side of [-1,1]){
    g.save();g.scale(side,1);
    for(const up of [-1,1]){
      g.save();g.scale(1,up);
      path([[edge-128,228],[edge-86,208],[edge-54,208],[edge-54,176],[edge-28,131]],gold,4);
      diamond(edge-42,214,12,gold);g.restore();
    }
    if(!flag){
      path([[211,45],[275,17],[422,17],[452,0],[422,-17],[275,-17],[211,-45],[262,0]],'#bb8b43');
      path([[238,29],[280,12],[417,12],[432,0],[417,-12],[280,-12],[238,-29],[267,0]],ink);
      for(const x of [299,342,385])diamond(x,0,x===342?17:10,ivory);
    }
    // Matched gilt laurel branches follow the scrolled stems.
    g.strokeStyle=gold;g.lineWidth=5;g.beginPath();g.moveTo(-24,200);
    g.bezierCurveTo(134,181,235,68,157,-105);g.stroke();
    for(let i=0;i<11;i++){
      const a=1.27-i*.176;
      g.save();g.translate(182*Math.cos(a),188*Math.sin(a)+5);g.rotate(a-.13);
      for(const s of [-1,1]){
        g.save();g.scale(s,1);g.rotate(.44);
        g.beginPath();g.moveTo(0,8);g.quadraticCurveTo(18,-18,3,-39);
        g.quadraticCurveTo(-8,-13,0,8);g.fillStyle=s>0?gold:'#bf8a40';g.fill();g.restore();
      }
      g.restore();
    }
    g.restore();
  }
  // Five points above the broken green-and-ivory capsule of the Pilly fleet.
  path([[-85,-183],[-44,-148],[-46,-192],[-18,-157],[0,-209],[18,-157],[46,-192],
    [44,-148],[85,-183],[64,-124],[-64,-124]],gradient(-205,-124,[ivory,gold,'#b47b32']));
  path([[-60,-113],[60,-113]],gold,8);
  diamond(0,-143,13,'#147654');diamond(0,188,22,gold);
  g.save();g.translate(0,22);g.rotate(-.52);
  for(const side of [-1,1]){
    g.save();g.scale(side,1);g.translate(8,side*3);
    g.beginPath();g.moveTo(0,-55);g.lineTo(75,-55);
    g.arc(75,0,55,-Math.PI/2,Math.PI/2);
    g.lineTo(0,55);g.lineTo(12,19);g.lineTo(-2,1);g.lineTo(11,-20);g.closePath();
    g.fillStyle=gradient(-54,55,side>0?['#8affb7','#31d882','#139a66']:['#fffdf4','#fff3ce','#cdbb91']);
    g.fill();g.strokeStyle=ink;g.lineWidth=10;g.stroke();g.strokeStyle=gold;g.lineWidth=4;g.stroke();
    path([[32,-34],[78,-34],[92,-30]],'#ffffff99',5);
    g.restore();
  }
  g.restore();g.restore();
  for(let y=1;y<h;y+=3){
    g.fillStyle=y%2?'#fff2c411':'#030f1790';
    g.globalAlpha=y%2 ? .8 : .22;
    g.fillRect(0,y,w,1);
  }
  g.globalAlpha=1;
  const output=low&&!flag?document.createElement('canvas'):c;
  if(output!==c){output.width=c.width/2;output.height=c.height/2;output.getContext('2d').drawImage(c,0,0,output.width,output.height);}
  const map=new THREE.CanvasTexture(output);
  map.name=flag?'Commodore standard':'Commodore course';
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  maps.set(key,map);
  return map;
}

// Parody "rug pill" flag: a cracked green/white capsule. Deliberately NOT the real pump.fun logo.
export function makePillTexture() {
  if(maps.has('pilly-flag'))return maps.get('pilly-flag');
  const w = 512, h = 340;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#1d2a22'; g.fillRect(0, 0, w, h);
  g.globalAlpha = 0.07; g.fillStyle = '#fff';
  for (let y = 0; y < h; y += 6) g.fillRect(0, y, w, 1);
  g.globalAlpha = 1;
  g.save();
  g.translate(w / 2, h / 2); g.rotate(-Math.PI / 5.5);
  const L = 330, R = 62;
  const capsule = (x0, x1) => { g.beginPath(); g.moveTo(x0, -R); g.lineTo(x1, -R); g.arc(x1, 0, R, -Math.PI / 2, Math.PI / 2); g.lineTo(x0, R); g.arc(x0, 0, R, Math.PI / 2, -Math.PI / 2); g.closePath(); };
  g.save(); g.beginPath(); g.rect(-400, -200, 400 - 8, 400); g.clip();
  capsule(-L / 2 + R, L / 2 - R); g.fillStyle = '#f2f2f2'; g.fill();
  g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(-L / 2 + R, -R + 14, L - 2 * R, 12); g.restore();
  g.save(); g.translate(14, 6); g.rotate(0.12); g.beginPath(); g.rect(8, -200, 400, 400); g.clip();
  capsule(-L / 2 + R, L / 2 - R); g.fillStyle = '#4ee37a'; g.fill();
  g.fillStyle = 'rgba(200,255,215,0.7)'; g.fillRect(-L / 2 + R, -R + 14, L - 2 * R, 12); g.restore();
  g.lineWidth = 8; g.strokeStyle = '#0d0d0d';
  g.save(); g.beginPath(); g.rect(-400, -200, 400 - 8, 400); g.clip(); capsule(-L / 2 + R, L / 2 - R); g.stroke(); g.restore();
  g.save(); g.translate(14, 6); g.rotate(0.12); g.beginPath(); g.rect(8, -200, 400, 400); g.clip(); capsule(-L / 2 + R, L / 2 - R); g.stroke(); g.restore();
  g.beginPath(); g.moveTo(-4, -R - 4); [[6, -30], [-6, -8], [8, 14], [-4, 36], [6, R + 4]].forEach(([x, y]) => g.lineTo(x, y));
  g.lineWidth = 6; g.stroke();
  g.restore();
  g.fillStyle = '#1d2a22'; for (let y = 0; y < h; y += 18) { g.beginPath(); g.moveTo(w, y); g.lineTo(w - 14, y + 9); g.lineTo(w, y + 18); g.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  maps.set('pilly-flag',t);
  return t;
}
