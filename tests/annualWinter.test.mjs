import test from 'node:test';import assert from 'node:assert/strict';import './helpers/threeRegister.mjs';
globalThis.location={hostname:'localhost',search:'?coast=1',href:'http://localhost/?coast=1'};
const {seasonalSnowAt,applyWeather,applyEnv,envStep,stormActive,DEFAULT_ENV}=await import('../js/adminWorld.js');
const utc=s=>Date.parse(s);
test('winter default Dec 1–26 inclusive, shared Eastern midnight, every year',()=>{
 for(const y of [2026,2027,2028,2040]){
  assert.equal(seasonalSnowAt(utc(y+'-12-01T04:59:59.999Z')),false);
  assert.equal(seasonalSnowAt(utc(y+'-12-01T05:00:00.000Z')),true);
  assert.equal(seasonalSnowAt(utc(y+'-12-26T22:59:59.999Z')),true);
  assert.equal(seasonalSnowAt(utc(y+'-12-27T04:59:59.999Z')),true);
  assert.equal(seasonalSnowAt(utc(y+'-12-27T05:00:00.000Z')),false);
  assert.equal(seasonalSnowAt(utc((y+1)+'-01-01T00:00:00.000Z')),false);
 }
});
test('annual auto default is visual snow, real weather overrides still win',()=>{
 const winter=utc('2026-12-23T09:00Z'),summer=utc('2027-07-01T12:00Z');
 const game={mode:'pvp',storm:0};
 assert.deepEqual(applyWeather(DEFAULT_ENV,game,winter),{snow:true,storm:.275,seasonal:true});
 assert.equal(game.snow,true);assert.equal(game.stormOverride,.275);
 const clear=envStep(DEFAULT_ENV,{k:'stormPreset',id:'clear'},winter);applyWeather(clear,game,winter);
 assert.equal(game.snow,false);assert.equal(game.stormOverride,0);
 const squall=envStep(clear,{k:'stormPreset',id:'squall'},winter);applyWeather(squall,game,winter);
 assert.equal(game.snow,false);assert.equal(game.stormOverride,.42);
 const auto=envStep(squall,{k:'stormPreset',id:'auto'},winter);assert.equal(auto.storm,null);assert.equal(stormActive(auto),'auto');
 applyWeather(auto,game,winter);assert.equal(game.snow,true);
 const time=envStep(auto,{k:'time',id:'sunset'},winter);assert.equal(time.storm,null,'time edits do not turn calendar into persisted override');
 applyWeather(time,game,summer);assert.equal(game.snow,false);assert.equal(game.stormOverride,null);
 const snow=envStep(auto,{k:'stormPreset',id:'snow'},summer);applyWeather(snow,game,summer);assert.equal(game.snow,true);
});
test('same automatic season preserves Storm Hunt and daily storm dynamics, including mode transition',()=>{
 const now=utc('2026-12-23T09:00Z'),game={mode:'pvp',storm:0};
 applyEnv(DEFAULT_ENV,null,game,now);assert.equal(game.stormOverride,.275);
 for(const mode of ['daily',null]){game.mode=mode;game.storm=.9;applyWeather(DEFAULT_ENV,game,now);assert.equal(game.snow,true);assert.equal(game.stormOverride,null);assert.equal(game.storm,.9);}
 game.mode='pvp';applyWeather(DEFAULT_ENV,game,now);assert.equal(game.stormOverride,.275);
 applyWeather(DEFAULT_ENV,game,utc('2026-12-27T05:00:00Z'));assert.equal(game.snow,false);assert.equal(game.stormOverride,null);
});
