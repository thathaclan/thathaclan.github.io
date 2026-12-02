/* =====================================================================
   APP — boot, authentication, navigation, chrome, live sync, themes
   ===================================================================== */
'use strict';

const ICONS = {
  dashboard: '<path d="M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z"/>',
  events: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18M8 15h3"/>',
  lineage: '<path d="M12 3v5M12 8H5v5M12 8h7v5M5 13v3M19 13v3M12 8v8"/><circle cx="12" cy="3" r="1.6"/><circle cx="5" cy="18" r="2"/><circle cx="12" cy="18" r="2"/><circle cx="19" cy="18" r="2"/>',
  ledger: '<path d="M4 4h16v16H4zM4 9h16M9 9v11"/>',
  confirm: '<path d="M9 12l2 2 4-4"/><path d="M12 3l7 3v6c0 4.5-3 8-7 9-4-1-7-4.5-7-9V6z"/>',
  reports: '<path d="M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6"/>',
  members: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><circle cx="17" cy="9" r="2.6"/><path d="M16 14.6c2.6.2 4.5 1.9 5.2 4.9"/>',
  console: '<path d="M12 2l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 14.4 7.2 17l.9-5.4L4.2 7.7l5.4-.8z"/>',
  profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>'
};
const NAV = [
  { sec: 'Clan' },
  { id: 'dashboard', label: 'Dashboard', min: 1 },
  { id: 'events', label: 'Events & History', min: 1 },
  { id: 'lineage', label: 'Family Tree', min: 1 },
  { id: 'ledger', label: 'Contributions', min: 1 },
  { id: 'reports', label: 'Reports by Country', min: 1 },
  { sec: 'Administration', min: 2 },
  { id: 'confirm', label: 'Confirm Payments', min: 3 },
  { id: 'members', label: 'Members & Approvals', min: 2 },
  { id: 'console', label: 'Super Console', min: 4, label4: 'Clan Administration' },
  { sec: 'You' },
  { id: 'profile', label: 'Profile & Themes', min: 1 }
];
const TITLES = { dashboard: 'Dashboard', events: 'Events & History', lineage: 'Family Tree', ledger: 'Contributions', reports: 'Reports', confirm: 'Confirm Payments', members: 'Members', console: 'Super Console', profile: 'Profile & Themes' };

// ---------------- Connection ----------------
// Built-in settings come encoded from config.js and are never shown on screen.
function builtInConnection() {
  const cfg = window.THATHA_CONFIG || {};
  if (cfg.c) { try { return JSON.parse(decodeURIComponent(escape(atob(cfg.c)))); } catch (_) { return {}; } }
  return { url: cfg.supabaseUrl || '', key: cfg.supabaseAnonKey || '', siteUrl: cfg.siteUrl || '' };
}
function connection() {
  const b = builtInConnection();
  let saved = {};
  // A per-device override is only honoured when no connection is built in (first-time setup / demo).
  if (!b.url) { try { saved = JSON.parse(localStorage.getItem('thatha_conn') || '{}'); } catch (_) {} }
  return { url: saved.url || b.url || '', key: saved.key || b.key || '', siteUrl: saved.siteUrl || b.siteUrl || '', forceDemo: !!saved.forceDemo, builtIn: !!b.url };
}
const maskRef = (url) => { const m = /^https:\/\/([a-z0-9]+)\./.exec(url || ''); return m ? `${m[1].slice(0, 4)}\u2026${m[1].slice(-3)}` : 'not set'; };
function connectionForm() {
  const c = connection();
  if (c.builtIn && !can.super()) return;
  if (c.builtIn) {
    const m = openModal(`<h3>Database connection</h3>
      <p class="mdesc">This app is permanently connected to the clan's live database. The connection details are built into the app and are not displayed. To change them, update the app's configuration and republish it.</p>
      <dl class="kv"><dt>Status</dt><dd>${S.api.mode === 'supabase' ? 'Connected \u2713' : 'Not connected'}</dd><dt>Project</dt><dd class="mono">${esc(maskRef(c.url))}</dd><dt>Live sync</dt><dd>${esc(S.api.realtimeStatus || 'connecting')}</dd></dl>
      <div class="modal-actions"><button class="btn btn-gold" data-x>Close</button></div>`);
    m.querySelector('[data-x]').onclick = () => closeModal(m);
    return;
  }
  const m = openModal(`<h3>Database connection</h3>
    <p class="mdesc">First-time setup: enter the Supabase project details. They are stored only on this device and are not shown again.</p>
    <div class="form-grid" style="margin-top:14px">
      <label class="field full"><span>Project URL</span><input name="url" type="password" autocomplete="off" placeholder="https://xxxx.supabase.co"></label>
      <label class="field full"><span>Publishable key</span><input name="key" type="password" autocomplete="off" placeholder="sb_publishable_\u2026"></label>
      <label class="field full"><span>Web address of the portal</span><input name="siteUrl" type="url" autocomplete="off" placeholder="https://\u2026"></label>
    </div>
    <div class="modal-actions"><button class="btn btn-ghost" data-x>Cancel</button><button class="btn btn-gold" data-ok>Save &amp; reconnect</button></div>`);
  m.querySelector('[data-x]').onclick = () => closeModal(m);
  m.querySelector('[data-ok]').onclick = () => {
    const f = formData(m);
    if (!/^https:\/\/.+/.test(f.url)) return toast('The project URL must start with https://', true);
    localStorage.setItem('thatha_conn', JSON.stringify({ url: f.url, key: f.key, siteUrl: f.siteUrl }));
    location.reload();
  };
}

