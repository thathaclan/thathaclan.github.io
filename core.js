/* =====================================================================
   CORE, state, permissions, money, metrics, UI helpers
   ===================================================================== */
'use strict';

const S = {
  api: null, me: null, data: null, view: 'board', ev: null, cur: 'ZAR',
  fx: { ...FX_FALLBACK_TO_ZAR }, fxLive: false, urlCache: {}, ledgerFilter: 'all', ledgerSearch: '',
  collapsed: new Set(), houseTree: null, confirmTab: 'queue', membersTab: 'pending', consoleTab: 'houses', reportRegion: 'ALL'
};
const VIEW_RENDER = {};
const hasDesktop = typeof window.desktop !== 'undefined';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduceMotion = () => document.body.classList.contains('no-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
const today = () => new Date().toISOString().slice(0, 10);
const initials = (n) => String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const fmtDate = (d, opts = { day: 'numeric', month: 'short', year: 'numeric' }) => d ? new Date(d.length === 10 ? d + 'T00:00:00' : d).toLocaleDateString('en-ZA', opts) : '-';
const fmtDateTime = (d) => d ? new Date(d).toLocaleString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';
const year = (d) => d ? String(d).slice(0, 4) : '';
function timeAgo(ts) {
  const s = Math.floor((Date.now() - new Date(ts).getTime()) / 1000);
  if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + ' min ago';
  if (s < 86400) return Math.floor(s / 3600) + ' h ago'; if (s < 604800) return Math.floor(s / 86400) + ' d ago';
  return fmtDate(ts);
}

// ---------------- Money ----------------
const SYM = { ZAR: 'R ', USD: '$', GBP: '£', EUR: '€', AUD: 'A$', CAD: 'C$', NZD: 'NZ$' };
function fmt(zar, cur = S.cur) {
  const v = (Number(zar) || 0) / (S.fx[cur] || 1);
  return (SYM[cur] || cur + ' ') + v.toLocaleString(cur === 'ZAR' ? 'en-ZA' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function fmtIn(amount, cur) {
  return (SYM[cur] || cur + ' ') + (Number(amount) || 0).toLocaleString(cur === 'ZAR' ? 'en-ZA' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
async function fetchLiveRates() {
  const syms = CURRENCIES.filter(c => c !== 'ZAR').join(',');
  for (const u of [`https://api.frankfurter.dev/v1/latest?base=ZAR&symbols=${syms}`, `https://api.frankfurter.app/latest?from=ZAR&to=${syms}`]) {
    try {
      const r = await fetch(u); if (!r.ok) continue;
      const d = await r.json();
      Object.entries(d.rates || {}).forEach(([k, v]) => { if (v > 0) S.fx[k] = 1 / v; });
      S.fxLive = true; return true;
    } catch (_) {}
  }
  return false;
}

// ---------------- Lookups ----------------
const D = () => S.data || { regions: [], grand: [], houses: [], people: [], events: [], exemptions: [], contributions: [], members: [], audit: [], announcements: [] };
const region = (code) => D().regions.find(r => r.code === code) || { code, name: code, flag: '🌍', currency: 'USD' };
const house = (id) => D().houses.find(h => h.id === id);
const grandOf = (houseId) => D().grand.find(g => g.id === house(houseId)?.grand_house_id);
const person = (id) => D().people.find(p => p.id === id);
const member = (id) => D().members.find(m => m.id === id);
const memberName = (id) => member(id)?.full_name || (id === S.me?.id ? S.me.full_name : 'Member');
const eventById = (id) => D().events.find(e => e.id === id);
const currentEvent = () => eventById(S.ev);
const activeHouses = () => D().houses.filter(h => !h.archived);
const housesOf = (gid) => activeHouses().filter(h => h.grand_house_id === gid).sort((a, b) => a.sort - b.sort);
const houseLabel = (id) => { const h = house(id); const g = grandOf(id); return h ? `${h.name}${g ? ' · ' + g.name : ''}` : '-'; };

// ---------------- Permissions (UI mirror of database rules) ----------------
const RANKN = (r) => ROLES[r]?.rank || 0;
const can = {
  rank: () => S.me?.status === 'approved' ? RANKN(S.me.role) : 0,
  super: () => can.rank() >= 5,
  clan: () => can.rank() >= 4,
  countryAdmin: () => can.rank() >= 3,
  rep: () => can.rank() >= 2,
  manageEvents: () => can.clan(),
  submit: (ev) => can.rank() >= 1 && ev && ev.status !== 'sealed',
  review: (c) => {
    if (!S.me || S.me.status !== 'approved') return false;
    const r = S.me.role;
    const scope = r === 'super_user' || r === 'clan_admin' || (r === 'country_admin' && S.me.admin_region === c.region_code);
    return scope && (c.submitted_by !== S.me.id || r === 'super_user');
  },
  reviewScope: (c) => { const r = S.me?.role; return r === 'super_user' || r === 'clan_admin' || (r === 'country_admin' && S.me.admin_region === c.region_code); },
  editContribution: (c) => eventById(c.event_id)?.status !== 'sealed' && c.status === 'submitted' && (c.submitted_by === S.me?.id || can.clan()),
  withdraw: (c) => eventById(c.event_id)?.status !== 'sealed' && ((c.submitted_by === S.me?.id && c.status === 'submitted') || can.clan()),
  editHouses: () => can.countryAdmin(),
  editTree: (houseId) => can.countryAdmin() || (can.rank() >= 1 && S.me.child_house_id === houseId),
  deletePerson: (p) => can.clan() || (can.rep() && S.me.child_house_id === p.child_house_id && !p.is_house_founder),
  manageMember: (t) => {
    if (!S.me || S.me.status !== 'approved' || !t) return false;
    const r = S.me.role;
    if (r === 'super_user') return true;
    if (r === 'clan_admin') return !['clan_admin', 'super_user'].includes(t.role) || t.id === S.me.id;
    if (r === 'country_admin') return t.region_code === S.me.admin_region && RANKN(t.role) < 3;
    if (r === 'house_rep') return t.child_house_id === S.me.child_house_id && t.role === 'member';
    return false;
  },
  assignable: () => {
    const r = S.me?.role; const out = ['member'];
    if (RANKN(r) >= 3) out.push('house_rep');
    if (RANKN(r) >= 4) out.push('country_admin');
    if (r === 'super_user') out.push('clan_admin', 'super_user');
    return out;
  },
  announce: () => can.countryAdmin(),
  audit: () => can.rep(),
  console: () => can.clan()
};

// ---------------- Event metrics ----------------
function eventMetrics(eventId) {
  const ev = eventById(eventId);
  const pledge = Number(ev?.pledge_per_house) || 0;
  const ex = new Map(D().exemptions.filter(x => x.event_id === eventId).map(x => [x.child_house_id, x.reason]));
  const contribs = D().contributions.filter(c => c.event_id === eventId);
  const conf = contribs.filter(c => c.status === 'confirmed');
  const pend = contribs.filter(c => c.status === 'submitted');
  const hs = activeHouses();
  const byHouse = {};
  hs.forEach(h => byHouse[h.id] = { id: h.id, confirmed: 0, pending: 0, n: 0, exempt: ex.has(h.id), reason: ex.get(h.id) });
  conf.forEach(c => { if (byHouse[c.child_house_id]) { byHouse[c.child_house_id].confirmed += Number(c.amount_zar); byHouse[c.child_house_id].n++; } });
  pend.forEach(c => { if (byHouse[c.child_house_id]) byHouse[c.child_house_id].pending += Number(c.amount_zar); });
  Object.values(byHouse).forEach(b => {
    b.status = b.exempt && b.confirmed === 0 ? 'exempt' : b.confirmed >= pledge && pledge > 0 ? 'full' : b.confirmed > 0 ? 'part' : b.pending > 0 ? 'await' : 'pending';
    if (pledge === 0 && b.confirmed > 0) b.status = 'full';
  });
  const counting = hs.filter(h => !byHouse[h.id].exempt);
  const target = counting.length * pledge;
  const collected = conf.reduce((a, c) => a + Number(c.amount_zar), 0);
  const pendingAmt = pend.reduce((a, c) => a + Number(c.amount_zar), 0);
  const regions = D().regions.map(r => {
    const rc = conf.filter(c => c.region_code === r.code);
    return { ...r, total: rc.reduce((a, c) => a + Number(c.amount_zar), 0), n: rc.length, pending: pend.filter(c => c.region_code === r.code).length,
      payers: new Set(rc.map(c => c.payer_name)).size, native: rc.reduce((a, c) => { a[c.currency] = (a[c.currency] || 0) + Number(c.amount); return a; }, {}) };
  });
  const grands = D().grand.map(g => {
    const gh = housesOf(g.id);
    const cnt = gh.filter(h => !byHouse[h.id].exempt);
    const col = gh.reduce((a, h) => a + byHouse[h.id].confirmed, 0);
    const tgt = cnt.length * pledge;
    const paid = gh.filter(h => ['full', 'part'].includes(byHouse[h.id].status)).length;
    return { ...g, houses: gh, total: gh.length, counting: cnt.length, paid, collected: col, target: tgt, pct: tgt > 0 ? Math.min(100, Math.round(col / tgt * 100)) : (col > 0 ? 100 : 0),
      complete: cnt.length > 0 && cnt.every(h => ['full'].includes(byHouse[h.id].status)) };
  });
  const methods = {};
  conf.forEach(c => { const k = c.method || 'Not specified'; methods[k] = methods[k] || { amt: 0, n: 0 }; methods[k].amt += Number(c.amount_zar); methods[k].n++; });
  const st = (s) => Object.values(byHouse).filter(b => b.status === s).length;
  const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
  return {
    ev, pledge, byHouse, contribs, conf, pend, target, collected, pendingAmt, regions, grands, methods,
    pct: target > 0 ? Math.min(100, Math.round(collected / target * 100)) : 0,
    totalHouses: hs.length, counting: counting.length, full: st('full'), part: st('part'), await: st('await'), pendingHouses: st('pending') + st('await'), exempt: st('exempt'),
    paidHouses: st('full') + st('part'), grandDone: grands.filter(g => g.complete).length,
    shortfall: Math.max(0, target - collected), avgPaid: (st('full') + st('part')) ? collected / (st('full') + st('part')) : 0,
    today: conf.filter(c => c.reviewed_at && new Date(c.reviewed_at) >= startOfDay).reduce((a, c) => a + Number(c.amount_zar), 0)
  };
}
const myReviewQueue = () => D().contributions.filter(c => c.status === 'submitted' && can.reviewScope(c) && eventById(c.event_id)?.status !== 'sealed');

// ---------------- UI helpers ----------------
function toast(msg, bad = false) {
  const t = $('#toast'); $('#toast-msg').textContent = msg;
  t.classList.toggle('bad', !!bad); t.classList.add('show'); clearTimeout(window._tt);
  window._tt = setTimeout(() => t.classList.remove('show'), bad ? 5000 : 3200);
}
// Large export libraries load only when a report is saved, not at start-up (they are ~600 KB).
const lazyScripts = {};
function loadVendor(file) {
  if (lazyScripts[file]) return lazyScripts[file];
  const ref = document.querySelector('script[src$="supabase.js"]');
  const src = ref ? ref.getAttribute('src').replace(/supabase\.js$/, file) : 'vendor/' + file;
  return lazyScripts[file] = new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => { delete lazyScripts[file]; rej(new Error('Could not load ' + file + ', check your connection.')); }; document.head.appendChild(s); });
}
// Colour themes: [id, name, swatch class, phone status-bar colour]
const THEMES = [['green', 'Thatha Green', 'sw-green', '#072826'], ['dark', 'Midnight', 'sw-dark', '#0B0B0C'], ['light', 'Ivory', 'sw-light', '#FAF8F3'], ['yellow', 'Heritage Gold', 'sw-yellow', '#F4A91E'],
  ['royal', 'Royal Blue', 'sw-royal', '#0A1633'], ['ocean', 'Ocean', 'sw-ocean', '#052430'], ['wine', 'Burgundy', 'sw-wine', '#2A0812'], ['amethyst', 'Amethyst', 'sw-amethyst', '#1C0E30'],
  ['forest', 'Forest', 'sw-forest', '#0C2114'], ['earth', 'Earth', 'sw-earth', '#24170C'], ['sky', 'Sky', 'sw-sky', '#F4F9FF'], ['rose', 'Rose', 'sw-rose', '#FFF7F9']];
async function act(fn, okMsg) {
  try { const r = await fn(); if (okMsg) toast(okMsg); await refresh(); return r ?? true; }
  catch (e) { console.error(e); toast(e.message || String(e), true); return false; }
}
function openModal(html, opts = {}) {
  const root = $('#modal-root');
  const m = document.createElement('div');
  m.className = 'modal';
  m.innerHTML = `<div class="modal-card ${opts.wide ? 'wide' : ''} ${opts.danger ? 'danger' : ''}">${html}</div>`;
  m.addEventListener('mousedown', e => { if (e.target === m && !opts.sticky) closeModal(m); });
  root.appendChild(m);
  hydrateImages(m);   // pictures inside windows (e.g. the photo in a person's form) load like everywhere else
  // On phones, jumping straight into a field pops the keyboard over the form, so only desktops auto-focus.
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) setTimeout(() => m.querySelector('input:not([type=hidden]):not([disabled]), textarea, select')?.focus({ preventScroll: true }), 60);
  return m;
}
function closeModal(m) { (m || $('#modal-root .modal:last-child'))?.remove(); }
function formData(el) {
  const o = {};
  $$('[name]', el).forEach(i => { if (i.type === 'checkbox') o[i.name] = i.checked; else if (i.type !== 'file') o[i.name] = i.value.trim(); });
  return o;
}
function confirmBox(title, body, okLabel = 'Confirm', danger = false, withReason = null) {
  return new Promise(res => {
    const m = openModal(`<h3>${esc(title)}</h3><p class="mdesc">${body}</p>
      ${withReason ? `<label class="field" style="margin-top:14px"><span>${esc(withReason)}</span><textarea name="reason" rows="3"></textarea></label>` : ''}
      <div class="modal-actions"><button class="btn btn-ghost" data-x>Cancel</button><button class="btn ${danger ? 'btn-danger' : 'btn-gold'}" data-ok>${esc(okLabel)}</button></div>`, { danger });
    m.querySelector('[data-x]').onclick = () => { closeModal(m); res(null); };
    m.querySelector('[data-ok]').onclick = () => { const r = withReason ? m.querySelector('[name=reason]').value.trim() : true; closeModal(m); res(r); };
  });
}
function animateNumber(el, to, formatter, dur = 1200) {
  if (!el) return;
  const from = el._val ?? 0; el._val = to;
  if (reduceMotion() || from === to) { el.textContent = formatter(to); return; }
  const t0 = performance.now(); cancelAnimationFrame(el._raf);
  const step = (t) => { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 4); el.textContent = formatter(from + (to - from) * e); if (p < 1) el._raf = requestAnimationFrame(step); };
  el._raf = requestAnimationFrame(step);
}
function countUpAll(root) {
  $$('[data-count]', root).forEach(el => {
    const to = Number(el.dataset.count); const kind = el.dataset.kind;
    const f = kind === 'money' ? (v) => fmt(v) : kind === 'pct' ? (v) => Math.round(v) + '%' : (v) => Math.round(v).toString();
    el._val = 0; animateNumber(el, to, f, 1400);
  });
  requestAnimationFrame(() => $$('[data-w]', root).forEach(el => el.style.width = el.dataset.w + '%'));
  requestAnimationFrame(() => $$('[data-h]', root).forEach(el => el.style.height = el.dataset.h + 'px'));
  requestAnimationFrame(() => $$('[data-off]', root).forEach(el => el.style.strokeDashoffset = el.dataset.off));
}
function showTip(html, x, y) {
  const t = $('#tooltip'); t.innerHTML = html; t.classList.remove('hidden');
  const r = t.getBoundingClientRect();
  t.style.left = Math.min(innerWidth - r.width - 10, x + 14) + 'px';
  t.style.top = Math.max(10, y - r.height - 12) + 'px';
}
const FLAG_FILE = { SA: 'za', UK: 'gb', ZW: 'zw', AU: 'au' };
function flag(code, h = 14) { return `<img class="flag-img" src="${FLAG_FILE[code] || 'globe'}.svg" alt="${esc(code)}" style="height:${h}px;width:auto;vertical-align:-2px;border-radius:2px;box-shadow:0 0 0 1px rgba(0,0,0,.15);display:inline-block">`; }
function fmtShort(zar, cur = S.cur) { const v = (Number(zar) || 0) / (S.fx[cur] || 1); return (SYM[cur] || cur + ' ') + Math.round(v).toLocaleString(cur === 'ZAR' ? 'en-ZA' : 'en-US'); }
const hideTip = () => $('#tooltip').classList.add('hidden');

function methodOptions(selected) {
  const known = PAYMENT_METHODS.some(([, l]) => l.includes(selected));
  return `<option value="">Select payment method…</option>` + (selected && !known ? `<option selected>${esc(selected)}</option>` : '') +
    PAYMENT_METHODS.map(([g, l]) => `<optgroup label="${esc(g)}">${l.map(o => `<option ${o === selected ? 'selected' : ''}>${esc(o)}</option>`).join('')}</optgroup>`).join('');
}
function houseOptions(selected, { includeEmpty = true, emptyLabel = 'Select your Children House…' } = {}) {
  return (includeEmpty ? `<option value="">${esc(emptyLabel)}</option>` : '') + D().grand.map(g => `<optgroup label="${esc(g.name)} Grand House">${housesOf(g.id).map(h => `<option value="${h.id}" ${h.id === selected ? 'selected' : ''}>${esc(h.name)}</option>`).join('')}</optgroup>`).join('');
}
function regionOptions(selected) { return D().regions.map(r => `<option value="${r.code}" ${r.code === selected ? 'selected' : ''}>${esc(r.name)}</option>`).join(''); }
function roleBadge(role) { return `<span class="role-badge ${role === 'super_user' ? 'super' : ''}">${esc(ROLES[role]?.label || role)}</span>`; }
function statusChip(s) {
  const m = { confirmed: ['ok', '✓ Confirmed'], submitted: ['wait', '● Awaiting confirmation'], rejected: ['bad', '✕ Rejected'], approved: ['ok', 'Approved'], pending: ['wait', 'Pending approval'], suspended: ['bad', 'Suspended'], open: ['ok', 'Open'], sealed: ['seal', '🔒 Sealed'] }[s] || ['', s];
  return `<span class="chip ${m[0]}">${m[1]}</span>`;
}
// Stored pictures are private: the server hands out links that expire after an hour.
// Links are cached for 45 minutes, then fetched afresh.
const URL_TTL = 45 * 60 * 1000;
// Signed picture links are cached on the device for 45 minutes, so the same link is reused
// (the browser then serves the picture from its own cache) and pages open without re-signing.
const URL_STORE = 'thatha_urls_v1';
(function loadUrlCache() { try { const o = JSON.parse(localStorage.getItem(URL_STORE) || '{}'); const now = Date.now(); for (const k in o) if (o[k] && now - o[k].at < URL_TTL) S.urlCache[k] = o[k]; } catch (_) {} })();
let urlSaveT = null;
function saveUrlCache() { clearTimeout(urlSaveT); urlSaveT = setTimeout(() => { try { const o = {}; for (const k in S.urlCache) if (typeof S.urlCache[k] === 'object') o[k] = S.urlCache[k]; localStorage.setItem(URL_STORE, JSON.stringify(o)); } catch (_) {} }, 400); }
let urlBatch = null;
function signBatched(ref) {
  if (!S.api.fileUrls) return S.api.fileUrl(ref);
  if (!urlBatch) {
    urlBatch = { refs: new Map() };
    const b = urlBatch;
    setTimeout(async () => {
      urlBatch = null;
      let got = {};
      try { got = await S.api.fileUrls([...b.refs.keys()]); } catch (_) {}
      for (const [r, waiters] of b.refs) waiters.forEach(w => w(got[r] || null));
    }, 15);
  }
  return new Promise(res => { const l = urlBatch.refs.get(ref) || []; l.push(res); urlBatch.refs.set(ref, l); }).then(u => u || S.api.fileUrl(ref));
}
async function resolveUrl(ref, fresh = false) {
  if (!ref) return '';
  if (/^(data:|https?:|blob:)/.test(ref)) return ref;            // already a usable address
  const c = S.urlCache[ref];
  if (!fresh && c && (typeof c === 'string' || Date.now() - c.at < URL_TTL)) return typeof c === 'string' ? c : c.url;
  try { const u = fresh ? await S.api.fileUrl(ref) : await signBatched(ref); S.urlCache[ref] = { url: u, at: Date.now() }; saveUrlCache(); return u; } catch (_) { delete S.urlCache[ref]; return ''; }
}
// Load a picture before showing it; keep the initials if it cannot be shown
function loadImg(u) { return new Promise(res => { if (!u) return res(false); const i = new Image(); i.onload = () => res(i.naturalWidth > 0); i.onerror = () => res(false); i.src = u; }); }
const shownPics = new Map();   // pictures already seen on this visit: shown at once, with no flash of initials
function putPicture(el, u) {
  if (el.tagName.toLowerCase() === 'image') el.setAttribute('href', u);   // a face drawn inside an SVG
  else { el.style.backgroundImage = `url("${u}")`; el.textContent = ''; }
  el.classList.add('has-pic');
}
async function showPicture(el, ref) {
  const seen = shownPics.get(ref);
  if (seen && Date.now() - seen.at < URL_TTL) { putPicture(el, seen.u); return true; }
  let u = await resolveUrl(ref);
  let ok = await loadImg(u);
  if (!ok && u) { u = await resolveUrl(ref, true); ok = await loadImg(u); }   // expired link? try a fresh one
  if (ok) { shownPics.set(ref, { u, at: Date.now() }); putPicture(el, u); return true; }
  S.badPics = S.badPics || new Set(); S.badPics.add(ref);
  return false;
}
// The logo's light sweep is cut to the logo's own shape, so each logo tells its sweep which picture to follow.
function logoMasks(root = document) {
  $$('.brand-plaque, .logo-medallion', root).forEach(w => { const i = w.querySelector('img'); if (i && i.src) w.style.setProperty('--logo-mask', `url("${i.src}")`); });
  if (root !== document && root.closest) { const w = root.closest('.brand-plaque, .logo-medallion'); if (w) logoMasks(w.parentElement); }
}
function hydrateImages(root = document) {
  logoMasks(root);
  $$('[data-img]', root).forEach(async el => {
    if (el.dataset.imgDone === el.dataset.img) return;
    el.dataset.imgDone = el.dataset.img;
    if (await showPicture(el, el.dataset.img)) return;
    if (el.dataset.imgAlt && el.dataset.imgAlt !== el.dataset.img) await showPicture(el, el.dataset.imgAlt);
  });
}
// Whatever adds a picture to the page, it loads by itself, so nobody is left showing initials by mistake
new MutationObserver(muts => { for (const m of muts) for (const n of m.addedNodes) if (n.nodeType === 1 && (n.matches('[data-img]') || n.querySelector('[data-img]'))) hydrateImages(n.parentElement || n); })
  .observe(document.documentElement, { childList: true, subtree: true });
function eventOptions(selected) {
  return D().events.slice().sort((a, b) => (b.start_date || '').localeCompare(a.start_date || '')).map(e =>
    `<option value="${e.id}" ${e.id === selected ? 'selected' : ''}>${e.status === 'sealed' ? '🔒 ' : '● '}${esc(e.title)} · ${fmtDate(e.start_date, { month: 'short', year: 'numeric' })}</option>`).join('');
}
function eventPicker(label = 'Viewing event') {
  if (!D().events.length) return '';
  return `<div class="event-picker"><span class="eyebrow" style="letter-spacing:.14em">${label}</span><select onchange="setEvent(this.value)">${eventOptions(S.ev)}</select></div>`;
}
function sealedBanner(ev) {
  if (!ev || ev.status !== 'sealed') return '';
  return `<div class="banner sealed"><div class="seal-medal"><svg viewBox="0 0 24 24" fill="none" stroke-width="2"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/></svg></div>
    <div style="flex:1;min-width:220px"><b>This event is sealed</b>, sealed ${fmtDateTime(ev.sealed_at)} by ${esc(memberName(ev.sealed_by))}. Records are permanent and cannot be altered.
    <div class="hash">Fingerprint (SHA-256): ${esc(ev.seal_hash || '')}</div></div>
    <button class="btn btn-ghost sm" onclick="verifySeal('${ev.id}')">Verify fingerprint</button></div>`;
}
async function verifySeal(id) {
  try { const ok = await S.api.verifySeal(id); toast(ok ? '✓ Fingerprint verified, the sealed record is intact.' : '✕ Fingerprint mismatch, investigate immediately.', !ok); }
  catch (e) { toast(e.message, true); }
}
function setEvent(id) { S.ev = id; S.evChosen = true; try { localStorage.setItem('thatha_event', id); } catch (_) {} renderView(); renderChrome(); }

// ---------------- Profile picture & personal preferences ----------------
function avatarHTML(p, cls = '', attrs = '') {
  const img = p?.avatar_url || p?.alt_url || '';
  const alt = p?.avatar_url && p?.alt_url && p.alt_url !== p.avatar_url ? p.alt_url : '';
  return `<div class="avatar ${cls}" ${img ? `data-img="${esc(img)}"` : ''} ${alt ? `data-img-alt="${esc(alt)}"` : ''} ${attrs}>${esc(initials(p?.full_name))}</div>`;
}
const PREF_DEFAULTS = { start: 'board', currency: 'ZAR', text: 'normal', density: 'comfortable', motion: true, notify: {} };
function prefs() { const p = Object.assign({}, PREF_DEFAULTS, S.me?.prefs || {}); p.start = S.me?.prefs?.start2 || PREF_DEFAULTS.start; p.notify = Object.assign({}, S.me?.prefs?.notify || {}); return p; }
async function savePrefs(patch, msg) {
  const next = Object.assign({}, S.me?.prefs || {}, patch);
  if (patch.notify) next.notify = Object.assign({}, S.me?.prefs?.notify || {}, patch.notify);
  S.me.prefs = next; applyPrefs();
  try { await S.api.updateMyProfile({ prefs: next }); if (msg) toast(msg); } catch (e) { toast(e.message || String(e), true); }
}
function applyPrefs(first = false) {
  const p = prefs(), root = document.documentElement;
  root.dataset.text = p.text; root.dataset.density = p.density;
  const mt = $('#motion-toggle'); if (mt && mt.checked !== !!p.motion) { mt.checked = !!p.motion; mt.onchange?.(); }
  if (first && p.currency && p.currency !== S.cur) { const b = $(`#currency-switcher button[data-curr="${p.currency}"]`); b?.click(); }
}
// Who on the portal is linked to this person in the tree (S.me included)
function linkedMember(p) {
  if (!p?.id) return null;
  if (S.me?.person_id === p.id) return S.me;
  return D().members.find(m => m.person_id === p.id && m.status === 'approved') || null;
}
// A person in the tree whose account is not linked yet: the one member of the same house with exactly the same name.
// Only used to show a face, and only when there is no doubt who it is.
function nameTwinMember(p) {
  if (!p?.id || !p.child_house_id || p.is_deceased) return null;
  const norm = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' '), n = norm(p.full_name);
  const same = (x) => x.child_house_id === p.child_house_id && norm(x.full_name) === n;
  const ms = D().members.filter(m => m.status === 'approved' && same(m));
  return n && ms.length === 1 && !ms[0].person_id && D().people.filter(same).length === 1 ? ms[0] : null;
}
// Pictures of a person in the tree, best first: their own profile picture, then their family-tree photo
function personPics(p) {
  return [...new Set([linkedMember(p)?.avatar_url, p?.photo_url, nameTwinMember(p)?.avatar_url].filter(Boolean))];
}
const picAttrs = ([img, alt]) => `${img ? `data-img="${esc(img)}"` : ''} ${alt ? `data-img-alt="${esc(alt)}"` : ''}`;
function personFace(p, cls = '') { const [img, alt] = personPics(p); return avatarHTML({ full_name: p?.full_name, avatar_url: img, alt_url: alt }, cls); }
// A member's picture: their profile photo, else their family-tree photo
function memberPic(x) { return x?.avatar_url || person(x?.person_id)?.photo_url || ''; }
function memberAvatar(idOrMember, cls = '') {
  const x = typeof idOrMember === 'string' ? (member(idOrMember) || (idOrMember === S.me?.id ? S.me : null)) : idOrMember;
  const pic = memberPic(x);
  return avatarHTML({ full_name: x?.full_name || '?', avatar_url: pic, alt_url: person(x?.person_id)?.photo_url || '' }, cls + (pic && x?.id ? ' tap-av' : ''), x?.id ? `data-mid="${x.id}"` : '');
}

