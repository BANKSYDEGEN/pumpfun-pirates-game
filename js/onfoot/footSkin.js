// Cosmetic meshes use the living pirate's own skeleton, so the same held
// weapon, grip, movement and damage code is used for all three looks.
export const skinCode = id => id === 'skeleton' ? 1 : id === 'pilly' ? 2 : 0;
export const skinName = code => code === 1 ? 'skeleton' : code === 2 ? 'pilly' : 'pirate';
async function build(p,id) {
  if (id === 'skeleton') return (await import('./bonePirate.js')).makeBonePirate(p);
  return (await import('./capsulePirate.js')).makeCapsulePirate(p);
}
function release(mesh) {
  if (!mesh) return;
  mesh.removeFromParent();
  mesh.geometry.dispose();
  for (const m of [mesh.material].flat()) m.dispose();
  // The skeleton, bone texture and holstered weapons still belong to p.
}
export function makeFootSkin(p, factory = build) {
  let generation = 0, wanted = 'pirate', dead = false, pending = null;
  const hidden = new Map();
  const conceal = node => {
    if (!node || node === p.footMesh || node === p.carry?.sword || node === p.carry?.musket) return;
    if (!hidden.has(node)) hidden.set(node,node.visible);
    node.visible = false;
  };
  function sync() {
    if (!p.footMesh) return;
    // Items are loaded individually and may be replaced after the body appears.
    for (const o of p.atlasMeshes) conceal(o);
    if (p.footSkin === 'skeleton') {
      // Use the skull's actual teeth in place of the living face's flat decal.
      const teeth=p.items?.teeth;
      if (teeth && ['tooth_gold','grill_gold','grill_diamond'].includes(teeth.id)) conceal(teeth.obj);
      p.footMesh.geometry.syncWardrobe?.(p);
      for (const node of hidden.keys()) if (!node.parent) hidden.delete(node);
      return;
    }
    for (const slot in p.items) {
      if (slot !== 'shoulder') conceal(p.items[slot]?.obj);
    }
    conceal(p.gearMesh); conceal(p.winterCap);
    for (const node of hidden.keys()) if (!node.parent) hidden.delete(node);
  }
  function reset() {
    release(p.footMesh);
    p.footMesh = null; p.footSkin = 'pirate';
    for (const [node,visible] of hidden) node.visible = visible;
    hidden.clear();
  }
  function set(id) {
    id = skinName(skinCode(id));
    if (dead || !p.v7 || !p.atlasMeshes?.[0]) return;
    if (wanted === id) { sync(); return pending; }
    wanted = id;
    const token = ++generation;
    reset(); pending = null;
    if (id === 'pirate') return;
    pending = Promise.resolve().then(() => factory(p,id)).then(mesh => {
      if (dead || generation !== token) { release(mesh); return; }
      const body = p.atlasMeshes[0];
      if (!mesh || !body.parent) { release(mesh); return; }
      mesh.frustumCulled = false;
      mesh.castShadow = body.castShadow; mesh.receiveShadow = body.receiveShadow;
      body.parent.add(mesh);
      p.footMesh = mesh; p.footSkin = id;
      sync();
    }).catch(err => {
      if (token === generation && !dead) { reset(); console.warn('[onfoot] skin unavailable',id,err); }
    });
    return pending;
  }
  return { set, dispose() { dead = true; ++generation; reset(); } };
}
