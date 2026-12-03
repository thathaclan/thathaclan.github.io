/* =====================================================================
   PHOTO EDITOR — position, zoom, rotate, flip and crop a picture to a
   circle before it is saved. Used for profile pictures (Settings) and
   for people in the family tree.
     photoEditor(source, { title, square, size, extra, onSave(file, extras) })
   source: a File/Blob, or an image URL (an existing photo to re-adjust).
   ===================================================================== */
'use strict';

function photoEditor(source, opts = {}) {
  const OUT = opts.size || 512;            // saved image size (px)
  const V = 300;                           // editor viewport (px)
  const st = { img: null, url: null, zoom: 1, min: 1, x: 0, y: 0, rot: 0, flip: false, bright: 100, dragging: null, pointers: new Map(), pinch: null };
  const m = openModal(`
    <div class="pe-head"><h3>${esc(opts.title || 'Adjust your photo')}</h3><button class="x" data-x aria-label="Close">✕</button></div>
    <p class="mdesc">Drag to move · scroll or pinch to zoom · the circle shows what will be saved.</p>
    <div class="pe-wrap">
      <div class="pe-stage" tabindex="0" aria-label="Photo position. Use arrow keys to move and + or − to zoom.">
        <canvas width="${V * 2}" height="${V * 2}"></canvas>
        <div class="pe-mask ${opts.square ? 'square' : ''}"></div>
        <div class="pe-loading">Loading picture…</div>
      </div>
      <div class="pe-side">
        <div class="pe-previews"><canvas class="pv lg" width="192" height="192"></canvas><canvas class="pv sm" width="80" height="80"></canvas><small>How it will look</small></div>
        <label class="pe-row"><span>Zoom</span><input type="range" data-zoom min="100" max="500" value="100"><b data-zv>100%</b></label>
        <label class="pe-row"><span>Light</span><input type="range" data-bright min="70" max="140" value="100"><b data-bv>100%</b></label>
        <div class="pe-tools">
          <button class="btn btn-ghost sm" data-rl title="Rotate left">⟲ Rotate</button>
          <button class="btn btn-ghost sm" data-rr title="Rotate right">⟳ Rotate</button>
          <button class="btn btn-ghost sm" data-flip title="Mirror">⇋ Mirror</button>
          <button class="btn btn-ghost sm" data-fit title="Fill the circle">Fill</button>
          <button class="btn btn-ghost sm" data-reset>Reset</button>
          <label class="btn btn-ghost sm">Other picture<input type="file" accept="image/*" hidden data-file></label>
        </div>
        ${opts.extra || ''}
      </div>
    </div>
    <div class="modal-actions"><button class="btn btn-ghost" data-x>Cancel</button><button class="btn btn-gold" data-ok disabled>Save photo</button></div>`, { wide: true, sticky: true });
  m.classList.add('pe-modal');
  const cv = m.querySelector('.pe-stage canvas'), ctx = cv.getContext('2d');
  const pvL = m.querySelector('.pv.lg'), pvS = m.querySelector('.pv.sm');
  const zoomIn = m.querySelector('[data-zoom]'), brIn = m.querySelector('[data-bright]');
  const stage = m.querySelector('.pe-stage');

  const dims = () => { const r = st.rot % 180 !== 0; return { w: r ? st.img.naturalHeight : st.img.naturalWidth, h: r ? st.img.naturalWidth : st.img.naturalHeight }; };
  const baseScale = () => { const d = dims(); return V / Math.min(d.w, d.h); };       // scale at which the short side fills the circle
  const clamp = () => {                                                              // never leave an empty gap inside the circle
    const d = dims(), s = baseScale() * st.zoom, mx = Math.max(0, (d.w * s - V) / 2), my = Math.max(0, (d.h * s - V) / 2);
    st.x = Math.min(mx, Math.max(-mx, st.x)); st.y = Math.min(my, Math.max(-my, st.y));
  };
  function paint(c, size, withBg) {
    const g = c.getContext('2d'), k = size / V;
    g.save(); g.clearRect(0, 0, size, size);
    if (withBg) { g.fillStyle = '#0b1f1d'; g.fillRect(0, 0, size, size); }
    g.filter = st.bright !== 100 ? `brightness(${st.bright}%)` : 'none';
    g.translate(size / 2 + st.x * k, size / 2 + st.y * k);
    g.rotate(st.rot * Math.PI / 180);
    g.scale((st.flip ? -1 : 1) * baseScale() * st.zoom * k, baseScale() * st.zoom * k);
    g.drawImage(st.img, -st.img.naturalWidth / 2, -st.img.naturalHeight / 2);
    g.restore();
  }
  function draw() {
    if (!st.img) return;
    clamp(); paint(cv, V * 2, true);
    for (const p of [pvL, pvS]) { paint(p, p.width, true); }
    zoomIn.value = Math.round(st.zoom * 100); m.querySelector('[data-zv]').textContent = Math.round(st.zoom * 100) + '%';
    m.querySelector('[data-bv]').textContent = st.bright + '%';
  }
  const setZoom = (z, cx = 0, cy = 0) => {             // zoom towards a point (cx, cy relative to centre)
    const nz = Math.min(5, Math.max(1, z)), f = nz / st.zoom;
    st.x = cx - (cx - st.x) * f; st.y = cy - (cy - st.y) * f; st.zoom = nz; draw();
  };
  async function load(src) {
    m.querySelector('.pe-loading').style.display = '';
    m.querySelector('[data-ok]').disabled = true;
    if (st.url) URL.revokeObjectURL(st.url), st.url = null;
    let href = src;
    if (src instanceof Blob) { st.url = URL.createObjectURL(src); href = st.url; }
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => rej(new Error('That picture could not be opened. Try a JPG or PNG.')); i.src = href; });
      st.img = img; Object.assign(st, { zoom: 1, x: 0, y: 0, rot: 0, flip: false, bright: 100 }); brIn.value = 100;
      m.querySelector('.pe-loading').style.display = 'none';
      m.querySelector('[data-ok]').disabled = false;
      draw(); stage.focus();
    } catch (e) { m.querySelector('.pe-loading').textContent = e.message; toast(e.message, true); }
  }
  // ----- interaction: drag, wheel, pinch, keyboard -----
  const rel = (e) => { const r = stage.getBoundingClientRect(), k = V / r.width; return { x: (e.clientX - r.left - r.width / 2) * k, y: (e.clientY - r.top - r.height / 2) * k, k }; };
  stage.addEventListener('pointerdown', (e) => { if (!st.img) return; stage.setPointerCapture(e.pointerId); st.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (st.pointers.size === 2) { const [a, b] = [...st.pointers.values()]; st.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: st.zoom }; } stage.classList.add('grabbing'); });
  stage.addEventListener('pointermove', (e) => {
    if (!st.pointers.has(e.pointerId)) return;
    const prev = st.pointers.get(e.pointerId); st.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (st.pointers.size === 2 && st.pinch) { const [a, b] = [...st.pointers.values()]; setZoom(st.pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / st.pinch.d); return; }
    const k = rel(e).k; st.x += (e.clientX - prev.x) * k; st.y += (e.clientY - prev.y) * k; draw();
  });
  const up = (e) => { st.pointers.delete(e.pointerId); if (st.pointers.size < 2) st.pinch = null; if (!st.pointers.size) stage.classList.remove('grabbing'); };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  stage.addEventListener('wheel', (e) => { if (!st.img) return; e.preventDefault(); const p = rel(e); setZoom(st.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08), p.x, p.y); }, { passive: false });
  stage.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 30 : 8, map = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    if (map[e.key]) { st.x += map[e.key][0]; st.y += map[e.key][1]; draw(); e.preventDefault(); }
    else if (e.key === '+' || e.key === '=') { setZoom(st.zoom * 1.1); e.preventDefault(); }
    else if (e.key === '-') { setZoom(st.zoom / 1.1); e.preventDefault(); }
  });
  zoomIn.oninput = () => setZoom(zoomIn.value / 100);
  brIn.oninput = () => { st.bright = +brIn.value; draw(); };
  m.querySelector('[data-rl]').onclick = () => { st.rot = (st.rot + 270) % 360; st.x = st.y = 0; draw(); };
  m.querySelector('[data-rr]').onclick = () => { st.rot = (st.rot + 90) % 360; st.x = st.y = 0; draw(); };
  m.querySelector('[data-flip]').onclick = () => { st.flip = !st.flip; st.x = -st.x; draw(); };
  m.querySelector('[data-fit]').onclick = () => { st.zoom = 1; st.x = st.y = 0; draw(); };
  m.querySelector('[data-reset]').onclick = () => { Object.assign(st, { zoom: 1, x: 0, y: 0, rot: 0, flip: false, bright: 100 }); brIn.value = 100; draw(); };
  m.querySelector('[data-file]').onchange = (e) => { const f = e.target.files[0]; if (f) load(f); };
  const close = () => { if (st.url) URL.revokeObjectURL(st.url); closeModal(m); };
  m.querySelectorAll('[data-x]').forEach(b => b.onclick = close);
  m.querySelector('[data-ok]').onclick = async () => {
    const out = document.createElement('canvas'); out.width = out.height = OUT;
    try {
      paint(out, OUT, true);
      const blob = await new Promise((res, rej) => out.toBlob(b => b ? res(b) : rej(new Error('Could not prepare the picture.')), 'image/jpeg', 0.9));
      const extras = {}; m.querySelectorAll('[data-extra]').forEach(i => extras[i.dataset.extra] = i.type === 'checkbox' ? i.checked : i.value);
      const btn = m.querySelector('[data-ok]'); btn.disabled = true; btn.textContent = 'Saving…';
      const ok = await opts.onSave?.(new File([blob], 'photo.jpg', { type: 'image/jpeg' }), extras);
      if (ok === false) { btn.disabled = false; btn.textContent = 'Save photo'; return; }
      close();
    } catch (e) {
      // An existing photo from another site cannot be re-saved by the browser (security rule): ask for the file instead
      toast(/tainted|insecure|SecurityError/i.test(String(e)) ? 'Please choose the picture file again to adjust it.' : (e.message || String(e)), true);
    }
  };
  load(source);
  return m;
}
