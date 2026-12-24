// Loading-cover only: move shader reflection / first texture uploads out of walking.
// Uses the actual scene lights/environment; never changes art, exposure or visibility.
const reflected = new WeakMap();
const pause = () => new Promise(resolve => setTimeout(resolve, 0));
export async function warmBuildingGPU({renderer,scene,camera,roots=[],textures=[],collectTextures=false,timeoutMs=15000}) {
 const started=performance.now(),report={programs:0,textures:0,ms:0};
 if(!renderer||renderer.getContext?.().isContextLost?.())return report;
 let seen=reflected.get(renderer);if(!seen){seen=new WeakSet();reflected.set(renderer,seen);}
 const unique=[...new Set(roots.filter(Boolean))], maps=new Set(textures.filter(Boolean));
 for(const root of unique){root.updateWorldMatrix?.(true,true);
  if(renderer.compileAsync){let timer;const ready=await Promise.race([Promise.resolve().then(()=>renderer.compileAsync(root,camera,scene)).then(()=>true),new Promise(resolve=>{timer=setTimeout(()=>resolve(false),timeoutMs);})]).finally(()=>clearTimeout(timer));
   if(!ready){report.timedOut=true;report.ms=Math.round(performance.now()-started);return report;}
  }else renderer.compile?.(root,camera,scene);
  if(renderer.getContext?.().isContextLost?.())break;
  // r165 defers ACTIVE_UNIFORMS/attributes reflection until first use, even after
  // compile(). Force its cached reflection while the harbor loading cover is up.
  for(const p of renderer.info?.programs||[]){if(seen.has(p))continue;p.getUniforms?.();p.getAttributes?.();seen.add(p);report.programs++;}
  if(collectTextures)root.traverse?.(o=>{for(const m of [].concat(o.material||[]))for(const k of Object.keys(m))if(m[k]?.isTexture&&!m[k].isRenderTargetTexture)maps.add(m[k]);});
  await pause();
 }
 for(const t of maps){if(renderer.getContext?.().isContextLost?.())break;const im=t.image;if(!im||(!(im.width&&im.height)&&!t.mipmaps?.length))continue;
  renderer.initTexture?.(t);report.textures++;await pause();
 }
 report.ms=Math.round(performance.now()-started);return report;
}

// Optional harbor art arrives in independent batches. Submit at most one new
// batch after a draw and keep its existing fallback until the driver is ready.
// Never call compile() from a render hook: Three uses a shared render state.
// A batch must ask again each frame, so disposed or hidden art cannot pile up.
export function createHarborReveal(renderer,scene,camera,protectedFrame,pierViews=[]){
  const submitted=new WeakMap(),shown=new WeakSet();
  const primed=[];
  let candidate=null,fence=null;
  // Without parallel shader status, wait for the submitted command buffer
  // before polling or starting another batch. Zero timeout never waits on GPU.
  function draining(){
    if(!fence)return false;
    const {gl,sync}=fence;
    try {
      // Some WebGL drivers report timeouts for many frames even after work
      // completes. Never let one such fence hold up the entire waterfront.
      if(fence.draws++<4&&gl.clientWaitSync(sync,0,0)===gl.TIMEOUT_EXPIRED)return true;
      gl.deleteSync(sync);
    }catch{}
    fence=null;
    return false;
  }
  function allow(root,key=root){
    if(shown.has(key))return true;
    if(protectedFrame())return false;
    if(!renderer?.compile||renderer.xr?.isPresenting)return true;
    const job=submitted.get(key);
    if(!job){
      candidate??={root,key};
      return false;
    }
    // r165's compileAsync timer assumes each material survives until its
    // program finishes. Seasonal groups and ship gear can disappear mid-job.
    // Poll only while still requested. Fall back to normal draws on failure.
    if(fence?.job===job)return false;
    if(job.checks++<60){
      try{
        for(const material of job.materials){
          if(renderer.properties?.get(material)?.currentProgram?.isReady?.()===false)return false;
        }
      }catch{}
    }
    submitted.delete(key);
    shown.add(key);
    return true;
  }
  function prime(view){
    let p=view;
    while(p&&p!==scene)p=p.parent;
    if(!p)return;
    try{
      if(renderer.properties?.get(view.material)?.currentProgram)return;
      renderer.compile(view,camera,scene);
      const program=renderer.properties?.get(view.material)?.currentProgram;
      if(!program?.isReady)return;
      if(renderer.extensions?.has?.('KHR_parallel_shader_compile')){
        primed.push({view,program,tries:0});
      }else{
        // On WebGL2 without parallel status, use a completion marker.
        // Never wait synchronously for the driver on the input path.
        const gl=renderer.getContext?.();
        const sync=gl?.clientWaitSync&&gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
        if(sync){primed.push({view,program,tries:0,gl,sync});gl.flush?.();}
      }
    }catch{}
  }
  // Three still queries the GPU for uniforms on the very first real draw.
  // Only do that early when the driver can confirm readiness without waiting.
  function reflectOne(){
    const item=primed.shift(),{view,program,gl,sync}=item;
    let pending=false;
    try{
      if(renderer.properties?.get(view.material)?.currentProgram!==program)return;
      const status=sync?gl.clientWaitSync(sync,0,0):null;
      if(sync&&status===gl.WAIT_FAILED)return;
      if(sync?status===gl.TIMEOUT_EXPIRED:!program.isReady()){
        if(++item.tries<60){pending=true;primed.push(item);}
        return;
      }
      program.getUniforms?.();
      program.getAttributes?.();
    }catch{}finally{
      if(sync&&!pending)gl.deleteSync(sync);
    }
  }
  function afterDraw(){
    const next=candidate;
    candidate=null;
    if(draining()||(!next&&!pierViews.length&&!primed.length)||protectedFrame()||!renderer?.compile||
        renderer.xr?.isPresenting||renderer.getContext?.()?.isContextLost?.())return;
    if(primed.length)reflectOne();
    // Only idle draws warm first-use shaders. Foam and droplets form one
    // small pair and are needed together on the first splash.
    if(!next){
      if(!pierViews.length)return;
      const view=pierViews.pop();
      if(Array.isArray(view))view.forEach(prime);
      else prime(view);
      return;
    }
    const root=next.root;
    let p=root;
    while(p&&p!==scene)p=p.parent;
    if(!p)return;
    const {key}=next;
    try{
      const job={materials:renderer.compile(root,camera,scene)||[],checks:0};
      submitted.set(key,job);
      const gl=renderer.getContext?.();
      if(gl?.fenceSync&&gl.clientWaitSync&&!renderer.extensions?.has?.('KHR_parallel_shader_compile')){
        const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
        if(sync){
          fence={gl,sync,job,draws:0};
          gl.flush?.();
        }
      }
    }catch{shown.add(key);}
  }
  return {allow,afterDraw};
}