// ---------------- Refresh cycle ----------------
let refreshing = null, dirty = false;
async function refresh() {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    setSync('busy');
    try {
      S.me = await S.api.myProfile();
      S.data = await S.api.loadAll();
      if (S.me) { const fresh = S.data.members.find(m => m.id === S.me.id); if (fresh && fresh.email !== undefined) S.me = { ...S.me, ...fresh }; }
      pickEvent();
      if (!S.me || S.me.status !== 'approved') { showAuth(); }
      else { showShell(); renderChrome(); renderView(); }
      setSync('ok');
    } catch (e) { console.error(e); setSync('off'); toast('Could not reach the database: ' + e.message, true); }
    finally { refreshing = null; }
  })();
  return refreshing;
}
function pickEvent() {
  const evs = D().events;
  if (S.ev && evs.some(e => e.id === S.ev)) return;
  let saved = null; try { saved = localStorage.getItem('thatha_event'); } catch (_) {}
  const open = evs.filter(e => e.status === 'open').sort((a, b) => (b.start_date || '').localeCompare(a.start_date || ''));
  S.ev = evs.some(e => e.id === saved) ? saved : (open[0] || evs[0])?.id || null;
}
function onRemoteChange() {
  const busy = $('#modal-root .modal') || (document.activeElement && document.activeElement.closest('#main') && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName));
  if (busy) { dirty = true; return; }
  refresh();
}
setInterval(() => { if (dirty && !$('#modal-root .modal') && !(document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))) { dirty = false; refresh(); } }, 2500);
function setSync(state) {
  const dot = $('#sync-dot'), txt = $('#sync-text');
  if (!dot) return;
  dot.className = 'sync-dot ' + (state === 'busy' ? 'busy' : state === 'off' ? 'off' : '');
  txt.textContent = state === 'busy' ? 'Syncing…' : state === 'off' ? 'Offline' : S.api?.mode === 'demo' ? 'Demo mode · saved on this device' : 'Live · synced worldwide';
}

