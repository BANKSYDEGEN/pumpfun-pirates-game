import test from 'node:test';
import assert from 'node:assert/strict';
import { bindSkinChoice, currentFootSkin, footSkinAccess } from '../js/onfoot/skinChoice.js';

const ok = { ok: true, enabled: true };
test('only explicit account ownership can equip special skins; Pilly kills unlock purchase eligibility', () => {
  for (const progress of [null, {}, { ...ok, enabled:false, skeletonUnlocked:true, pillyKills:500 },
    { ...ok, prestige:5, kills:1000, pillyKills:499 }, { ...ok, skeletonUnlocked:1, pillyKills:'500' },
    { ...ok, pillyUnlocked:false, pillyKills:500 }, { ...ok, pillyKills:Infinity }, { ...ok, pillyKills:500.01 }]) {
    const granted = footSkinAccess(progress);
    assert.equal(granted.pirate, true);
    assert.equal(granted.skeleton, false);
    assert.equal(granted.pilly, false);
  }
  assert.equal(footSkinAccess({...ok, skeletonUnlocked:true}).skeleton, true);
  assert.equal(footSkinAccess({...ok, pillyKills:500}).eligible, true);
  assert.equal(footSkinAccess({...ok, pillyKills:500}).pilly, false);
  assert.equal(footSkinAccess({...ok, pillyUnlocked:true}).eligible, true);
  assert.equal(footSkinAccess({...ok, pillyUnlocked:true}).pilly, false);
  assert.equal(footSkinAccess({...ok, pillyCostumeOwned:true}).pilly, true);
  assert.equal(footSkinAccess({...ok, pillyCostumeOwned:'true'}).pilly, false);
});

function panelSetup() {
  const buttons = {};
  for (const name of ['pirate','skeleton','pilly']) {
    const el = new EventTarget(), small = {};
    el.dataset = { footSkin:name };
    el.setAttribute = (k,v) => el[k] = v;
    el.querySelector = () => small;
    el.click = () => el.dispatchEvent(new Event('click'));
    buttons[name] = el;
  }
  const status = {}, panel = {querySelectorAll:() => Object.values(buttons), querySelector:() => status};
  const events = new EventTarget();
  let progress, opened = true;
  const refresh = bindSkinChoice(panel, () => progress, () => opened, events);
  return { ...buttons, status,
    show: value => { progress = value; return refresh(); },
    close: () => opened = false,
    identity: () => events.dispatchEvent(new Event('pfp-xp-identity')),
    recheck: value => { progress = value; events.dispatchEvent(new Event('pfp-xp-refresh')); },
  };
}

test('selection, switching, unavailable Pilly count, and stale replies on logout', async () => {
  const ui = panelSetup();
  await ui.show({...ok, skeletonUnlocked:true});
  assert.equal(ui.pilly.disabled,true);
  assert.match(ui.status.textContent,/verified/);
  ui.pilly.click();
  assert.equal(currentFootSkin(),'pirate');
  ui.skeleton.click();
  assert.equal(currentFootSkin(),'skeleton');
  assert.equal(ui.skeleton['aria-pressed'],'true');
  await ui.show({...ok, skeletonUnlocked:true,pillyKills:500});
  assert.equal(ui.pilly.disabled,true);
  assert.equal(ui.pilly.querySelector('small').textContent,'Purchase required');
  ui.pilly.click();
  assert.equal(currentFootSkin(),'skeleton');
  await ui.show({...ok, skeletonUnlocked:true,pillyKills:500,pillyCostumeOwned:true});
  ui.pilly.click();
  assert.equal(currentFootSkin(),'pilly');
  ui.pirate.click();
  assert.equal(currentFootSkin(),'pirate');
  ui.pilly.click();
  const late = Promise.withResolvers();
  const load = ui.show(late.promise);
  ui.close();
  ui.identity();
  assert.equal(currentFootSkin(),'pirate');
  late.resolve({...ok, skeletonUnlocked:true,pillyKills:800});
  await load;
  ui.skeleton.click();
  ui.pilly.click();
  assert.equal(currentFootSkin(),'pirate');
});

test('revocation and failed refresh restore the base pirate, even while profile is hidden', async () => {
  const ui = panelSetup();
  await ui.show({...ok, skeletonUnlocked:true, pillyKills:160});
  assert.equal(ui.pilly.querySelector('small').textContent,'160 / 500 kills');
  ui.skeleton.click();
  ui.close();
  ui.recheck({...ok, skeletonUnlocked:false});
  await Promise.resolve();
  assert.equal(currentFootSkin(),'pirate');
  await ui.show({...ok, pillyUnlocked:true,pillyCostumeOwned:true});
  ui.pilly.click();
  await ui.show(Promise.reject(new Error('offline')));
  assert.equal(currentFootSkin(),'pirate');
});
