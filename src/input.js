const bindings = {
  KeyJ: 'light',
  KeyK: 'heavy',
  KeyL: 'magic',
  Space: 'dodge',
  KeyI: 'block',
  ShiftLeft: 'block',
  ShiftRight: 'block',
};
const movement = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);
export function controls(isPlaying, pause) {
  const down = new Set(),
    pointers = new Map(),
    press = new Map();
  let stickId = null,
    stickX = 0,
    stickZ = 0;
  const stick = document.querySelector('#stick'),
    knob = stick.querySelector('i');
  function queue(action) {
    press.set(action, 0.28);
  }
  function clearStick() {
    stickId = null;
    stickX = stickZ = 0;
    knob.style.transform = '';
  }
  function reset() {
    down.clear();
    press.clear();
    pointers.clear();
    clearStick();
    document
      .querySelectorAll('.touch-actions .active')
      .forEach((b) => b.classList.remove('active'));
  }
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (!e.repeat) pause();
      return;
    }
    if (!isPlaying() || (!movement.has(e.code) && !bindings[e.code])) return;
    e.preventDefault();
    down.add(e.code);
    if (!e.repeat && bindings[e.code]) queue(bindings[e.code]);
  });
  addEventListener('keyup', (e) => down.delete(e.code));
  function setStick(e) {
    const r = stick.getBoundingClientRect(),
      x = e.clientX - r.left - r.width / 2,
      z = e.clientY - r.top - r.height / 2;
    const cap = r.width * 0.35,
      divisor = Math.max(cap, Math.hypot(x, z));
    stickX = x / divisor;
    stickZ = z / divisor;
    knob.style.transform =
      'translate(' + stickX * cap + 'px,' + stickZ * cap + 'px)';
    if (Math.hypot(stickX, stickZ) < 0.13) stickX = stickZ = 0;
  }
  stick.addEventListener('pointerdown', (e) => {
    if (stickId !== null || !isPlaying()) return;
    e.preventDefault();
    stickId = e.pointerId;
    stick.setPointerCapture(e.pointerId);
    setStick(e);
  });
  stick.addEventListener('pointermove', (e) => {
    if (stickId === e.pointerId) setStick(e);
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'])
    stick.addEventListener(ev, (e) => {
      if (e.pointerId === stickId) clearStick();
    });
  for (const b of document.querySelectorAll('[data-action]')) {
    b.addEventListener('pointerdown', (e) => {
      if (!isPlaying()) return;
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, b.dataset.action);
      queue(b.dataset.action);
      b.classList.add('active');
    });
    const release = (e) => {
      if (!pointers.delete(e.pointerId)) return;
      if (![...pointers.values()].includes(b.dataset.action))
        b.classList.remove('active');
    };
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'])
      b.addEventListener(ev, release);
  }
  function held(action) {
    return (
      [...down].some((code) => bindings[code] === action) ||
      [...pointers.values()].includes(action)
    );
  }
  return {
    reset,
    held,
    advance(dt) {
      for (const [action, remaining] of press) {
        if (remaining <= dt) press.delete(action);
        else press.set(action, remaining - dt);
      }
    },
    take(action, repeat = false) {
      const queued = press.has(action);
      press.delete(action);
      return queued || (repeat && held(action));
    },
    axes() {
      const key = (a, b) => Number(down.has(a) || down.has(b));
      const x = stickX + key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft');
      const z = stickZ + key('KeyS', 'ArrowDown') - key('KeyW', 'ArrowUp');
      const scale = Math.max(1, Math.hypot(x, z));
      return [x / scale, z / scale];
    },
  };
}
