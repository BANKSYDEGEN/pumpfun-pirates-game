// Show clues the player has reached; never reveal future locations, solutions or skipped branches.
export function journalClues(missions, progress = {}, accepts = () => true, limit = 8) {
  const done = new Set(progress.done || []);
  const current = missions.find(m => m.id === progress.cur);
  const chapter = current?.chapter || [...missions].reverse().find(m => done.has(m.id))?.chapter;
  if (!chapter) return [];
  const notes = [];
  for (const mission of missions) {
    if (mission.chapter !== chapter) continue;
    const on = mission.id === progress.cur;
    if (!on && !done.has(mission.id)) continue;
    const through = on ? Math.min(mission.steps.length - 1, Math.max(0, progress.s | 0)) : mission.steps.length - 1;
    for (let i = 0; i <= through; i++) {
      const step = mission.steps[i];
      if (!step.clue?.text || !accepts(step, progress)) continue;
      notes.push({mission:mission.title, title:step.clue.title || 'Clue', text:step.clue.text, active:on && i === through});
      const finding = step.finding, place = finding && progress.flags?.[finding.flag];
      if (place === 'gallery' || place === 'shore') {
        notes.push({mission:mission.title, title:finding.title, text:finding[place], active:false});
      }
    }
  }
  return notes.slice(-Math.max(1, limit | 0)).reverse();
}
