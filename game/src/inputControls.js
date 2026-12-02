// Keyboard and mouse controls. Driving works with WASD or arrow keys plus
// Space/Shift for handbrake drift; menus work with mouse clicks or keys, and
// during a race holding the mouse button accelerates while mouse position
// steers, so the whole game is playable either way.

export function createInputControls(canvas, callbacks) {
  const state = {
    keys: new Set(),
    mouseX: 0, mouseY: 0, mouseDown: false,
    clickQueue: [],
  };
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    state.keys.add(key);
    callbacks.onKeyDown?.(key);
  });
  window.addEventListener('keyup', (event) => state.keys.delete(event.key.toLowerCase()));
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    state.mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    state.mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
    state.mouseDown = true;
    state.clickQueue.push({ x: state.mouseX, y: state.mouseY });
    callbacks.onPointerDown?.(state.mouseX, state.mouseY);
  });
  window.addEventListener('mouseup', () => { state.mouseDown = false; });
  return state;
}

export function readDrivingInput(input, playerScreenX, viewWidth) {
  const keys = input.keys;
  let throttle = keys.has('w') || keys.has('arrowup') ? 1 : 0;
  let brake = keys.has('s') || keys.has('arrowdown') ? 1 : 0;
  let steer = 0;
  if (keys.has('a') || keys.has('arrowleft')) steer -= 1;
  if (keys.has('d') || keys.has('arrowright')) steer += 1;
  const handbrake = keys.has(' ') || keys.has('shift');
  if (input.mouseDown && throttle === 0 && brake === 0) {
    throttle = 1;
    const offset = (input.mouseX - playerScreenX) / (viewWidth * 0.28);
    steer = Math.max(-1, Math.min(1, offset));
  }
  return { throttle, brake, steer, handbrake };
}

export function takeClick(input) {
  return input.clickQueue.shift() ?? null;
}

export function pointInRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}
