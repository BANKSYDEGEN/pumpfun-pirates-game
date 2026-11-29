// [quest-hub] BANKSY t402-t405 (Nov 29): "approach the plaza guy, choose Start Quest and he sends you on missions; come back to him to Cancel
// Quest or Start Quest. Only one at a time. Don't lock it, just don't show it. Like they see start quest or cancel quest."
// Pure rules (no three, no DOM) for CAP'N REDCOAT's plaza card + the objective / phone mission menu. ?quests=0 = the old Chapter 1 cards.
export const HUB_ON = !(typeof location !== 'undefined' && /[?&]quests=0\b/.test(location.search || ''));
// Chapter 1 steps that count as a quest being ON (3 = between M2 and M3, 0 / 7 = not started / done)
export const CH1_ACTIVE = new Set([1, 2, 4, 5, 6]);
// CANCEL QUEST mid Chapter 1 = quit that mission back to a step with NOTHING on (so START QUEST shows again; nothing is kept stuck)
//   1 dig -> 0 · 2 delivery -> 0 (the dig is local only, nothing lost but the walk) · 4 meet Goldie -> 3 · 5 the fight -> 3
export const HUB_CANCEL_TO = { 1: 0, 2: 0, 4: 3, 5: 3 };
// what the hub shows: 'start' (START QUEST only) | 'cancel' (CANCEL QUEST only) | 'handin' (step 6: Redcoat's own CHAPTER COMPLETE, not a start)
export function hubState({ step = 0, quest = false, cave = false } = {}) {
  if (step === 6) return 'handin';
  if (CH1_ACTIVE.has(step) || quest || cave) return 'cancel';
  return 'start';
}
// the buttons each state puts on the card (the test pins these: never START + CANCEL together, never RESUME / LATER / ACCEPT)
export const HUB_BUTTONS = { start: ['START QUEST'], cancel: ['CANCEL QUEST'], handin: ['CONTINUE'] };
