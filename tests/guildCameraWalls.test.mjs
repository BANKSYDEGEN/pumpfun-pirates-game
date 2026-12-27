import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {GUILD_SITES,activeGuild,guildPoint} from '../js/island/guildSites.js';
import {t2w,w2t,fromHarbor,toHarbor} from '../js/island/coast.js';
import {createIndoorWalls,guildCameraBoxes} from '../js/dock/indoorWalls.js';
const guilds=GUILD_SITES.filter(s=>activeGuild(s)&&s.style!=null);
const clip=createIndoorWalls({toF:fromHarbor,kit:()=>null});
const local=(s,p)=>{const [lx,lz]=w2t(...fromHarbor(p.x,p.z)),x=lx-s.lx,z=lz-s.lz,c=Math.cos(s.yaw),sn=Math.sin(s.yaw);return [x*c-z*sn,p.y-s.y,x*sn+z*c];};
const point=(s,x,y,z)=>{const [a,b]=toHarbor(...t2w(...guildPoint(s,x,z)));return new T.Vector3(a,s.y+y,b)};
const cast=(s,a,b)=>{const p=point(s,...a),q=point(s,...b);clip(q,p.x,p.y,p.z);return local(s,q)};
test('all seven loaded guild shops keep camera inside structural shell, not open street portals',()=>{
 assert.equal(guilds.length,7);
 for(const s of guilds){
   const hw=s.w/2-.018,hd=s.d/2;
   assert.ok(cast(s,[0,1.5,0],[hw+12,3,0])[0]<hw-.5,s.id+' east');
   assert.ok(cast(s,[0,1.5,0],[-hw-12,3,0])[0]>-hw+.5,s.id+' west');
   assert.ok(cast(s,[0,1.5,0],[0,3,-hd-12])[2]>-hd+.5,s.id+' back');
   assert.ok(cast(s,[0,1.5,0],[0,15,0])[1]<4.65,s.id+' ceiling');
   const p=s.dx;
   const a=cast(s,[p,1.5+s.grade*p,hd-1],[p,1.5+s.grade*p,hd+.7]);
   assert.ok(a[2]>hd+.6,s.id+' doorway');
 }
});
test('swept near-plane corner safety for seven guilds at three zoom presets',()=>{
 const camera=new T.PerspectiveCamera(55,16/9,.5,9000);
 let count=0;
 for(const s of guilds){
   const box=guildCameraBoxes(s),hw=s.w/2-.018,hd=s.d/2;
   const inside=([x,y,z])=>box.some(q=>x>q[0]+1e-4&&x<q[1]-1e-4&&y>q[2]+1e-4&&y<q[3]-1e-4&&z>q[4]+1e-4&&z<q[5]-1e-4);
   for(const [x,z] of [[hw-1,0],[-hw+1,0],[0,-hd+1],[s.dx,hd-1],[0,0]]){
     const y=1.5+s.grade*x,a=point(s,x,y,z);
     assert.ok(!inside(local(s,a)));
     for(let i=0;i<36;i++)for(const pitch of [-.35,.28,.8,1.1])for(const d of [3.8,7,12.8]){
       count++;const ang=i*Math.PI/18,q=point(s,x+d*Math.sin(ang)*Math.cos(pitch),y+.2+d*Math.sin(pitch),z+d*Math.cos(ang)*Math.cos(pitch));
       clip(q,a.x,a.y,a.z);camera.position.copy(q);camera.lookAt(a);camera.updateMatrixWorld(true);camera.near=.5;
       camera.near=clip.near(camera);camera.updateProjectionMatrix();
       const samples=[[-1,-1],[1,-1],[-1,1],[1,1],[0,0]].map(([x,y])=>local(s,new T.Vector3(x,y,-1).unproject(camera)));
       assert.ok(!inside(local(s,q))&&!samples.some(inside),JSON.stringify({id:s.id,x,z,i,pitch,d,cam:local(s,q),near:camera.near,bad:samples.filter(inside)}));
     }
   }
 }
 assert.equal(count,15120);
});
test('plaza camera near plane stays off ordinary outdoor lens',()=>{
 const R={x:0,z:0,ux:1,uz:0,vx:0,vz:1,hw:2,hd:2,y0:0,ceil:4};
 const c=createIndoorWalls({toF:(x,z)=>[x,z],kit:()=>null,camRooms:[R]});
 const cam=new T.PerspectiveCamera(55,16/9,.5,9000);
 cam.position.set(1.7,1.6,0);assert.ok(c.near(cam)<.3);
 cam.position.set(0,1.6,0);assert.equal(c.near(cam),.5);
 cam.position.set(40,2,40);assert.equal(c.near(cam),.5);
});