// ---------------- Auth screens ----------------
function showAuth() {
  $('#shell').classList.add('hidden'); $('#bottomnav').style.display = 'none'; $('#appbar').style.visibility = 'hidden';
  const a = $('#auth'); a.classList.remove('hidden');
  if (S.me && S.me.status !== 'approved') return renderPending(a);
  renderSignIn(a, a.dataset.tab || 'signin');
}
function showShell() {
  $('#auth').classList.add('hidden'); $('#shell').classList.remove('hidden');
  $('#bottomnav').style.display = ''; $('#appbar').style.visibility = '';
}
function authCardHead(title, lead) {
  return `<div class="brand-plaque"><img src="${esc(S.data?.settings?.logo || 'logo.png')}" alt="Thatha Descendants"/><div class="plaque-shine"></div></div>
    <h2>${title}</h2><p class="lead">${lead}</p>`;
}
function renderSignIn(a, tab) {
  a.dataset.tab = tab;
  const demo = S.api.mode === 'demo';
  const accounts = demo ? S.api.demoAccounts() : [];
  a.innerHTML = `<div class="auth-card">
    ${authCardHead('Clan Treasury &amp; Family Tree', 'The Charles Thatha Ncube family portal — for descendants in South Africa, the UK, Zimbabwe and around the world.')}
    <div class="auth-tabs"><div class="seg"><button class="${tab === 'signin' ? 'on' : ''}" onclick="renderSignIn($('#auth'),'signin')">Sign in</button><button class="${tab === 'register' ? 'on' : ''}" onclick="renderSignIn($('#auth'),'register')">Register</button></div></div>
    <div id="auth-body"></div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-top:18px;gap:10px;flex-wrap:wrap">
      <span class="t-muted" style="font-size:11.5px">${demo ? '<b class="t-warn">Demo mode</b> · data stays on this device' : '🔒 Secured by Supabase'}</span>
      ${demo ? '<button class="linkish" onclick="connectionForm()">Database connection</button>' : ''}
    </div>
  </div>`;
  const body = $('#auth-body');
  if (tab === 'signin') {
    body.innerHTML = `<form id="signin-form" class="space-y-3" onsubmit="event.preventDefault();doSignIn(this)">
      <label class="field"><span>E-mail</span><input name="email" type="email" autocomplete="username" required></label>
      <label class="field"><span>Password</span><input name="password" type="password" autocomplete="current-password" required></label>
      <div id="auth-msg"></div>
      <button class="btn btn-gold shine" style="width:100%;margin-top:6px">Sign in</button>
      <div style="text-align:center"><button type="button" class="linkish" onclick="doReset()">Forgot password?</button></div>
    </form>
    ${demo ? `<div style="margin-top:18px"><div class="eyebrow" style="justify-content:center">Try a demo account · password demo1234</div>
      <div class="demo-accounts">${accounts.map(x => `<button onclick="doSignIn(null,'${esc(x.email)}')"><b>${esc(x.name)}</b><small>${esc(ROLES[x.role].label)}${x.status !== 'approved' ? ' · ' + x.status : ''}</small></button>`).join('')}</div>
      <div style="text-align:center;margin-top:10px"><button class="linkish" onclick="resetDemo()">Reset demo data</button></div></div>` : ''}`;
  } else {
    body.innerHTML = `<form class="form-grid" onsubmit="event.preventDefault();doRegister(this)">
      <label class="field full"><span>Full name</span><input name="full_name" required placeholder="As known in the family"></label>
      <label class="field"><span>E-mail</span><input name="email" type="email" required autocomplete="username"></label>
      <label class="field"><span>Phone / WhatsApp</span><input name="phone" type="tel" placeholder="+27 …"></label>
      <label class="field"><span>Password</span><input name="password" type="password" minlength="8" required autocomplete="new-password"></label>
      <label class="field"><span>Confirm password</span><input name="password2" type="password" minlength="8" required autocomplete="new-password"></label>
      <label class="field"><span>Where you live</span><select name="region_code">${regionOptions('SA')}</select></label>
      <label class="field"><span>City / town</span><input name="city"></label>
      <label class="field full"><span>Country (if "Other")</span><input name="country" placeholder="e.g. Botswana, USA, Australia"></label>
      <label class="field full"><span>Your Children House</span><select name="child_house_id" required>${houseOptions('')}</select><small>The house you descend from. An administrator confirms this when approving you.</small></label>
      <label class="field full"><span>How are you connected?</span><input name="relationship_note" placeholder="e.g. Grandchild of Grace, son of Sibusiso"></label>
      <div class="full" id="auth-msg"></div>
      <button class="btn btn-gold shine full">Create account</button>
      <p class="full t-muted" style="font-size:11.5px;text-align:center">After registering, an administrator for your house or country approves your account.</p>
    </form>`;
  }
}
async function doSignIn(form, demoEmail) {
  const f = form ? formData(form) : { email: demoEmail, password: 'demo1234' };
  const msg = $('#auth-msg');
  try { if (msg) msg.innerHTML = ''; await S.api.signIn(f.email, f.password); await refresh(); if (S.me?.status === 'approved') { toast(`Welcome, ${S.me.full_name}`); go('dashboard'); } }
  catch (e) { if (msg) msg.innerHTML = `<div class="err">${esc(e.message)}</div>`; else toast(e.message, true); }
}
async function doRegister(form) {
  const f = formData(form); const msg = $('#auth-msg');
  if (f.password !== f.password2) return msg.innerHTML = '<div class="err">The passwords do not match.</div>';
  try {
    const r = await S.api.signUp(f);
    if (r.needsConfirm) { msg.innerHTML = `<div class="okmsg">Almost there! We sent a confirmation link to ${esc(f.email)}. Confirm it, then sign in — an administrator will then approve your account.</div>`; form.querySelector('button.btn').disabled = true; }
    else await refresh();
  } catch (e) { msg.innerHTML = `<div class="err">${esc(e.message)}</div>`; }
}
async function doReset() {
  const email = $('#signin-form [name=email]').value.trim();
  if (!email) return toast('Enter your e-mail address first.', true);
  try { await S.api.resetPassword(email); toast('If that e-mail is registered, a reset link is on its way.'); } catch (e) { toast(e.message, true); }
}
async function resetDemo() { if (await confirmBox('Reset demo data?', 'All demo changes on this device will be replaced with fresh sample data.', 'Reset', true)) { await S.api.resetDemo(); location.reload(); } }
async function signOut() { await S.api.signOut(); S.me = null; S.data = null; location.reload(); }
function renderPending(a) {
  const st = S.me.status;
  const h = house(S.me.child_house_id);
  a.innerHTML = `<div class="auth-card pending-card">
    ${authCardHead(st === 'pending' ? 'Awaiting approval' : st === 'rejected' ? 'Registration not approved' : 'Account suspended',
      st === 'pending' ? 'Thank you for registering. An administrator for your house or country will review your details shortly.' : esc(S.me.status_note || 'Please contact the Clan Administrator.'))}
    <div class="hour"><svg viewBox="0 0 24 24"><path d="M6 2h12M6 22h12M7 2c0 5 10 7 10 10S7 17 7 22M17 2c0 5-10 7-10 10s10 5 10 10"/></svg></div>
    <dl class="kv" style="text-align:left"><dt>Name</dt><dd>${esc(S.me.full_name)}</dd><dt>House</dt><dd>${h ? esc(houseLabel(h.id)) : '—'}</dd><dt>Country</dt><dd>${flag(S.me.region_code)} ${esc(region(S.me.region_code).name)}</dd><dt>Status</dt><dd>${statusChip(st)}</dd></dl>
    <div class="modal-actions" style="justify-content:center"><button class="btn btn-ghost" onclick="refresh()">Check again</button><button class="btn btn-gold" onclick="signOut()">Sign out</button></div>
  </div>`;
}

