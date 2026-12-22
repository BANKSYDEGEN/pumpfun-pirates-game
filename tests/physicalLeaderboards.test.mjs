import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {BOARD_H,BOARD_W,BOARD_MAX_ROWS,PHYSICAL_BOARDS,drawPlazaBoard,fitBoardText} from '../js/plazaBoardArt.js';
import {captainBoard} from '../js/captainBoard.js';
function dummy(){
 const labels=[],stack=[];let offset=0;const g={
  save(){stack.push(offset);},restore(){offset=stack.pop();},translate(x){offset+=x;},beginPath(){},rect(){},clip(){},fillRect(){},strokeRect(){},arc(){},fill(){},stroke(){},moveTo(){},lineTo(){},closePath(){},rotate(){},scale(){},quadraticCurveTo(){},
  createLinearGradient(){return {addColorStop(){}};},createRadialGradient(){return {addColorStop(){}};},
  measureText(s){return {width:Array.from(s).length*(+(this.font?.match(/(\d+)px/)?.[1]||16))*.58};},
  fillText(s,x,y){const w=this.measureText(s).width;labels.push({s,x:x+offset,y,w,align:this.textAlign,pane:offset});}
 };
 return {g,labels};
}
const raw=Array.from({length:11},(_,i)=>({rank:i+1,name:'VeryLongCaptainName'+i,level:50,prestige:19,kills:99123,kd:18.92,lifetimeXp:51432122-i}));
const ranks=()=>new Map([
 ['xp',{rows:captainBoard({ok:true,enabled:true,board:raw})}],
 ['waves',{rows:raw.map(()=>({name:'Morrow',sub:'1ABC…2XYZ',v:'5,000'}))}],
 ['arena',{rows:raw.map((p,i)=>({rank:i+1,name:p.name,deaths:'67',kills:'110',kd:'1.64'}))}],
]);
test('all three boards visible together with ten disjoint rows each and distinct stat columns',()=>{
 const {g,labels}=dummy();
 drawPlazaBoard(g,ranks());
 assert.equal(labels[0].s,'KING OF THE HILL');
 for(const b of PHYSICAL_BOARDS)assert.ok(labels.some(r=>r.s===b.title));
 assert.ok(labels.some(r=>r.s==='CONFIRMED PVP KILLS · ARENA + HARBOR'));
 const left=r=>r.x-(r.align==='right'?r.w:0),right=r=>r.x+(r.align==='left'?r.w:0);
 for(const [j,size] of [6,2,5].entries()) for(let n=0;n<BOARD_MAX_ROWS;n++){
  const row=labels.filter(r=>r.y===288+n*55&&r.pane===20+j*502);
  assert.equal(row.length,size);
  for(let i=1;i<row.length;i++)assert.ok(right(row[i-1])<left(row[i]),JSON.stringify(row));
  assert.equal(row[0].s,String(n+1));
 }
 assert.ok(!labels.some(r=>r.s==='11'));
 assert.ok(labels.every(r=>r.x>=0&&r.x<=BOARD_W&&r.y<BOARD_H));
});
test('one board may be offline while the other two retain rankings',()=>{
 const {g,labels}=dummy(),r=ranks();
 r.set('arena',{rows:null,err:true});drawPlazaBoard(g,r);
 assert.ok(labels.some(r=>r.s==='5,000'));assert.ok(labels.some(r=>r.s==='51,432,122'));
 assert.ok(labels.some(r=>r.s==='Standings temporarily unavailable'&&r.pane===1024));
 assert.equal(fitBoardText(g,'🦜🦜🦜',25),'🦜…');
});
test('combined plaque does not add a walkway collider or replace the existing game authorities',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 const coast=read('js/island/coast.js'),foot=read('js/island/foot.js'),layout=read('js/dock/layout.js'),plaza=read('js/dock/plaza.js');
 const spots=coast.slice(coast.indexOf('export const PLAZA_POIS'),coast.indexOf('export const boardApproach'));
 assert.doesNotMatch(spots,/id: 'waves'/);
 assert.match(spots,/lx: _coliBoards \? 14\.82 : 22/);
 assert.match(foot,/if\(!P\.arena\.wall\)\{\s*const \[x,z\]=T\(P\.arena\.lx,P\.arena\.lz\);addBox/);
 assert.match(layout,/P\('arena','arena',standingPoint/);assert.doesNotMatch(layout,/P\('waves'/);
 assert.match(plaza,/readPlayerProgress\(\{board:true\}\)/);
 assert.match(plaza,/leaderboard\.getTop\(n,'all'\)/);
 assert.match(plaza,/fetchKillsTop\('all'\)/);
 assert.match(plaza,/ctx.openArena:ctx.startWaves/);
 assert.doesNotMatch(plaza,/data-rank-tab|nextBoardId|ROTATE_MS/);
});
