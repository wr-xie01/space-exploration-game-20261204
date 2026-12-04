// Keyboard and mouse input. Keys are held state; one-shot actions (confirm, pause,
// restart, scan) are queued as bits and taken once per frame, so a press is never lost
// between frames and never fires twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_SCAN = 8;

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  Space: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyR: ACTION_RESTART,
  KeyE: ACTION_SCAN,
};

export function createInput(canvas) {
  const held = new Set();
  let queued = 0;
  /** World-space click, set once per click and taken by the game. */
  let click = null;
  let clickTaken = true;

  function keyDown(event) {
    if (event.repeat) return;
    held.add(event.code);
    const action = KEY_ACTIONS[event.code];
    if (action !== undefined) {
      queued |= action;
      event.preventDefault();
    }
    if (event.code.startsWith('Arrow')) event.preventDefault();
  }
  function keyUp(event) {
    held.delete(event.code);
  }
  function mouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    clickTaken = false;
  }
  function blur() {
    held.clear();
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  canvas.addEventListener('mousedown', mouseDown);
  window.addEventListener('blur', blur);

  return {
    /** Current flight control from held keys: turn -1|0|1, thrust, brake. */
    control() {
      const left = held.has('ArrowLeft') || held.has('KeyA');
      const right = held.has('ArrowRight') || held.has('KeyD');
      return {
        turn: (right ? 1 : 0) - (left ? 1 : 0),
        thrust: held.has('ArrowUp') || held.has('KeyW'),
        brake: held.has('ArrowDown') || held.has('KeyS'),
      };
    },
    /** Take and clear the queued one-shot actions. */
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
    /** Take the latest click (screen coords), or null when none is waiting. */
    takeClick() {
      if (clickTaken || !click) return null;
      clickTaken = true;
      return click;
    },
    destroy() {
      window.removeEventListener('keydown', keyDown);
      window.removeEventListener('keyup', keyUp);
      canvas.removeEventListener('mousedown', mouseDown);
      window.removeEventListener('blur', blur);
    },
  };
}