// ---------------- Navigation & chrome ----------------
function navVisible() { return NAV.filter(n => (n.min || 0) <= can.rank()); }
function renderChrome() {
  const me = S.me;
  $('#me-name').textContent = me.full_name;
  $('#me-role').outerHTML = `<span id="me-role">${roleBadge(me.role)}</span>`;
  const av = $('#me-avatar'); av.textContent = initials(me.full_name);
  const myP = person(me.person_id); if (myP?.photo_url) { av.dataset.img = myP.photo_url; hydrateImages(av.parentElement); }
  $('#demo-flag').classList.toggle('hidden', S.api.mode !== 'demo');
  const queue = myReviewQueue().length;
  const approvals = D().members.filter(m => m.status === 'pending' && can.manageMember(m)).length;
  const badges = { confirm: queue, members: approvals };
  const nav = $('#nav');
  nav.innerHTML = '<div id="nav-glider"></div>' + navVisible().map(n => n.sec ? `<div class="nav-sec">${n.sec}</div>` :
    `<button class="nav-item ${S.view === n.id ? 'active' : ''}" data-view="${n.id}" title="${esc(n.label)}"><svg viewBox="0 0 24 24">${ICONS[n.id]}</svg><span>${esc(n.id === 'console' && !can.super() ? n.label4 : n.label)}</span>${badges[n.id] ? `<em class="alert">${badges[n.id]}</em>` : ''}</button>`).join('');
  $$('.nav-item', nav).forEach(b => b.onclick = () => go(b.dataset.view));
  placeGlider();
  // Bottom nav (phones)
  const bn = [['dashboard', 'Home'], ['ledger', 'Pay'], ['lineage', 'Tree'], can.countryAdmin() ? ['confirm', 'Confirm'] : ['reports', 'Reports'], ['more', 'More']];
  $('#bottomnav').innerHTML = bn.map(([id, l]) => `<button class="${S.view === id ? 'active' : ''}" onclick="${id === 'more' ? 'toggleDrawer(true)' : `go('${id}')`}"><svg viewBox="0 0 24 24">${ICONS[id]}</svg>${l}${badges[id] ? `<em>${badges[id]}</em>` : ''}</button>`).join('');
  // Sidebar vault for the current event
  const m = S.ev ? eventMetrics(S.ev) : null;
  $('#sv-label').textContent = m ? (m.ev.status === 'sealed' ? '🔒 ' : '') + m.ev.title : 'Clan Treasury';
  animateNumber($('#side-total'), m ? m.collected : 0, v => fmt(v));
  $('#side-progress').style.width = (m ? m.pct : 0) + '%';
  $('#side-pct').textContent = (m ? m.pct : 0) + '% collected';
  $('#side-target').textContent = m ? 'of ' + fmt(m.target) : '';
  $('#ab-title').textContent = TITLES[S.view] || 'Thatha Descendants';
}
function placeGlider() {
  const g = $('#nav-glider'), a = $('#nav .nav-item.active');
  if (!g) return;
  if (!a) { g.style.opacity = 0; return; }
  g.style.opacity = 1; g.style.transform = `translateY(${a.offsetTop}px)`;
}
function go(view, after) {
  if (!navVisible().some(n => n.id === view)) view = 'dashboard';
  S.view = view; toggleDrawer(false);
  $$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + view));
  $('#main').scrollTop = 0;
  renderChrome(); renderView();
  if (after) setTimeout(after, 90);
}
function renderView() {
  const fn = VIEW_RENDER[S.view];
  if (!fn) return;
  const el = $('#view-' + S.view);
  try { fn(el); } catch (e) { console.error(e); el.innerHTML = `<div class="banner warn">Something went wrong showing this page: ${esc(e.message)}</div>`; }
  hydrateImages(el);
}
function toggleDrawer(force) { document.body.classList.toggle('drawer-open', force === undefined ? !document.body.classList.contains('drawer-open') : force); }

