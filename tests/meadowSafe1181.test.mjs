import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./helpers/threeLoader.mjs',import.meta.url);
import {readFileSync} from 'node:fs';
const T=await import('three'), {createMeadow,meadowTier,meadowBlades}=await import('../js/island/meadow.js');
const src=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('shared existing material with seven curved blades, bounded VR / desktop counts, reversible visual only',()=>{
 const mat=new T.MeshToonMaterial({vertexColors:true,side:T.DoubleSide}),root=new T.Group();
 const meadow=createMeadow({root,material:mat,allow:(x,z)=>x>.15,height:(x,z)=>.2*x});
 const m=meadow.mesh,g=m.geometry,w=new T.Vector3(1,0.2,2);
 assert.equal(m.material,mat);assert.equal(g.attributes.position.count,35);assert.equal(g.index.count/3,21);
 assert.equal(meadowTier(true,true,true),0);assert.equal(meadowTier(false,false,true),11);assert.equal(meadowTier(false,true,false),19);
 assert.equal(m.castShadow,false);assert.equal(m.receiveShadow,false);
 let t=0;for(let i=0;i<100;i++)meadow.update(w,t+=.016);
 assert.ok(m.visible&&m.count<=225&&m.count>50);const matrix=new T.Matrix4(),p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3();
 for(let i=0;i<m.count;i++){m.getMatrixAt(i,matrix);matrix.decompose(p,q,s);assert.ok(p.x>.15&&Math.abs(p.y-(p.x*.2-.018))<1e-5);}
 const old=m.instanceMatrix.array.slice();for(let i=0;i<100;i++)meadow.update(w,t+=.016,{storm:1,winter:true});
 assert.notDeepEqual(m.instanceMatrix.array,old);
 for(let i=0;i<100;i++)meadow.update(w,t+=.016,{},1,true);assert.ok(m.count>0&&m.count<=121);
 meadow.hide();assert.equal(m.count,0);assert.equal(m.visible,false);
 meadow.dispose();assert.ok(!root.children.length);assert.equal(mat.isMaterial,true);
});
test('opt-in controls and no custom shader, no load before eligible land/warmed program',()=>{
 const foot=src('js/island/foot.js'),main=src('js/main.js'),world=src('js/dock/index.js'),meadow=src('js/island/meadow.js');
 assert.match(src('js/phoneMode.js'),/meadow: false/);
 assert.match(main,/meadowSupported=!isMobile&&quality!=='low'/);
 assert.match(main,/DYNAMIC GRASS/);assert.match(main,/pfp_meadow_opt_in/);
 assert.match(foot,/meadowEligible<3/);assert.match(foot,/meadowWarmXR/);
 assert.match(foot,/material:imFlow\.material/);assert.doesNotMatch(meadow,/ShaderMaterial|vertexShader|onBeforeCompile|fragmentShader/);
 assert.match(world,/if\(!meadowWalker\)world\.foot\?\.hideMeadow/);
 assert.match(src('sw.js'),/js\/island\/meadow.js/);
});
test('exact startup preference block defaults off and restores only explicit opted-in eligible devices',()=>{
 const main=src('js/main.js'),start=main.indexOf('const meadowSupported='),end=main.indexOf('const FXQ',start);assert.ok(start>=0&&end>start);
 const load=new Function('isMobile','quality','gfxFlags','location','localStorage',main.slice(start,end)+'\nreturn gfxFlags.meadow');
 function flag({mobile=false,quality='high',compact=false,search='',value=null,blocked=false}={}){
   return load(mobile,quality,{compact,meadow:false},{search},{getItem:key=>{assert.equal(key,'pfp_meadow_opt_in');if(blocked)throw Error('blocked');return value;}});
 }
 assert.equal(flag(),false);assert.equal(flag({value:'0'}),false);assert.equal(flag({value:'1'}),true);
 assert.equal(flag({search:'?meadow=1'}),true);assert.equal(flag({search:'?nature=0&meadow=1',value:'1'}),false);
 assert.equal(flag({mobile:true,value:'1'}),false);assert.equal(flag({quality:'low',value:'1'}),false);assert.equal(flag({compact:true,value:'1'}),false);
 assert.equal(flag({blocked:true}),false);assert.match(main,/localStorage\.setItem\(MEADOW_KEY,'1'\):localStorage\.removeItem\(MEADOW_KEY\)/);
});
