import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const pvp=readFileSync(new URL('../js/pvp.js',import.meta.url),'utf8');
const code=pvp.slice(pvp.indexOf('  let boardSnapshot;'),pvp.indexOf('  function renderMenu() {'));
function fixture(){
 let live=[],myId='me',hostId='me',name='Captain',scoreK=50,scoreD=10;
 const me={kills:0,deaths:0,gold:400}, mk=()=>({writes:0,_h:'',header:null,get firstElementChild(){return this.header;},set innerHTML(v){this._h=v;this.header={};this.writes++;},get innerHTML(){return this._h;}});
 let board=mk();
 const init=new Function('f',`let myId='me',hostId='me',name='Captain';
 const $=()=>f.board(),livePeers=()=>f.live(),boardK=()=>f.K(),boardD=()=>f.D(),me=f.me;
 const esc=x=>x.replaceAll('<','&lt;'),formatGoldAmount=n=>''+n,kd=(k,d)=>d?(k/d).toFixed(2):''+k;
 ${code}
 return {renderBoard,setIds:(m,h)=>{myId=m;hostId=h},localName:v=>{name=v}};`);
 const out=init({board:()=>board,live:()=>live,K:()=>scoreK,D:()=>scoreD,me});
 return {...out, setRows:r=>{live=r},board:()=>board,clear:()=>{board.header=null;board._h='';},replace:()=>{board=mk();},K:k=>{scoreK=k;},D:d=>{scoreD=d;},me};
}
test('unchanged active roster keeps real row identity through packet-only updates',()=>{
 const t=fixture(), pe=Array.from({length:14},(_,i)=>({id:'p'+i,name:'Pirate '+i,k:0,d:0,g:2,K:i,D:1}));
 for(const [i,n] of [1,8,14].entries()){
   t.setRows(pe.slice(0,n)); t.renderBoard(); const stable=t.board().firstElementChild;
   for(let j=0;j<20;j++){pe[0].st={x:j,y:j/100};pe[0].skin='midnight';t.renderBoard();}
   assert.equal(t.board().writes,i+1);assert.equal(t.board().firstElementChild,stable);
 }
});
test('every visible and ordering dependency refreshes, including clearing and replacing the table',()=>{
 const t=fixture(), a={id:'a',name:'<A>',k:0,d:0,g:2,bK:12,K:1,D:1}, b={id:'b',name:'B',k:0,d:0,g:2,K:4,D:2};
 t.setRows([a,b]);t.renderBoard();assert.match(t.board().innerHTML,/&lt;A/);assert.match(t.board().innerHTML,/lifetime 12 kills/);
 a.K=33;t.renderBoard();assert.equal(t.board().writes,1);
 const check=(fn)=>{const n=t.board().writes;fn();t.renderBoard();assert.equal(t.board().writes,n+1);};
 check(()=>{a.bK=20;});check(()=>{a.bD=3;});check(()=>{a.g=25;});check(()=>{a.name='A2';});
 check(()=>{t.setRows([b,a]);});assert.ok(t.board().innerHTML.indexOf('>B<')<t.board().innerHTML.indexOf('>A2<'));
 check(()=>{a.k=2;});assert.ok(t.board().innerHTML.indexOf('>A2<')<t.board().innerHTML.indexOf('>B<'));
 check(()=>{a.d=4;});check(()=>t.setIds('a','b'));assert.match(t.board().innerHTML,/>B <i class="muted">host/);
 check(()=>t.localName('New captain'));check(()=>t.K(99));check(()=>t.D(99));check(()=>{t.me.gold=123;});
 check(()=>t.clear()); t.replace();t.renderBoard();assert.equal(t.board().writes,1);
 check(()=>t.setRows([a]));
});
