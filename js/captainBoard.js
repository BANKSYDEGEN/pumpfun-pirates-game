export const KING_OF_THE_HILL_TITLE = 'KING OF THE HILL';
// Shared presentation for the public fields in the server's lifetime XP board.
export const CAPTAIN_BOARD_OFFLINE = 'Leaderboard unavailable. Try again once you’ve entered the game or signed in.';
export const CAPTAIN_BOARD_EMPTY = 'No ranked captains yet.';
export const CAPTAIN_BOARD_SORT = 'Ranked by lifetime XP';
const fmt = new Intl.NumberFormat('en-US');
const count = (v, min = 0) => Number.isSafeInteger(v) && v >= min ? v : null;
export function captainBoard(data, limit = 50) {
  if (data?.ok !== true || data.enabled !== true || !Array.isArray(data.board)) return null;
  const rows = [];
  for (const r of data.board) {
    if (rows.length >= limit) break;
    const rank = count(r?.rank, 1), xp = count(r?.lifetimeXp);
    if (rank === null || xp === null || typeof r.name !== 'string') continue;
    const level = count(r.level, 1), prestige = count(r.prestige, 1);
    const kills = count(r.kills), deaths = count(r.deaths);
    const kd = Number.isFinite(r.kd) && r.kd >= 0 ? r.kd.toFixed(2) : '—';
    const name = r.name.trim().slice(0, 20) || 'PIRATE';
    rows.push({rank, name, level: 'Lvl ' + (level === null ? '—' : fmt.format(level)) + (prestige === null ? '' : ' · P' + fmt.format(prestige)),
      xp: fmt.format(xp) + ' XP', kills: (kills === null ? '—' : fmt.format(kills)) + ' kills',
      kd: 'K/D ' + kd, deaths: deaths === null ? null : fmt.format(deaths)});
  }
  return rows;
}

// UI-only name: wallet identities remain internal for score deduplication and personal-row highlighting.
export function stormCaptainName(row,rank=1){
  const name=typeof row?.name==='string'?row.name.trim():'';
  return name&&name!==row?.wallet&&!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(name)?name.slice(0,20):`CAPT. #${rank}`;
}

