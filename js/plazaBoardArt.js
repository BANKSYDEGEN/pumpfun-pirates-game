// Single 1536×920 matte canvas fitted to the Ship Shop wall. Three disjoint
// columns, one screen draw. Each fixed cell measures text before drawing.
import {KING_OF_THE_HILL_TITLE,CAPTAIN_BOARD_EMPTY} from './captainBoard.js';
export const BOARD_W=1536,BOARD_H=920,BOARD_MAX_ROWS=10;
export const PHYSICAL_BOARDS=[
 {id:'xp',tab:'Lifetime XP',title:'LIFETIME XP',caption:'RANKED BY LIFETIME XP',col:'#496d6d',unit:'xp'},
 {id:'waves',tab:'Storm Hunt',title:'STORM HUNT',caption:'ALL-TIME SCORES',col:'#89634c',unit:'score'},
 {id:'arena',tab:'Arena',title:'ARENA STANDINGS',caption:'CONFIRMED PVP KILLS · ARENA + HARBOR',col:'#607788',unit:'pvp'},
];
const medals=['#f5d88b','#e3e9df','#dfac82'];
const paneW=492;
const cols={
 xp:[['#',13,41],['PIRATE',46,188],['LEVEL',193,252],['KILLS',259,316],['K/D',323,376],['XP',382,478]],
 score:[['#',13,41],['PIRATE',46,319],['BEST SCORE',325,478]],
 pvp:[['#',13,41],['PIRATE',46,226],['DEATHS',235,306],['K/D',313,376],['KILLS',382,478]],
};
const font=(size,weight=600)=>`${weight} ${size}px system-ui, sans-serif`;
const split=(value,re)=>String(value??'—').replace(re,'');
export function fitBoardText(g,value,width){
 const chars=Array.from(String(value??'—'));
 if(g.measureText(chars.join('')).width<=width)return chars.join('');
 while(chars.length&&g.measureText(chars.join('')+'…').width>width)chars.pop();
 return chars.length?chars.join('')+'…':'';
}
function cell(g,text,[,left,right],y,size,weight,fill,align='left',numeric=false){
 g.font=font(size,weight);
 if(numeric)while(size>12&&g.measureText(String(text)).width>right-left)g.font=font(--size,weight);
 g.fillStyle=fill;g.textAlign=align;
 g.fillText(fitBoardText(g,text,right-left),align==='right'?right:left,y);
}
function panelMark(g,x,y,r,accent){
 // Engraved compass rose, drawn once into the shared standings canvas.
 g.save();g.translate(x,y);
 const rim=g.createLinearGradient(-r,-r,r,r);
 rim.addColorStop(0,'#7e5434');rim.addColorStop(.24,'#ebc98b');
 rim.addColorStop(.49,'#fff1bf');rim.addColorStop(.7,'#9e6e40');rim.addColorStop(1,'#e1b972');
 g.fillStyle='#10222c';g.strokeStyle=rim;g.lineWidth=3;
 g.beginPath();g.arc(0,0,r,0,7);g.fill();g.stroke();
 g.lineWidth=1;g.beginPath();g.arc(0,0,r*.79,0,7);g.stroke();
 for(let i=0;i<8;i++){
  g.save();g.rotate(i*Math.PI/4);
  const h=r*(i%2?.53:.69),w=r*.13;
  g.fillStyle=rim;g.beginPath();g.moveTo(0,-h);g.lineTo(w,0);g.lineTo(0,.11*r);g.closePath();g.fill();
  g.fillStyle=i%2?accent:'#ab8556';g.beginPath();g.moveTo(0,-h);g.lineTo(-w,0);g.lineTo(0,.11*r);g.closePath();g.fill();
  g.restore();
 }
 g.fillStyle='#f5d79a';g.beginPath();g.arc(0,0,r*.09,0,7);g.fill();g.restore();
}
function corner(g,x,y,sx,sy){
 g.save();g.translate(x,y);g.scale(sx,sy);
 g.strokeStyle='#d1ac75';g.lineWidth=2;
 g.beginPath();g.moveTo(1,30);g.lineTo(1,1);g.lineTo(30,1);g.stroke();
 g.strokeStyle='#8e6c48';g.beginPath();g.moveTo(5,24);g.quadraticCurveTo(9,8,24,5);g.stroke();
 g.fillStyle='#e9c68b';g.beginPath();g.moveTo(9,4);g.lineTo(14,9);g.lineTo(9,14);g.lineTo(4,9);g.closePath();g.fill();
 g.restore();
}
function titleRibs(g,W){
 const plate=g.createLinearGradient(0,18,0,128);
 plate.addColorStop(0,'#172631');plate.addColorStop(.46,'#314555');plate.addColorStop(.78,'#192e39');plate.addColorStop(1,'#13232d');
 g.fillStyle=plate;g.fillRect(23,23,W-46,100);
 const shine=g.createRadialGradient(W*.5,42,15,W*.5,41,500);
 shine.addColorStop(0,'#c0974a3b');shine.addColorStop(.68,'#b7874130');shine.addColorStop(1,'#b7874100');
 g.fillStyle=shine;g.fillRect(24,24,W-48,98);
 g.strokeStyle='#a17a50';g.lineWidth=1;g.strokeRect(23.5,23.5,W-47,98);
 for(const d of [-1,1]){
  const x=W/2+d*515;
  panelMark(g,x,73,36,'#658982');
  const toward=x+d*50,end=x+d*171;
  g.strokeStyle='#b58655';g.lineWidth=2;g.beginPath();g.moveTo(toward,73);g.lineTo(end,73);g.stroke();
  g.strokeStyle='#705738';g.lineWidth=1;g.beginPath();g.moveTo(toward,80);g.lineTo(end-d*16,80);g.stroke();
 }
}
function pane(g,b,snapshot,x){
 g.save();g.translate(x,0);g.beginPath();g.rect(0,136,paneW,710);g.clip();
 g.fillStyle='#15222b';g.fillRect(0,136,paneW,710);
 g.strokeStyle=b.col;g.lineWidth=2;g.strokeRect(1,137,paneW-2,708);
 const border=g.createLinearGradient(0,0,paneW,0);
 border.addColorStop(0,b.col);border.addColorStop(.5,'#d9b477');border.addColorStop(1,b.col);
 g.fillStyle=border;g.fillRect(0,136,paneW,5);
 g.fillStyle='#e9be7d';g.fillRect(13,147,4,4);g.fillRect(paneW-17,147,4,4);
 g.font='bold 30px Georgia, serif';g.textAlign='center';g.fillStyle='#f1d7aa';g.fillText(b.title,paneW/2,174,paneW-16);
 g.font=font(16,700);g.fillStyle='#c4d0d2';g.fillText(b.caption,paneW/2,206,paneW-16);
 const cells=cols[b.unit];
 g.fillStyle='#263640';g.fillRect(4,227,paneW-8,34);
 cells.forEach((c,i)=>cell(g,c[0],c,244,15,750,'#e5ca9d',i>=2?'right':'left'));
 const rows=snapshot?.err?[]:(snapshot?.rows||[]).slice(0,BOARD_MAX_ROWS);
 for(let k=0;k<rows.length;k++){
  const r=rows[k],y=288+55*k;
  g.fillStyle=k===0?'#2e3538':k%2?'#1b2a35':'#14232d';
  g.fillRect(4,y-26,paneW-8,52);
  if(k<3){
   const tint=g.createLinearGradient(4,0,paneW-4,0),mark=medals[k];
   tint.addColorStop(0,mark+'3b');tint.addColorStop(.24,mark+'20');tint.addColorStop(.79,mark+'0d');tint.addColorStop(1,mark+'20');
   g.fillStyle=tint;g.fillRect(4,y-26,paneW-8,52);
   g.fillStyle=mark;g.fillRect(4,y-23,3,46);
   g.fillStyle=mark+'40';g.fillRect(11,y-16,24,32);
   g.strokeStyle=mark+'9e';g.lineWidth=1;g.strokeRect(11.5,y-15.5,23,31);
  }
  cell(g,String(r.rank??k+1),cells[0],y,20,750,medals[k]||'#bdcbd0');
  if(b.unit==='xp'){
   cell(g,r.name,cells[1],y,21,700,'#f4eee0');
   cell(g,split(r.level,/^Lvl /),cells[2],y,17,680,'#d8e7e9','right',true);
   cell(g,split(r.kills,/ kills$/),cells[3],y,19,650,'#d6e4e8','right',true);
   cell(g,split(r.kd,/^K\/D /),cells[4],y,18,650,'#d6e4e8','right',true);
   cell(g,split(r.xp,/ XP$/),cells[5],y,21,760,'#efd39c','right',true);
  }else if(b.unit==='pvp'){
   cell(g,r.name,cells[1],y,22,700,'#f4eee0');
   cell(g,r.deaths,cells[2],y,20,650,'#d6e4e8','right',true);
   cell(g,r.kd,cells[3],y,21,650,'#d6e4e8','right',true);
   cell(g,r.kills,cells[4],y,25,760,'#efd39c','right',true);
  }else{
   cell(g,r.name,cells[1],r.sub?y-7:y,24,700,'#f4eee0');
   if(r.sub)cell(g,r.sub,cells[1],y+14,13,600,'#acc0c9');
   cell(g,r.v,cells[2],y,25,760,'#efd39c','right',true);
  }
 }
 if(!rows.length){
  const label=!snapshot?'Loading standings…':snapshot.err?'Standings temporarily unavailable':
    b.unit==='xp'?CAPTAIN_BOARD_EMPTY:b.unit==='pvp'?'No confirmed PvP results yet.':'No scores yet. Take the top spot!';
  g.font=font(20,650);g.fillStyle='#e2cfad';g.textAlign='center';g.fillText(label,paneW/2,532,paneW-24);
 }
 g.restore();
}
export function drawPlazaBoard(g,previews){
 g.save();
 const W=BOARD_W,H=BOARD_H;
 const slate=g.createLinearGradient(0,0,0,H);
 slate.addColorStop(0,'#2a3840');slate.addColorStop(.18,'#182731');slate.addColorStop(1,'#0c151c');
 g.fillStyle=slate;g.fillRect(0,0,W,H);
 g.strokeStyle='#ac9269';g.lineWidth=4;g.strokeRect(8,8,W-16,H-16);
 g.strokeStyle='#4e4a3e';g.lineWidth=1;g.strokeRect(16,16,W-32,H-32);
 titleRibs(g,W);
 for(const x of [27,W-27])for(const y of [28,H-28])corner(g,x,y,x<W/2?1:-1,y<H/2?1:-1);
 g.font='bold 64px Georgia, serif';g.textAlign='center';g.textBaseline='middle';
 const brass=g.createLinearGradient(0,46,0,97);
 brass.addColorStop(0,'#ffedbd');brass.addColorStop(.49,'#fff4d0');brass.addColorStop(1,'#e3b574');
 g.fillStyle='#0b1520';g.fillText(KING_OF_THE_HILL_TITLE,W/2+1,75,W-116);
 g.fillStyle=brass;g.fillText(KING_OF_THE_HILL_TITLE,W/2,73,W-116);
 PHYSICAL_BOARDS.forEach((b,i)=>pane(g,b,previews.get(b.id),20+i*502));
 g.fillStyle='#897657';g.fillRect(26,861,W-52,1);
 g.font=font(21,650);g.fillStyle='#c8d5d8';g.textAlign='center';
 g.fillText('Interact to see full standings or join a match',W/2,889);
 g.restore();
}
