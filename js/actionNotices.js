// Presentation only: routine successful movement/arrival confirmations do not
// need a second on-screen message when the event and actual prompts are clear.
// Match authored messages BEFORE translation; do not broadly match words such
// as "BERTH", "SAIL", "DECK", or "CANOE" (their failures are important).
const ROUTINE=new Set([
  'BERT HED','BERTHED','ON DECK','ON DECK · Q TO HELM','ON DECK · HOLDING COURSE · Q TO HELM','ON DECK · WALK TO THE WHEEL',
  'ASHORE','SET SAIL!','⚓ ANCHOR WEIGHED · SET SAIL!','BACK ABOARD YOUR SHIP','BACK ABOARD · ⚓ or W to sail',
  '⚓ BACK ABOARD · ANCHORED','⚓ BACK ABOARD · HARBOR','⚓ CAPTAIN\'S QUARTERS','MOORED · SAFE HARBOR',
  'CANOE READY · paddle east down the river','CANOE READY · paddle out from the boardwalk','CANOE READY · paddle back to your ship',
  'BACK IN THE CANOE','SHIP RETURNED OFF THE HARBOR','HOLD ON!','LET GO!','TURNING BACK!',
  'WOKE IN YOUR QUARTERS · ANCHORED OFFSHORE'
]);
// The stance icon and attack prompt already represent the selected weapon.
const ROUTINE_STANCE=/^(?:(?:⚔️ SWORD|🔫 GUN|MUSKET) DRAWN(?: <b[^>]*>[^<]*<\/b>)?|🤚 UNARMED)<small>[\s\S]*<\/small>$/;
const ROUTINE_BERTH=/^(?:MOORED AT BERTH B\d+ · SAFE HARBOR|MOORING AT BERTH B\d+|⚓ SHIP MOVED TO BERTH B\d+|SHIP RETURNED TO BERTH B\d+|MOORED · CRIMSON WHARF · B\d+|WOKE IN YOUR QUARTERS · B\d+)$/;
export function routineActionNotice(message){
  return typeof message==='string' && (ROUTINE.has(message.trim())||ROUTINE_BERTH.test(message.trim())||ROUTINE_STANCE.test(message.trim())||/^ASHORE<br><small>[^<]+<\/small>$/.test(message.trim()));
}
// One compact, noninteractive HUD rail, shared by all three existing notice
// producers. Mount lazily and idempotently: no extra queue, timer or polling.
// Keep the original node identities, live announcements and lifetime owners.
export function mountGameNotice(node){
  const doc=node?.ownerDocument;if(!doc?.getElementById||!doc?.createElement)return node;
  let rail=doc.getElementById('game-notice-rail');
  if(!rail){rail=doc.createElement('div');rail.id='game-notice-rail';(doc.getElementById('hud')||doc.body)?.appendChild(rail);}
  if(node.parentNode!==rail)rail.appendChild(node);
  node.setAttribute?.('role','status');node.setAttribute?.('aria-live','polite');node.setAttribute?.('aria-atomic','true');
  return node;
}
