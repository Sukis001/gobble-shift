// Keyboard and mouse input. Keys are tracked as a held-set plus an edge-triggered
// action bitmask the world consumes once per tick; clicks are queued as logical
// canvas coordinates so buttons work at any display scale.

export const ACT_CONFIRM = 1;
export const ACT_TOSS = 2;
export const ACT_INTERACT = 4;
export const ACT_RESTART = 8;
export const ACT_PAUSE = 16;

const KEY_ACTIONS = {
  Enter: ACT_CONFIRM,
  Space: ACT_TOSS,
  KeyE: ACT_INTERACT,
  KeyR: ACT_RESTART,
  KeyP: ACT_PAUSE,
  Escape: ACT_PAUSE,
};

export function createInput(canvas, viewW, viewH) {
  const held = new Set();
  let pending = 0;
  const clicks = [];

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat && KEY_ACTIONS[e.code]) pending |= KEY_ACTIONS[e.code];
    held.add(e.code);
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    clicks.push({
      x: ((e.clientX - rect.left) / rect.width) * viewW,
      y: ((e.clientY - rect.top) / rect.height) * viewH,
    });
    pending |= ACT_CONFIRM; // a click also confirms title/end screens via button hit-tests
  });

  return {
    /** Movement vector from held keys: {x, y} each in -1..1, plus the sneak flag. */
    move() {
      let x = 0;
      let y = 0;
      if (held.has('ArrowLeft') || held.has('KeyA')) x -= 1;
      if (held.has('ArrowRight') || held.has('KeyD')) x += 1;
      if (held.has('ArrowUp') || held.has('KeyW')) y -= 1;
      if (held.has('ArrowDown') || held.has('KeyS')) y += 1;
      return { x, y, sneak: held.has('ShiftLeft') || held.has('ShiftRight') };
    },
    takeActions() {
      const a = pending;
      pending = 0;
      return a;
    },
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
  };
}
