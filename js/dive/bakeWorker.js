import {bake} from './bake.js';
self.onmessage=({data:{q,low}})=>{
 const p=bake(q,low);
 const arrays=[...Object.values(p.staticPart),...Object.values(p.lid),p.tex];
 self.postMessage(p,arrays.map(a=>a.buffer));
};