// ---------------- Themes ----------------
function setTheme(t, persist = true) {
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('thatha_theme', t); } catch (_) {}
  const meta = $('meta[name=theme-color]'); if (meta) meta.content = { green: '#072826', dark: '#0B0B0C', light: '#FAF8F3', yellow: '#F4A91E' }[t];
  if (persist && S.me) S.api.updateMyProfile({ theme: t }).catch(() => {});
  if (S.view === 'profile') renderView();
}

// ---------------- Boot ----------------
(async function boot() {
  if (hasDesktop) document.body.classList.add('desktop');
  const c = connection();
  try {
    if (c.url && c.key && !c.forceDemo && window.supabase) S.api = createSupabaseApi(c.url, c.key, c.siteUrl);
    else S.api = createDemoApi();
    await S.api.init();
  } catch (e) { console.error(e); S.api = createDemoApi(); await S.api.init(); toast('Could not connect to the database — running in Demo mode.', true); }

  // Motion preference
  const mt = $('#motion-toggle');
  try { mt.checked = localStorage.getItem('thatha_motion') !== 'off'; } catch (_) {}
  const applyMotion = () => { document.body.classList.toggle('no-motion', !mt.checked); Particles.set(mt.checked); try { localStorage.setItem('thatha_motion', mt.checked ? 'on' : 'off'); } catch (_) {} };
  mt.onchange = applyMotion; applyMotion();

  // Currency switch
  $$('#currency-switcher button').forEach((b, i) => b.onclick = () => {
    S.cur = b.dataset.curr; $$('#currency-switcher button').forEach(x => x.classList.toggle('on', x === b));
    $('#cur-glider').style.transform = `translateX(${i * 100}%)`; renderChrome(); renderView();
  });

  if (hasDesktop) desktop.onWinState?.(s => { $('#max-icon').innerHTML = s.maximized ? '<rect x="3.5" y="1.5" width="7" height="7" rx="1"/><rect x="1.5" y="3.5" width="7" height="7" rx="1"/>' : '<rect x="2.2" y="2.2" width="7.6" height="7.6" rx="1"/>'; });
  addEventListener('resize', () => { placeGlider(); if (S.view === 'lineage') drawConnectors?.(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeModal(); toggleDrawer(false); } });

  await refresh();
  if (S.me?.theme && S.me.theme !== document.documentElement.dataset.theme) setTheme(S.me.theme, false);
  S.api.subscribe(onRemoteChange);
  fetchLiveRates().then(ok => { if (ok && S.me) renderView(); });
  if (S.me?.status === 'approved') go(S.view);

  setTimeout(() => $('#splash').classList.add('gone'), reduceMotion() ? 200 : 2300);
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
