// Pinned real-site bake data from exact v1264 and independently rendered High draft.
// Hash only static/lid arrays and collision metadata; no private account or server data.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {bake} from '../js/dive/bake.js';
import {DEEP_TREASURE_SITES} from '../js/dock/deepTreasure.js';
const bytes=x=>Buffer.from(x.buffer,x.byteOffset,x.byteLength);
function digest(x,full){
 const s=x.staticPart,l=x.lid,h=createHash('sha256');
 h.update(JSON.stringify([x.width,x.solids,s.pos.length,s.color.length,s.idx.length]));
 for(const d of [s.idx,s.reef,l.pos,l.color,l.reef,l.idx])h.update(bytes(d));
 for(let i=0;i<s.pos.length/3;i++)if(s.reef[i*2+1]>=2){
  h.update(bytes(s.pos.subarray(i*3,i*3+3)));h.update(bytes(s.color.subarray(i*3,i*3+3)));
 }
 if(full)for(const d of [s.pos,s.color,x.tex])h.update(bytes(d));
 return h.digest('hex');
}
// Each tuple: complete original Low, original High invariant data, complete rendered High draft.
const reference={
 deep_blackwake:['07f709084ffb68041ebbeb76335e39ff1da4cd871aede301b5e46cb52314f140','2e1e51ac82e0835715f3a19c2cf9072f523803261ab66229eb0e3360b7b81951','78a48d1aaf9138cc1ed6130ae30f77420ad6062674061e6ae563fd70cecaf448'],
 deep_northstar:['9d6d88ef38be3ac62aade3bc1ee691232d18cd2831ac68449bc4c867c2583925','14639e9db57f1cfd54aa1e7b8c8775b68fd6751929b2d5d76366879ca4bf3e21','b11dcf67f50b1d2865c2424f9a0f04a360443fe7cc7dfcbd706cdc2b49a5cc42'],
 deep_siren:['11be024ff66aec25fd01f91a3f76a6ae55552a3f906d795e22255231d1c17507','e6b355b32a7400d75d814e52101cb77eb705921fe693e899871e0f620aaf0c60','748dca281a71488015168817bf502a8973df09e3002ab66269af150ad8fb660a'],
 deep_storm:['4921be7172a05f7d93bd666251cfee9f76857d11b77bae0e0dbeec92b8b9a16b','95b6c9ceef6489319e0867f4c2eeb6acd794bdcbe75ece5fe1573eb49f4559c3','5d1683258016407e5ef7e8cb991edbdaa46491c3a317b7198fb99c6bb30f060d'],
 deep_east:['bd45f0ef0242ab3891c227bc77baefc3ed109dd10ace5c8b27bd6c46f3c659d1','ffb46b17d3988ef27e56ad7df5214fcbf49fb80180179f63f8934d417185a5f0','9a5d5cfabaf78ea6f17ff9ddc1c966d9f136c2f1cd7e4de55e9ab9ee564a4979'],
 deep_crimson:['aaa3338c0c3289eb3d7bb4d947fc8465aa27c6db222e67c72c17620fa4d78dd9','c8e7ef080d04f917e0e5c024f7f1e9458e5ab327e004e5d8642eba62075767f3','ed64f274c001ccb470c99114c9cd389d3be395ccfa5133280b5aa56fb5b2034f'],
 deep_south:['763d49d85ba9ba01269422a2d8e094cebb92d95a86bb031476528275ff75d1a1','74722dd76281bd12236ce098cc17b8870dada238636e00cd5e085b3aca403473','95d30ef3953e92b9ed63ec72d5fa67f17518e36350fb546ebb3e8ae2cc5a1230'],
 deep_golden:['c933581f4a3689c37ea8aa5fa67cc1290b834253205bc4b952b22bf7536719f6','419648ec8dba6ff41911d549f0b8ad4bf043541b5a1b9e91ef893e1774ce7560','0115759725181982e486f7cb9e0609ff22b45c66f2ec6c6c691edc6b41332023']
};
for(const site of DEEP_TREASURE_SITES)test('reef fan tier and physical bake parity '+site.id,()=>{
 const [low,highInvariant,highDraft]=reference[site.id];
 assert.equal(digest(bake(site,true),true),low,'Low is the complete exact v1264 bake');
 const high=bake(site,false);
 assert.equal(digest(high,false),highInvariant,'High indices, bend/kind, collision, all chest/coin and lid data unchanged');
 assert.equal(digest(high,true),highDraft,'High is the exact independently rendered candidate');
});
