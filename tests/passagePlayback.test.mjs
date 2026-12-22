import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const src=readFileSync(new URL('../js/passage.js',import.meta.url),'utf8');

function scene({width=1545,dpr=1,phone=false,net='4g',saveData=false,reduce=false,mp4=true,webm=true}={}){
 let film, event;const media=[];
 const art={appendChild(v){film=v;}};
 const shell={dataset:{},classList:{contains(){return false}},getAttribute(){return 'false'},querySelector(s){return s==='.passage-art'?art:null}};
 const boot={...shell,classList:{contains(){return true}}};
 const matchMedia=q=>({matches:q.includes('reduced-motion')?reduce:phone,addEventListener(){}});
 const doc={getElementById:id=>id==='loading'?boot:shell,hidden:false,
 createElement(){const classes=new Set();const v={src:'',paused:true,readyState:4,
  classList:{add:s=>classes.add(s),remove:s=>classes.delete(s),contains:s=>classes.has(s)},
  canPlayType:t=>t.includes('mp4')?(mp4?'maybe':''):(webm?'probably':''),
  setAttribute(){},removeAttribute(){this.src=''},load(){},remove(){film=null},
  play(){this.paused=false;media.push(this.src);return Promise.resolve()},pause(){this.paused=true}};return v;},
 addEventListener(type,fn){if(type==='pfp:passage')event=fn}};
 const ctx={document:doc,navigator:{connection:{effectiveType:net,saveData}},matchMedia,innerWidth:width,devicePixelRatio:dpr,setTimeout,MutationObserver:class{observe(){}},window:{matchMedia,MutationObserver:true,addEventListener(){}}};
 vm.runInNewContext(src,ctx);
 return {shell,media,film:()=>film,hide:()=>{shell.getAttribute=()=> 'true';event()}};
}
test('desktop chooses the wide film at high pixel density and phone stays compact',()=>{
 for(const [opt,variant] of [[{},'wide'],[{width:900,dpr:2},'wide'],[{phone:true,width:390,dpr:3},'compact'],[{phone:true,width:844,dpr:2},'compact']]){
  const s=scene(opt);assert.equal(s.shell.dataset.passageQuality,variant);assert.equal(s.media[0],'assets/passage/harbor-'+variant+'.mp4');
  const v=s.film();v.onplaying();assert.ok(v.classList.contains('playing'));s.hide();assert.equal(s.film(),null);
 }
});
test('3G plays compact, 2G, Save Data and reduced motion skip video',()=>{
 assert.deepEqual(scene({net:'3g'}).media,['assets/passage/harbor-compact.mp4']);
 for(const opt of [{net:'2g'},{saveData:true},{reduce:true}])assert.equal(scene(opt).media.length,0);
});
test('native codec failure attempts the compact WebM and disposes the video on final failure',()=>{
 const s=scene();const v=s.film();v.onerror();assert.equal(s.media.at(-1),'assets/passage/harbor-compact.webm');v.onerror();assert.equal(s.film(),null);
 const compat=scene({mp4:false});assert.deepEqual(compat.media,['assets/passage/harbor-compact.webm']);
});
