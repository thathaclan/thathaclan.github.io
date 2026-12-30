/* BUSY INDICATORS, show that the app is working, everywhere, on the website and the desktop app.
   • A thin gold progress bar runs across the top whenever the app is talking to the database.
   • The button you pressed shows a spinner (and cannot be pressed twice) until the work is done.
   Every database call goes through S.api, so wrapping it once covers every screen. */
'use strict';

const Busy = { n: 0, showTimer: null, lastBtn: null, lastAt: 0, btns: new Set() };
const BUSY_DELAY = 180;          // do not flash for very quick calls
const BTN_WINDOW = 1500;         // a call starting this soon after a button press belongs to that button

function busyBar() {
  let b = document.getElementById('busy-bar');
  if (!b) { b = document.createElement('div'); b.id = 'busy-bar'; b.setAttribute('role', 'progressbar'); b.setAttribute('aria-label', 'Working…'); b.innerHTML = '<i></i>'; document.body.appendChild(b); }
  return b;
}
function busyStart() {
  Busy.n++;
  if (Busy.n === 1) {
    clearTimeout(Busy.showTimer);
    Busy.showTimer = setTimeout(() => { if (Busy.n > 0) { busyBar().classList.add('on'); document.documentElement.classList.add('app-busy'); } }, BUSY_DELAY);
  }
  const b = Busy.lastBtn;
  if (b && document.contains(b) && Date.now() - Busy.lastAt < BTN_WINDOW && !b.classList.contains('btn-busy')) markBtnBusy(b);
}
function busyEnd() {
  Busy.n = Math.max(0, Busy.n - 1);
  if (Busy.n === 0) {
    clearTimeout(Busy.showTimer);
    const bar = document.getElementById('busy-bar');
    if (bar && bar.classList.contains('on')) { bar.classList.add('done'); setTimeout(() => bar.classList.remove('on', 'done'), 350); }
    document.documentElement.classList.remove('app-busy');
    // give the screen a moment to re-render before buttons come back
    setTimeout(() => { if (Busy.n === 0) clearBusyButtons(); }, 120);
  }
}
function markBtnBusy(b) {
  b.classList.add('btn-busy'); b.setAttribute('aria-busy', 'true');
  b.dataset.wasDisabled = b.disabled ? '1' : '';
  b.disabled = true;
  if (b.dataset.busyText) { b.dataset.idleHtml = b.innerHTML; b.innerHTML = `<span class="btn-spin"></span>${b.dataset.busyText}`; }
  else b.insertAdjacentHTML('afterbegin', '<span class="btn-spin"></span>');
  Busy.btns.add(b);
}
function clearBusyButtons() {
  for (const b of Busy.btns) {
    if (!document.contains(b)) continue;
    b.classList.remove('btn-busy'); b.removeAttribute('aria-busy');
    if (b.dataset.idleHtml) { b.innerHTML = b.dataset.idleHtml; delete b.dataset.idleHtml; }
    else b.querySelector(':scope > .btn-spin')?.remove();
    if (!b.dataset.wasDisabled) b.disabled = false;
  }
  Busy.btns.clear(); Busy.lastBtn = null;
}

// Remember which button was pressed (clicks and form submits)
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('button, .btn');
  if (b && !b.closest('#busy-bar') && !b.matches('[data-no-busy], .seg button, .x, [data-x]')) { Busy.lastBtn = b; Busy.lastAt = Date.now(); }
}, true);
document.addEventListener('submit', (e) => {
  const b = e.submitter || e.target.querySelector('button[type=submit], button:not([type])');
  if (b) { Busy.lastBtn = b; Busy.lastAt = Date.now(); }
}, true);

// Wrap every call to the database
function withBusy(api) {
  if (!api || api.__busy) return api;
  const quiet = new Set(['mode', 'init', 'viewStory', 'mediaSpace']);
  for (const k of Object.keys(api)) {
    const fn = api[k];
    if (typeof fn !== 'function' || quiet.has(k)) continue;
    api[k] = function (...args) {
      let r; busyStart();
      try { r = fn.apply(this, args); } catch (e) { busyEnd(); throw e; }
      if (r && typeof r.then === 'function') return r.finally(busyEnd);
      busyEnd(); return r;
    };
  }
  api.__busy = true;
  return api;
}

// Wrap S.api as soon as the app sets it, whichever backend it is
(() => {
  let current;
  try {
    Object.defineProperty(S, 'api', { configurable: true, enumerable: true, get: () => current, set: (v) => { current = withBusy(v); } });
  } catch (e) { console.warn('busy indicators off', e); }
})();
