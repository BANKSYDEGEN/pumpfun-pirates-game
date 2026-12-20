// Hand-drawn materials for the land residences. Coordinates are the same on
// phones, where the cabin texture cache supplies a smaller drawing surface.
const tau=Math.PI*2;
function sequence(seed) {
  return () => {
    seed^=seed<<13; seed^=seed>>>17; seed^=seed<<5;
    return (seed>>>0)/4294967296;
  };
}
function polygon(c,colour,points) {
  c.beginPath(); c.moveTo(...points[0]);
  for(let j=1;j<points.length;j++) c.lineTo(...points[j]);
  c.closePath(); c.fillStyle=colour; c.fill();
}
function compass(c,x,y,r,a,b,d) {
  c.save(); c.translate(x,y);
  for (let i=0;i<16;i++) {
    const L=r*(i%4===0 ? 1 : i%2===0 ? .70 : .45), w=r*(i%2 ? .048 : .084);
    polygon(c,a,[[0,0],[-w,-w*1.5],[0,-L]]);
    polygon(c,b,[[0,0],[w,-w*1.5],[0,-L]]);
    c.rotate(tau/16);
  }
  for(const [radius,col] of [[.103,b],[.084,d],[.056,a]]) {
    c.beginPath(); c.arc(0,0,r*radius,0,tau); c.fillStyle=col; c.fill();
  }
  c.restore();
}
export function drawMarinerRug(c,w,h) {
  const rand=sequence(643), antique='#cc9545',sand='#f9d897',faded='#cb8158',teal='#17696b',indigo='#0d2d42';
  c.save(); c.scale(w/1120,h/800);
  for(const [inset,col] of [[0,indigo],[7,antique],[12,'#842b2a'],[59,antique],[64,indigo],[74,'#438985'],[79,indigo]]) {
    c.fillStyle=col;c.fillRect(inset,inset,1120-2*inset,800-2*inset);
  }
  // Interlaced border around the field.
  for(let k=0;k<4;k++) {
    c.save(); c.translate([0,1120,1120,0][k],[0,0,800,800][k]);c.rotate(k*tau/4);
    const edge=k%2?800:1120, count=k%2?14:20;
    for(let j=0;j<count;j++) {
      const u=(j+.5)*edge/count;
      polygon(c,antique,[[u-28,35],[u,17],[u+28,35],[u,53]]);
      polygon(c,j%2?teal:indigo,[[u-20,35],[u,23],[u+20,35],[u,47]]);
      polygon(c,sand,[[u-8,35],[u,30],[u+8,35],[u,40]]);
    }
    for (let i=0;i<2;i++) {
      c.beginPath(); c.moveTo(87+i*7,85); c.lineTo(87+i*7,238-i*22);
      c.lineTo(238-i*22,87+i*7); c.lineTo(87,87+i*7); c.strokeStyle=antique;c.lineWidth=2;c.stroke();
    }
    compass(c,133,133,43,sand,faded,teal); c.restore();
  }
  c.save();c.translate(560,400);
  for(let j=0;j<2;j++) {
    c.save(); c.scale(j ? -1 : 1,1);
    for(let i=0;i<9;i++) {
      const y=(i-4)*52;
      for(let x=260;x<445;x+=48) {
        if(x*x+y*y<85000||x+Math.abs(y)>620)continue;
        polygon(c,'#236069',[[x-21,y],[x,y-21],[x+21,y],[x,y+21]]);
        polygon(c,'#0b354a',[[x-14,y],[x,y-14],[x+14,y],[x,y+14]]);
        c.fillStyle=antique;c.fillRect(x-2,y-2,4,4);
      }
    }
    c.restore();
  }
  for(let i=0;i<32;i++) {
    polygon(c,teal,[[0,-301],[-35,-241],[0,-203],[35,-241]]);
    polygon(c,antique,[[0,-293],[-9,-266],[0,-250],[9,-266]]);
    c.rotate(tau/32);
  }
  for(const [r,l,col] of [[251,5,antique],[240,10,indigo],[230,3,sand],[218,14,'#802e30'],[204,4,antique],[194,3,teal],[128,2,antique]]) {
    c.beginPath(); c.arc(0,0,r,0,tau); c.strokeStyle=col; c.lineWidth=l; c.stroke();
  }
  for(let i=0;i<96;i++) { c.fillStyle=sand; c.fillRect(-1,-226,2,i%4===0?14:6);c.rotate(tau/96); }
  compass(c,0,0,287,sand,antique,indigo); c.restore();
  for(let y=0;y<800;y+=2) {
    c.fillStyle=rand()<.5?'#190a1725':'#c8bb8d1b'; c.fillRect(0,y,1120,1);
  }
  for(let j=0;j<5400;j++) {
    c.fillStyle=rand()<.5?'#f1daa51c':'#050d1622';
    c.fillRect(rand()*1120,rand()*800,1+rand()*7,2);
  }
  c.restore();
}

export function drawParquet(c,w,h) {
  const rand=sequence(47561);
  c.save();c.scale(w/1280,h/1280);
  c.fillStyle='#40271b'; c.fillRect(0,0,1280,1280);
  // Bookmatched walnut with a lighter maple slip in each seam.
  const stains=['#a76134','#c38850','#c5884c','#ad6c3a','#9d5d35','#b16f3d','#ce935b'];
  const plank=(x,y,sign)=>{
    c.save(); c.translate(x,y);c.scale(sign,1);c.transform(1,-.74,0,1,0,0);
    c.fillStyle=stains[Math.floor(rand()*stains.length)]; c.fillRect(.9,.9,158,38.3);
    c.fillStyle='#ffdfa455'; c.fillRect(1.5,1.6,157,1.6);
    c.fillStyle='#301d1250'; c.fillRect(1,38,157,1.4);
    const ox=rand()*122+20,oy=rand()*22+7;
    for(let i=0;i<23;i++) {
      const v=3+rand()*33;
      c.beginPath();c.moveTo(1,v);
      c.bezierCurveTo(ox-15,v,ox-10,v+(v-oy)*.18,ox,v+(v-oy)*.085);
      c.bezierCurveTo(ox+13,v,ox+24,v,159,v+(rand()-.5)*3);
      c.strokeStyle=rand()<.35?'#ffe1a935':'#3918052c'; c.lineWidth=.25+rand()*1.5;c.stroke();
    }
    c.restore();
  };
  for(let i=0;i<4;i++)for(let j=0;j<35;j++){
    plank(320*i,40*j,1);plank(320*(i+1),40*j,-1);
  }
  c.restore();
}

export function drawContact(c,w,h) {
  const grad=c.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,w*.5);
  grad.addColorStop(0,'rgba(26,13,10,.96)');grad.addColorStop(.52,'rgba(25,12,9,.70)');
  grad.addColorStop(1,'rgba(22,12,9,0)');c.fillStyle=grad;c.fillRect(0,0,w,h);
}

export function drawSunlight(c,w,h) {
  c.save(); c.scale(w/256,h/256);
  const wash=c.createLinearGradient(0,0,0,256);
  wash.addColorStop(0,'rgba(255,221,156,0)');wash.addColorStop(.24,'rgba(255,226,159,.46)');
  wash.addColorStop(.79,'rgba(255,208,130,.36)');wash.addColorStop(1,'rgba(255,224,163,0)');
  c.fillStyle=wash; c.shadowBlur=7; c.shadowColor='#ffdd8c';
  for (let i=0;i<4;i++) for(let j=0;j<3;j++) c.fillRect(16+i*57,j*84,48,78);
  c.restore();
}