// An empty box never fails silently: say what is missing and put the cursor there
function nudgeEmpty(el, msg) {
  toast(msg || 'Type something first.', true);
  if (!el) return;
  el.focus(); el.classList.remove('nudge'); void el.offsetWidth; el.classList.add('nudge');
  setTimeout(() => el.classList.remove('nudge'), 600);
}

// Houses exempt from an event (for example the bereaved house): always shown clearly, never hidden in small print
function exemptList(evId) {
  return D().exemptions.filter(x => x.event_id === evId).map(x => ({ h: house(x.child_house_id), g: grandOf(x.child_house_id), reason: x.reason && x.reason !== 'Exempt' ? x.reason : '' }))
    .filter(x => x.h).sort((a, b) => (a.g?.sort || 0) - (b.g?.sort || 0) || a.h.name.localeCompare(b.h.name));
}
function exemptBanner(ev, opts = {}) {
  if (!ev) return '';
  const list = exemptList(ev.id);
  if (!list.length) return opts.empty && can.manageEvents() && ev.status !== 'sealed' ? `<div class="exempt-band none"><i>🕊️</i><div><b>No houses are exempt from ${esc(ev.title)}</b><small>Exempt a house from its card in Contributions, for example the bereaved house.</small></div></div>` : '';
  return `<div class="exempt-band ${opts.compact ? 'compact' : ''}"><i>🕊️</i>
    <div class="exempt-main"><b>${list.length === 1 ? '1 house is' : list.length + ' houses are'} exempt from ${esc(ev.title)}</b><small>Not expected to contribute, and not counted in the target.</small>
      <div class="exempt-chips">${list.map(x => `<button class="exempt-chip" onclick="S.ledgerFilter='all';S.flashHouse='${x.h.id}';go('ledger')" title="Open in Contributions"><b>${esc(x.h.name)}</b>${x.g ? `<span>${esc(x.g.name)}</span>` : ''}${x.reason ? `<em>${esc(x.reason)}</em>` : ''}</button>`).join('')}</div></div>
    ${opts.compact ? '' : `<button class="btn btn-ghost sm" onclick="copyOut(exemptText(eventById('${ev.id}')))">Copy</button>`}</div>`;
}
function exemptText(ev) {
  const list = exemptList(ev.id);
  return [`*🕊️ Exempt from ${ev.title}*`, list.length ? `_${list.length} house${list.length === 1 ? '' : 's'}, not expected to contribute_` : '_No houses are exempt._', '', ...list.map(x => `• *${x.h.name}*${x.g ? ' (' + x.g.name + ')' : ''}${x.reason ? ': ' + x.reason : ''}`)].join('\n');
}

// The page the app opens on: the Family Wall, unless the member chose another start page in Settings
const homeView = () => prefs().start || 'board';
