/* Ambient particles, celebration bursts, spotlight & tilt */
'use strict';

const Particles = (() => {
  const cv = document.getElementById('particles'), ctx = cv.getContext('2d');
  let W, H, pts = [], mouse = { x: -999, y: -999 }, running = true;
  const light = () => ['light', 'yellow'].includes(document.documentElement.dataset.theme);
  function resize() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(120, W * H / 15000));
    pts = Array.from({ length: n }, () => spawn(true));
  }
  function spawn(any) { return { x: Math.random() * W, y: any ? Math.random() * H : H + 10, r: Math.random() * 1.8 + .4, vy: -(Math.random() * .25 + .05), vx: (Math.random() - .5) * .15, tw: Math.random() * 6.3, ts: Math.random() * .03 + .008 }; }
  function frame() {
    if (!running) return;
    ctx.clearRect(0, 0, W, H);
    const L = light();
    for (const p of pts) {
      p.x += p.vx; p.y += p.vy; p.tw += p.ts;
      if (p.y < -10) Object.assign(p, spawn(false));
      const a = .25 + Math.sin(p.tw) * .25 + .25;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4);
      if (L) { g.addColorStop(0, `rgba(201,131,11,${a})`); g.addColorStop(.4, `rgba(7,40,38,${a * .25})`); g.addColorStop(1, 'rgba(7,40,38,0)'); }
      else { g.addColorStop(0, `rgba(255,231,163,${a})`); g.addColorStop(.4, `rgba(244,169,30,${a * .5})`); g.addColorStop(1, 'rgba(244,169,30,0)'); }
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 4, 0, 6.283); ctx.fill();
      const dx = p.x - mouse.x, dy = p.y - mouse.y, dd = dx * dx + dy * dy;
      if (dd < 22000) { ctx.strokeStyle = L ? `rgba(7,40,38,${(1 - dd / 22000) * .25})` : `rgba(244,169,30,${(1 - dd / 22000) * .35})`; ctx.lineWidth = .6; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke(); }
    }
    requestAnimationFrame(frame);
  }
  addEventListener('resize', resize);
  addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
  function set(on) { if (on && !running) { running = true; requestAnimationFrame(frame); } else if (!on) { running = false; ctx.clearRect(0, 0, W, H); } }
  document.addEventListener('visibilitychange', () => set(!document.hidden && !document.body.classList.contains('no-motion')));
  resize(); requestAnimationFrame(frame);
  return { set };
})();

const Burst = (() => {
  const cv = document.getElementById('fx-burst'); let parts = [], on = false;
  function at(x, y, n = 40) {
    if (reduceMotion()) return;
    const ctx = cv.getContext('2d'); cv.width = innerWidth; cv.height = innerHeight;
    const colors = ['#FFE7A3', '#F4A91E', '#FBC558', '#FFFFFF', '#34D399'];
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = Math.random() * 6 + 2; parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 2, life: 1, r: Math.random() * 3 + 1.5, c: colors[i % 5], rot: Math.random() * 6, star: Math.random() > .6 }); }
    if (on) return; on = true;
    const step = () => {
      ctx.clearRect(0, 0, cv.width, cv.height);
      parts = parts.filter(p => p.life > 0);
      for (const p of parts) {
        p.x += p.vx; p.y += p.vy; p.vy += .16; p.vx *= .985; p.life -= .016; p.rot += .1;
        ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.c; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        if (p.star) { ctx.beginPath(); for (let k = 0; k < 4; k++) { ctx.rotate(Math.PI / 2); ctx.lineTo(0, p.r * 2.4); ctx.lineTo(p.r * .5, p.r * .5); } ctx.fill(); } else ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      if (parts.length) requestAnimationFrame(step); else { on = false; ctx.clearRect(0, 0, cv.width, cv.height); }
    };
    requestAnimationFrame(step);
  }
  function big(n = 6) { for (let i = 0; i < n; i++) setTimeout(() => at(Math.random() * innerWidth, innerHeight * .25 + Math.random() * 220, 55), i * 170); }
  return { at, big };
})();

document.addEventListener('mousemove', (e) => {
  const c = e.target.closest?.('.card.spot');
  if (c) { const r = c.getBoundingClientRect(); c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px'); }
  const v = document.querySelector('.view.active .vault');
  if (v && !reduceMotion()) {
    const r = v.getBoundingClientRect();
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
      const px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5;
      v.style.transform = `perspective(900px) rotateY(${px * 6}deg) rotateX(${-py * 6}deg)`;
    } else v.style.transform = '';
  }
});
