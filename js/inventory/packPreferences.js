import { getSort } from './raritySort.js';

// Shared read path for the backpack, both chests and vendors. Keep the v909 storage key.
export const packPreferenceKey = who => 'pfp_inventory_tools_v1:' + String(who || 'me').toLowerCase();
const session = new Map();
function keys(v) { return new Set(Array.isArray(v) ? v.filter(k => typeof k === 'string') : []); }

export function getPackPreferences(who) {
  const key = packPreferenceKey(who);
  let value = session.get(key);
  if (!value) {
    try { value = JSON.parse(localStorage.getItem(key) || '{}'); } catch {}
  }
  const sort = ['value','name','count'].includes(value?.sort) ? value.sort : getSort('inv');
  return { pins: keys(value?.pins), locks: keys(value?.locks), sort };
}

export function setPackPreferences(who, {pins, locks, sort}) {
  const key = packPreferenceKey(who);
  const value = {pins:[...pins], locks:[...locks], sort};
  try {
    localStorage.setItem(key, JSON.stringify(value));
    session.delete(key);
    return true;
  } catch {
    session.set(key, value);
    return false;
  }
}
