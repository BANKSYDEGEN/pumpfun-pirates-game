// One supply item list, shared by normal inventory, shop and recipe display.
export const pairs=Object.freeze({
 hull:['timber:oak','timber:pegs'],armor:['fittings:ironplate','fittings:rivets'],
 sails:['canvas:cloth','canvas:thread'],rudder:['timber:rudderstock','fittings:hingepin'],
 cannons:['fittings:cannonmount','fittings:mountpin'],reload:['yard:tackle','yard:cord'],
 range:['yard:glass','yard:brassring']
});
export const names=Object.freeze({
 'timber:oak':'Oak timber','timber:pegs':'Wooden pegs',
 'fittings:ironplate':'Iron plates','fittings:rivets':'Rivets',
 'canvas:cloth':'Sail canvas','canvas:thread':'Sail thread',
 'timber:rudderstock':'Rudder stock','fittings:hingepin':'Hinge pins',
 'fittings:cannonmount':'Cannon mounts','fittings:mountpin':'Mount pins',
 'yard:tackle':'Training tackle','yard:cord':'Training cord','yard:glass':'Optical glass','yard:brassring':'Brass rings'
});
export const PARTS=Object.freeze(Object.entries(pairs).flatMap(([track,skus])=>
 skus.map((sku,i)=>Object.freeze({track,sku,label:names[sku],category:sku.split(':')[0],price:i===0?50:5}))));

export const SHIP_SUPPLY_ITEMS=Object.freeze(Object.fromEntries(PARTS.map(p=>['val:ship_'+p.sku.split(':')[1],Object.freeze({name:p.label,icon:'📦',price:p.price,sku:p.sku,track:p.track})])));
