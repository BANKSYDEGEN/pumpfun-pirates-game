// All devices feed the same edge-triggered walker action. Availability is
// cheap to poll. Query menus only on a press, never in the movement loop.
import { isKey } from '../keybinds.js';

export function createCrouchInput({ walker, button, available, blocked }) {
  const w = walker.w;
  const ready = () => !!(walker.active && !w.down && !w.rest && (!w.ride||w.ride.grip) &&
    !w.swim && !w.freeSwimming && !w.body?.climb && (walker.canCrouch?.() !== false||walker.canTuck?.()) && available());
  const press = () => ready() && !blocked() && walker.toggleCrouch();
  function keyDown(e) {
    if (!isKey('crouch', e.code) || e.defaultPrevented || e.isComposing ||
        e.target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName)) return false;
    if (e.repeat) return ready();
    return !!press();
  }

  if (button) {
    button.type = 'button';
    button.hidden = true;
    button.addEventListener('pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      // The left thumb may already be steering, so allow a second touch.
      if (e.button === 0) press();
    });
    button.addEventListener('click', e => {
      // Keyboard and accessibility activation has no preceding pointerdown.
      if (e.detail === 0 && !e.pointerType) press();
    });
  }

  let previous = '';
  function refresh() {
    if (!button) return;
    const action = !ready() ? '' : w.hanging ? 'DROP' : w.ride?.grip ? 'HANG' : w.crouch ? 'STAND' : walker.canSlide() ? 'SLIDE' : 'CROUCH';
    if (previous === action) return;
    previous = action;
    button.hidden = !action;
    button.textContent = action;
    button.classList.toggle('low', !!w.crouch);
  }
  return { ready, press, keyDown, refresh };
}
