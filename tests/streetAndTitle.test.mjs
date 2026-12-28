import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import './helpers/threeRegister.mjs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('gold menu controls keep their artwork through repeated audio notifications',()=>{
  const html=read('index.html'), main=read('js/main.js');
  for(const id of ['btn-faq','btn-ctl-title','btn-sound-title']){
    const button=html.split('<button id="'+id+'"')[1].split('</button>')[0];
    assert.match(button,/aria-label="[^"]+"/);
    assert.match(button,/<svg class="title-glyph"[^>]*stroke="currentColor"[^>]*aria-hidden="true"/);
    assert.doesNotMatch(button,/[🔊🔇⌨]/u);
  }
  const start=main.indexOf('function paintTitleSound(');
  const end=main.indexOf('onBindsChange(',start);
  assert.ok(start>0 && end>start);
  assert.ok(main.includes('paintTitleSound(a.muted)'));
  const attrs={}, button={classList:{toggle(){}},setAttribute:(k,v)=>{attrs[k]=v;},
    set textContent(v){assert.fail('lost icon')},set innerHTML(v){assert.fail('lost icon')}};
  for(const muted of [false,true,true,false]){
    const paint=vm.runInNewContext(main.slice(start,end)+';paintTitleSound', {
      $:()=>button,binds:()=>['','KeyT'],keyName:key=>key.slice(3)
    });
    paint(muted);
    assert.ok(button.title.endsWith(', T)'));
    assert.equal(attrs['aria-pressed'],String(muted));
    assert.equal(attrs['aria-label'],muted?'Unmute sound':'Mute sound');
  }
});

test('every shop keeps its lamp coordinates on front, side and distant surfaces',async()=>{
  const {GUILD_SITES}=await import('../js/island/guildSites.js');
  const {beginGuildFacade,buildGuildHall}=await import('../js/island/guildFinish.js');
  for(const site of GUILD_SITES){
    const parts=[beginGuildFacade(site,false).step(Infinity).frontage,buildGuildHall(site,true,true)];
    for(const group of parts){
      const lamp=group.children[0].geometry.attributes.aLamp;
      assert.equal(lamp.itemSize,4);
      assert.ok(lamp.normalized);
      const bytes=lamp.array;
      for(let i=0;i<bytes.length;i+=4){
        if(site.style==null){assert.equal(bytes[i+3],0);continue;}
        assert.ok(Math.abs((bytes[i+1]-128)/16-site.dx)<.032,site.id);
        assert.ok(Math.abs(bytes[i+2]/16-site.d/2)<.032,site.id);
        assert.ok(Math.abs(bytes[i+3]/32-site.door/2-.414)<.016,site.id);
      }
    }
  }
});

test('both house detail levels keep wall light aligned with the porch lantern before batching',async()=>{
  const {hillHouse,houseGeometry}=await import('../js/island/townHouses.js');
  for(const id of ['L6','R6','R7','R12']){
    const home=hillHouse(id);
    for(const low of [false,true]){
      const {position:p,uv}=houseGeometry(home,low).attributes;
      const x=home.du+Math.sign(-home.du||1)*(home.doorW/2+.64),y=home.du*home.slope+2.26;
      let wall=0,lights=0;
      for(let i=0;i<uv.count;i++){
        const code=uv.getY(i)-2;
        if(uv.getY(i)<-1)lights++;
        if(code<0)continue;
        assert.ok(p.getZ(i)>=home.d/2-.031);
        assert.ok(Math.abs((Math.floor(code/1024)-512)/32+x-p.getX(i))<.016);
        assert.ok(Math.abs((code%1024-512)/32+y-p.getY(i))<.016);
        wall++;
      }
      assert.ok(wall>0 && lights>0,id);
    }
  }
});
