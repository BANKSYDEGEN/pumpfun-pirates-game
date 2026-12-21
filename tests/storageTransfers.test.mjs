import test from 'node:test';
import assert from 'node:assert/strict';
import {createStorageSession, expandWeapons, storageRows} from '../js/dock/houseStorage.js';
import {canAcceptItem} from '../js/inventory/backpackCap.js';

const gun = 'wpn:musket:navy:rare';
const sword = 'wpn:sword:cutlass:rare';
const gem = 'val:ruby';
const fish = 'fish:snapper';
const gunA = '11111111-1111-1111-1111-111111111111';
const gunB = '22222222-2222-2222-2222-222222222222';
function deferred() {
  let resolve;
  const promise = new Promise(done => {resolve = done;});
  return {promise, resolve};
}
function fixture() {
  const db = {
    who: 'mariner', wallet: 3000, replies: {}, errors: [], locks: new Set(), writes: [], shown: [], cache: [],
    bag: {ok:true, equipped:{}, items:[{item:gem, qty:50}, {item:fish, qty:6}]},
    houses: {
      garden: {slots:24, items:[{item:gem, qty:50, slot:12}, {item:fish, qty:3, slot:2}]},
      ship_quarters: {slots:12, items:[]},
    },
  };
  db.session = createStorageSession({
    who: () => db.who, preferences: () => ({locks:db.locks}),
    api: async (action, data) => {
      if (action !== 'house_state') db.writes.push({action, ...data});
      if (db.replies[action]) return db.replies[action](data);
      if (action === 'house_state') return {ok:true, owned:structuredClone(db.houses)};
      return {ok:true, house:structuredClone(db.houses[data.cottage])};
    },
    readBag: () => structuredClone(db.bag),
    makeState(id, inventory, house, owner, {locks}) {
      const rows = storageRows({bag:expandWeapons(inventory), house, locks,
        maxMove: key => key.startsWith('wpn:') ? 1 : 999,
        canTake: (s,n) => canAcceptItem(inventory.items,s.item,n,inventory.equipped,{owner}).ok});
      return {...rows, ship:id === 'ship_quarters', slots:house.slots, upgradePrice:1500, maxSlots:120};
    },
    saveChest: (id,h) => db.cache.push({id,h}), settle: r => {db.wallet=r.gold;},
    flush: async () => ({ok:true}), requestId: () => 'test-id', getGold: () => db.wallet,
    view: {loading(){},hide(){},show:s=>db.shown.push(s.id),error:m=>db.errors.push(m)},
  });
  return db;
}
const deposit = {id:'garden', side:'bag', item:gem, qty:48};
const take = {...deposit, side:'chest', slot:12};

test('a 48 of 50 split uses real slots and integer quantities in both directions', async () => {
  const {session, writes} = fixture();
  await session.open('garden');
  for (const qty of [-2,0,1.3,51,1000,'48',NaN]) {
    assert.equal((await session.transfer({...take,qty})).ok,false);
    assert.equal((await session.transfer({...deposit,qty})).ok,false);
  }
  assert.equal((await session.transfer({...take,slot:2})).ok,false);
  assert.ok((await session.transfer(deposit)).ok);
  assert.ok((await session.transfer(take)).ok);
  assert.deepEqual(writes, [
    {action:'house_store', cottage:'garden', item:gem, qty:48},
    {action:'house_take', cottage:'garden', slot:12, qty:48},
  ]);
});

test('refresh checks the exact physical slot before withdrawal and rejects replaced contents', async () => {
  const db=fixture();
  await db.session.open('garden');
  db.houses.garden.items[0].item='val:gold_bar';
  assert.equal((await db.session.transfer(take)).ok,false);
  assert.equal(db.writes.length,0);
  assert.equal(db.session.state.chest[0].item,'val:gold_bar');
});

test('a full chest accepts a matching stack, and full backpack accepts only existing stacks', async () => {
  const db=fixture();
  db.houses.garden.slots=1;
  db.houses.garden.items=[{slot:0,item:gem,qty:1}];
  await db.session.open('garden');
  assert.match(db.session.state.bag.find(r=>r.item===fish).blocked,/full/i);
  assert.equal(db.session.state.bag.find(r=>r.item===gem).blocked,'');
  db.bag.items.push({item:sword,qty:14});
  db.houses.garden.slots=3;
  db.houses.garden.items.push({slot:1,item:sword,qty:1},{slot:2,item:'val:diamond',qty:1});
  await db.session.retry();
  const [same,weapon,fresh]=db.session.state.chest;
  assert.equal(same.blocked,'');
  assert.match(weapon.blocked,/Backpack full/);
  assert.match(fresh.blocked,/Backpack full/);
});

test('duplicate muskets bind scope and stock to their own gun ID, excluding the equipped copy', async () => {
  const db=fixture();
  db.bag={ok:true, items:[{item:gun,qty:2}],equipped:{musket:gun},
    guns:[{item:gun,gid:gunB,place:'bag',acc:{stock:'val:acc_stock'}},{item:gun,gid:gunA,place:'equip',acc:{scope:'val:acc_scope'}}]};
  await db.session.open('garden');
  const [equipped,spare]=db.session.state.bag;
  assert.equal(spare.meta.acc.stock,'val:acc_stock');
  assert.equal(equipped.meta.acc.scope,'val:acc_scope');
  const move={...deposit,item:gun,qty:1};
  for (const gid of [null,'fake',gunA]) assert.equal((await db.session.transfer({...move,gid})).ok,false);
  assert.equal((await db.session.transfer({...move,gid:gunB,qty:2})).ok,false);
  assert.ok((await db.session.transfer({...move,gid:gunB})).ok);
  assert.deepEqual(db.writes,[{action:'house_store',cottage:'garden',item:gun,qty:1,gid:gunB}]);
});

