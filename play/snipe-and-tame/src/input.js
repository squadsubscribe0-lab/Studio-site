import { bus } from './state.js';
import { isTouch } from './util.js';

// Unified input: keyboard + mouse (pointer lock, with drag-look fallback) and touch.
export const I = {
  move: { x: 0, y: 0 }, look: { dx: 0, dy: 0 },
  fire: false, scope: false, scopeToggle: false, jump: false, reload: false, interact: false,
  locked: false, lockFailed: false, touch: false, enabled: false,
};
const keys = new Set();
let canvas;

export function initInput(cv) {
  canvas = cv;
  I.touch = isTouch();
  window.addEventListener('keydown', e => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    bus.emit('key', e.code);
    if (!I.enabled) return;
    if (e.code === 'Space') I.jump = true;
    if (e.code === 'KeyR') I.reload = true;
    if (e.code === 'KeyE' || e.code === 'KeyF') I.interact = true;
    if (e.code === 'KeyQ') { I.scopeToggle = !I.scopeToggle; }
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  window.addEventListener('blur', () => { keys.clear(); I.fire = false; I.rmb = false; });

  // mouse
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  let down = null;
  canvas.addEventListener('mousedown', e => {
    if (I.touch && e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return;
    if (!I.enabled) return;
    if (!I.locked && !I.lockFailed) { requestLock(); return; }
    if (e.button === 2) I.rmb = true;
    if (e.button === 0) {
      if (I.locked) I.fire = true;
      else down = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 };
    }
  });
  window.addEventListener('mouseup', e => {
    if (e.button === 2) I.rmb = false;
    if (e.button === 0) {
      I.fire = false;
      if (down && !I.locked && down.moved < 6 && performance.now() - down.t < 350) { I.tapFire = true; }
      down = null;
    }
  });
  window.addEventListener('mousemove', e => {
    if (!I.enabled) return;
    if (I.locked) { I.look.dx += e.movementX; I.look.dy += e.movementY; return; }
    if (down) { down.moved += Math.abs(e.movementX) + Math.abs(e.movementY); I.look.dx += e.movementX * 1.2; I.look.dy += e.movementY * 1.2; }
  });
  document.addEventListener('pointerlockchange', () => {
    I.locked = document.pointerLockElement === canvas;
    if (I.locked) I.everLocked = true;
    bus.emit('lock', I.locked);
  });
  document.addEventListener('pointerlockerror', () => { if (!I.everLocked) { I.lockFailed = true; bus.emit('lockFailed'); } else bus.emit('lockErr'); });
  canvas.addEventListener('wheel', e => { bus.emit('wheel', Math.sign(e.deltaY)); }, { passive: true });

  if (I.touch) initTouch();
}

export function requestLock() {
  if (I.touch || I.lockFailed) return;
  if (!canvas.requestPointerLock) { I.lockFailed = true; bus.emit('lockFailed'); return; }
  // Some embedded pages silently ignore the request: fall back to drag-to-look.
  setTimeout(() => { if (!I.locked && !I.everLocked && !I.lockFailed) { I.lockFailed = true; bus.emit('lockFailed'); } }, 1500);
  try {
    const p = canvas.requestPointerLock && canvas.requestPointerLock();
    if (p && p.catch) p.catch(() => { if (!I.everLocked) { I.lockFailed = true; bus.emit('lockFailed'); } });
  } catch (e) { if (!I.everLocked) I.lockFailed = true; }
}
export function releaseLock() { if (document.pointerLockElement) document.exitPointerLock(); }

export function pollInput(dt) {
  let x = 0, y = 0;
  if (!I.touch || keys.size) {
    if (keys.has('KeyW') || keys.has('ArrowUp')) y += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y -= 1;
    if (keys.has('KeyA')) x -= 1;
    if (keys.has('KeyD')) x += 1;
    if (keys.has('ArrowLeft')) I.look.dx -= 900 * dt;
    if (keys.has('ArrowRight')) I.look.dx += 900 * dt;
  }
  if (touch.active) { x = touch.x; y = touch.y; }
  I.move.x = x; I.move.y = y;
  I.scope = I.enabled && (I.rmb || I.scopeToggle || touch.scope);
  if (!I.enabled) { I.fire = false; I.move.x = I.move.y = 0; }
}

// ---------- touch ----------
const touch = { active: false, id: null, ox: 0, oy: 0, x: 0, y: 0, lookId: null, lx: 0, ly: 0, scope: false };
function initTouch() {
  const stick = document.getElementById('stick');
  const knob = document.getElementById('knob');
  const zone = document.getElementById('touchzone');
  let R = 56;
  stick.classList.add('rest');
  zone.addEventListener('touchstart', e => {
    if (!I.enabled) return;
    for (const t of e.changedTouches) {
      if (t.clientX < window.innerWidth * (window.innerHeight > window.innerWidth ? 0.5 : 0.42) && touch.id === null) {
        touch.id = t.identifier; touch.ox = t.clientX; touch.oy = t.clientY; touch.active = true; touch.x = touch.y = 0;
        stick.style.left = t.clientX + 'px'; stick.style.top = t.clientY + 'px'; stick.classList.remove('rest'); stick.classList.add('on');
        R = Math.max(40, stick.offsetWidth * 0.4);
        knob.style.transform = 'translate(-50%,-50%)';
      } else if (touch.lookId === null) {
        touch.lookId = t.identifier; touch.lx = t.clientX; touch.ly = t.clientY;
      }
    }
    e.preventDefault();
  }, { passive: false });
  zone.addEventListener('touchmove', e => {
    for (const t of e.changedTouches) {
      if (t.identifier === touch.id) {
        let dx = t.clientX - touch.ox, dy = t.clientY - touch.oy;
        const d = Math.hypot(dx, dy);
        if (d > R) { dx *= R / d; dy *= R / d; }
        touch.x = dx / R; touch.y = -dy / R;
        knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      } else if (t.identifier === touch.lookId) {
        I.look.dx += (t.clientX - touch.lx) * 1.6; I.look.dy += (t.clientY - touch.ly) * 1.6;
        touch.lx = t.clientX; touch.ly = t.clientY;
      }
    }
    e.preventDefault();
  }, { passive: false });
  const end = e => {
    for (const t of e.changedTouches) {
      if (t.identifier === touch.id) { touch.id = null; touch.active = false; touch.x = touch.y = 0; stick.classList.remove('on'); stick.classList.add('rest'); knob.style.transform = 'translate(-50%,-50%)'; }
      if (t.identifier === touch.lookId) touch.lookId = null;
    }
  };
  zone.addEventListener('touchend', end); zone.addEventListener('touchcancel', end);

  const btn = (id, down, up) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); el.classList.add('down'); down(); }, { passive: false });
    const u = e => { e.preventDefault(); el.classList.remove('down'); up && up(); };
    el.addEventListener('touchend', u, { passive: false }); el.addEventListener('touchcancel', u, { passive: false });
    // fire button also aims: drag on it to look
    if (id === 'b-fire') el.addEventListener('touchmove', e => {
      const t = e.changedTouches[0];
      if (el._lx != null) { I.look.dx += (t.clientX - el._lx) * 1.4; I.look.dy += (t.clientY - el._ly) * 1.4; }
      el._lx = t.clientX; el._ly = t.clientY; e.preventDefault();
    }, { passive: false });
  };
  btn('b-fire', () => { I.fire = true; }, () => { I.fire = false; const el = document.getElementById('b-fire'); el._lx = el._ly = null; });
  btn('b-scope', () => { touch.scope = !touch.scope; bus.emit('scopeBtn', touch.scope); });
  btn('b-jump', () => { I.jump = true; });
  btn('b-reload', () => { I.reload = true; });
  btn('b-act', () => { I.interact = true; });
}
export function setTouchScope(v) { touch.scope = v; }
