// Keyboard and mouse, read as one thrust vector plus three actions.
// WASD or arrows thrust, holding the mouse thrusts toward the cursor,
// Space or E scans, Enter confirms, P or Esc pauses.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;

export function createInput(canvas) {
  const keys = new Set();
  let mouseDown = false;
  let mouseX = 0;
  let mouseY = 0;
  let actions = 0;

  function onKeyDown(event) {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(key);
    if (key === 'enter') actions |= ACTION_CONFIRM;
    if (key === 'p' || key === 'escape') actions |= ACTION_PAUSE;
    if (key === ' ' || key === 'e') actions |= ACTION_SCAN | ACTION_CONFIRM;
  }
  function onKeyUp(event) {
    keys.delete(event.key.toLowerCase());
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
  }
  function onMouseDown(event) {
    onMouseMove(event);
    mouseDown = true;
    actions |= ACTION_CONFIRM;
  }
  function onMouseUp() {
    mouseDown = false;
  }
  function onClick() {
    actions |= ACTION_SCAN;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('click', onClick);

  // The ship's screen position is the canvas centre (the camera follows
  // it), so mouse thrust is simply cursor minus centre.
  function thrustVector() {
    let x = 0;
    let y = 0;
    if (keys.has('a') || keys.has('arrowleft')) x -= 1;
    if (keys.has('d') || keys.has('arrowright')) x += 1;
    if (keys.has('w') || keys.has('arrowup')) y -= 1;
    if (keys.has('s') || keys.has('arrowdown')) y += 1;
    if (x !== 0 || y !== 0) return { x, y, thrust: true };
    if (mouseDown) {
      const dx = mouseX - canvas.clientWidth / 2;
      const dy = mouseY - canvas.clientHeight / 2;
      if (Math.hypot(dx, dy) > 24) return { x: dx, y: dy, thrust: true };
    }
    return { x: 0, y: 0, thrust: false };
  }

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  return { thrustVector, takeActions };
}
