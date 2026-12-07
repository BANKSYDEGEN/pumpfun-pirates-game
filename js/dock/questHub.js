// [quest-hub] BANKSY t402-t405 (Nov 29): "approach the plaza guy, choose Start Quest and he sends you on missions; come back to him to Cancel
// Quest or Start Quest. Only one at a time. Don't lock it, just don't show it. Like they see start quest or cancel quest."
// Pure rules (no three, no DOM) for CAP'N REDCOAT's plaza card + the objective / phone mission menu. ?quests=0 = the old cards.
// [chapters] Dec 7: a mission of the chapter list (js/dock/chapters.js), a board quest or the Skull Cave quest = "something on".
export const HUB_ON = !(typeof location !== 'undefined' && /[?&]quests=0\b/.test(location.search || ''));
// what the hub shows: 'start' (START QUEST only) | 'cancel' (CANCEL QUEST only)
export function hubState({ mission = false, quest = false, cave = false } = {}) { return mission || quest || cave ? 'cancel' : 'start'; }
// the buttons each state puts on the card (the test pins these: never START + CANCEL together, never RESUME / LATER / ACCEPT)
export const HUB_BUTTONS = { start: ['START QUEST'], cancel: ['CANCEL QUEST'] };