test('locks, equipped swords, carry-only copies, unsupported goods and mixed stacks are enforced', async () => {
  const db=fixture();
  db.bag.items=[{item:gem,qty:1004},{item:fish,qty:10,tradeable:6,kit:2},
    {item:sword,qty:2},{item:'val:diamond',qty:1,tradeable:0},{item:'isl:island_cane',qty:3}];
  db.bag.flags={test_only_lock:true};
  db.bag.equipped={sword};
  await db.session.open('garden');
  const [ruby,catchRow,...blocked]=db.session.state.bag;
  assert.equal(ruby.limit,999);
  assert.equal(catchRow.limit,4);
  for (const row of blocked) assert.ok(row.blocked);
  db.locks.add(gem);
  assert.equal((await db.session.transfer(deposit)).ok,false);
  assert.equal((await db.session.transfer({...deposit,item:fish,qty:5})).ok,false);
  assert.equal(db.writes.length,0);
  assert.ok((await db.session.transfer(take)).ok,'protected loot can be retrieved for unlocking');
});

test('closing and reopening waits for outstanding writes, ignores repeat presses and never overwrites another chest', async () => {
  const db=fixture(), gate=deferred();
  db.replies.house_store=()=>gate.promise;
  await db.session.open('garden');
  const pending=db.session.transfer(deposit);
  assert.equal((await db.session.transfer(deposit)).ok,false);
  db.session.close();
  const next=db.session.open('ship_quarters');
  gate.resolve({ok:true,house:db.houses.garden});
  await Promise.all([pending,next]);
  assert.deepEqual(db.shown,['garden','ship_quarters']);
  assert.equal(db.session.state.slots,12);
  assert.equal(db.writes.length,1);
});

test('failed upgrade, network exception and incomplete reads never create a phantom chest or wallet debit', async () => {
  const db=fixture();
  await db.session.open('garden');
  db.replies.house_upgrade=()=>({ok:false,error:'closed'});
  assert.equal((await db.session.upgrade('garden')).ok,false);
  assert.equal(db.wallet,3000);
  db.replies.house_store=()=>{throw new Error('offline');};
  assert.equal((await db.session.transfer(deposit)).ok,false);
  assert.equal(db.session.state.chest[0].qty,50);
  db.replies.house_state=()=>({ok:false,error:'offline'});
  await db.session.retry();
  assert.equal(db.session.state,null);
  assert.ok(db.errors.length);
  delete db.replies.house_state;
  await db.session.retry();
  assert.equal(db.session.state.slots,24);
});

test('only cottages below capacity upgrade, and the confirmed balance is applied once', async () => {
  const db=fixture();
  await db.session.open('ship_quarters');
  assert.equal((await db.session.upgrade('ship_quarters')).ok,false);
  db.houses.garden.slots=120;
  await db.session.open('garden');
  assert.equal((await db.session.upgrade('garden')).ok,false);
  db.houses.garden.slots=24;
  await db.session.retry();
  db.replies.house_upgrade=()=>({ok:true,house:{...db.houses.garden,slots:40},gold:1500});
  assert.ok((await db.session.upgrade('garden')).ok);
  assert.equal(db.session.state.slots,40);
  assert.equal(db.session.state.gold,1500);
  assert.deepEqual(db.writes,[{action:'house_upgrade',cottage:'garden',req:'test-id'}]);
});

test('an account switch during an upgrade prevents applying the previous pirate’s balance', async () => {
  const db=fixture(), gate=deferred(), sent=deferred();
  await db.session.open('garden');
  db.replies.house_upgrade=()=>{sent.resolve();return gate.promise;};
  const request=db.session.upgrade('garden');
  await sent.promise;
  db.who='rook';
  gate.resolve({ok:true,gold:1500});
  assert.equal((await request).ok,false);
  assert.equal(db.wallet,3000);
  assert.equal(db.session.state,null);
});

test('a remote upgrade or price change must be quoted again before charging', async () => {
  const db=fixture();
  await db.session.open('garden');
  db.houses.garden.slots=40;
  assert.equal((await db.session.upgrade('garden')).ok,false);
  assert.equal(db.session.state.slots,40);
  db.replies.house_state=()=>({ok:true,owned:db.houses,upgrade:1700});
  assert.equal((await db.session.upgrade('garden')).ok,false);
  assert.equal(db.session.state.upgradePrice,1700);
  assert.equal(db.writes.length,0);
  assert.equal(db.wallet,3000);
});

test('delayed inventory reads never replace a newer storage session', async () => {
  const db=fixture(), gate=deferred();
  db.replies.house_state=()=>gate.promise;
  const first=db.session.open('garden');
  delete db.replies.house_state;
  await db.session.open('ship_quarters');
  gate.resolve({ok:true,owned:db.houses});
  await first;
  assert.deepEqual(db.shown,['ship_quarters']);
  assert.equal(db.session.state.id,'ship_quarters');
});
