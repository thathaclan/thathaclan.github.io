/* =====================================================================
   APP, boot, authentication, navigation, chrome, live sync, themes
   ===================================================================== */
'use strict';

const ICONS = {
  champions: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0zM7 6H4v2a3 3 0 003 3M17 6h3v2a3 3 0 01-3 3"/>',
  board: '<path d="M4 5h16v11H8l-4 4z"/><path d="M8 9h8M8 12h5"/>',
  reels: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M10 9v6l5-3z"/>',
  inbox: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  person: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  celebrate: '<path d="M4 21h16M5 21v-7a2 2 0 012-2h10a2 2 0 012 2v7M5 16c2 1.5 3 1.5 4.7 0s3-1.5 4.6 0 3 1.5 4.7 0M12 12V8M12 4.5c.8.8.8 2 0 2.5-.8-.5-.8-1.7 0-2.5z"/>',
  dashboard: '<path d="M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z"/>',
  events: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18M8 15h3"/>',
  lineage: '<path d="M12 3v5M12 8H5v5M12 8h7v5M5 13v3M19 13v3M12 8v8"/><circle cx="12" cy="3" r="1.6"/><circle cx="5" cy="18" r="2"/><circle cx="12" cy="18" r="2"/><circle cx="19" cy="18" r="2"/>',
  ledger: '<path d="M4 4h16v16H4zM4 9h16M9 9v11"/>',
  banking: '<path d="M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>',
  confirm: '<path d="M9 12l2 2 4-4"/><path d="M12 3l7 3v6c0 4.5-3 8-7 9-4-1-7-4.5-7-9V6z"/>',
  reports: '<path d="M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6"/>',
  members: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><circle cx="17" cy="9" r="2.6"/><path d="M16 14.6c2.6.2 4.5 1.9 5.2 4.9"/>',
  console: '<path d="M12 2l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 14.4 7.2 17l.9-5.4L4.2 7.7l5.4-.8z"/>',
  profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  palette: '<circle cx="13.5" cy="6.5" r="1.3"/><circle cx="17.5" cy="10.5" r="1.3"/><circle cx="8.5" cy="7.5" r="1.3"/><circle cx="6.5" cy="12.5" r="1.3"/><path d="M12 2a10 10 0 0 0 0 20c1 0 1.7-.8 1.7-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.7 1.7-1.7h2A5.6 5.6 0 0 0 22 10.6C22 5.8 17.5 2 12 2z"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'
};
// The colourful icons of the left menu
const NAV_ICONS = { board: '🏠', reels: '🎬', dashboard: '📊', inbox: '💬', champions: '🏆', events: '📅', lineage: '🌳', celebrate: '🎂', ledger: '💰', banking: '🏦', reports: '📈', confirm: '✅', members: '👥', console: '⚡', settings: '⚙️' };
const NAV = [
  { sec: 'Clan' },
  { id: 'board', label: 'Family Wall', min: 1 },
  { id: 'reels', label: 'Reels', min: 1 },
  { id: 'dashboard', label: 'Dashboard', min: 1 },
  { id: 'inbox', label: 'Messages', min: 1 },
  { id: 'champions', label: 'Family Champions', min: 1 },
  { id: 'events', label: 'Events & History', min: 1 },
  { id: 'lineage', label: 'Family Tree', min: 1 },
  { id: 'celebrate', label: 'Birthdays & Remembrance', min: 1 },
  { id: 'ledger', label: 'Contributions', min: 1 },
  { id: 'banking', label: 'Banking Details', min: 1 },
  { id: 'reports', label: 'Reports & Summaries', min: 1 },
  { sec: 'Administration', min: 2 },
  { id: 'confirm', label: 'Confirm Payments', min: 3 },
  { id: 'members', label: 'Members & Approvals', min: 2 },
  { id: 'console', label: 'Super Console', min: 3, label4: 'Clan Administration' },
  { sec: 'You' },
  { id: 'settings', label: 'Settings', min: 1 }
];
const TITLES = { banking: 'Banking Details', champions: 'Family Champions', board: 'Family Wall', reels: 'Reels', inbox: 'Messages', profile: 'Profile', person: 'Profile', celebrate: 'Birthdays & Remembrance', dashboard: 'Dashboard', events: 'Events & History', lineage: 'Family Tree', ledger: 'Contributions', reports: 'Reports', confirm: 'Confirm Payments', members: 'Members', console: 'Super Console', settings: 'Settings' };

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

// The splash shows for at least a moment (so it does not flicker) but never holds the app back once data is ready.
function hideSplash() { const sp = $('#splash'); if (!sp || sp.classList.contains('gone')) return; let first = false; try { first = !sessionStorage.getItem('thatha_seen'); sessionStorage.setItem('thatha_seen', '1'); } catch (_) {}
  // The full welcome animation plays once per session; after that the app opens almost at once.
  const wait = Math.max(0, (reduceMotion() ? 150 : first ? 1900 : 700) - performance.now()); setTimeout(() => sp.classList.add('gone'), wait); }
// ---------------- Refresh cycle ----------------
let refreshing = null, dirty = false;
async function refresh() {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    setSync('busy');
    try {
      S.me = await S.api.myProfile();
      // pop-ups only compare against a previous load for the same signed-in member
      const prevData = S.data && S.data.messages && S._liveFor === S.me?.id ? S.data : null;
      S.data = await S.api.loadAll(S.me); wordStarPosts();
      if (prevData && typeof liveNotify === 'function') setTimeout(() => liveNotify(prevData), 50);
      saveDataCache();
      S._liveFor = S.me?.status === 'approved' ? S.me.id : null;
      if (typeof buildDatalists === 'function') buildDatalists();
      if (S.me) { const fresh = S.data.members.find(m => m.id === S.me.id); if (fresh && fresh.email !== undefined) S.me = { ...S.me, ...fresh }; }
      pickEvent();
      if (!S.me || S.me.status !== 'approved') { clearDataCache(); showAuth(); }
      else { showShell(); renderChrome(); renderView(); redrawModals(); }
      setSync('ok'); S.lastSync = Date.now();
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
// Live changes from other devices arrive in bursts; gather them and refresh once.
let remoteT = null;
// Only someone typing holds an update back; everything else on screen updates straight away.
// (choosing a reaction counts as busy too, so the row of emojis does not vanish under a finger)
const isTyping = () => { if (document.querySelector('.rx-wrap.show, .rx-pick:hover')) return true; const a = document.activeElement; return !!a && (/INPUT|TEXTAREA|SELECT/.test(a.tagName) || a.isContentEditable) && !(a.type === 'checkbox' || a.type === 'radio' || a.type === 'button'); };
function onRemoteChange(info) {
  if (info && info.realtime) { if (info.realtime === 'SUBSCRIBED' && S.lastSync && Date.now() - S.lastSync > 3000) refresh(); return; }
  clearTimeout(remoteT);
  remoteT = setTimeout(() => { if (isTyping()) { dirty = true; return; } refresh(); }, 400);
}
// Windows that show live lists register a redraw; it runs after each refresh unless someone is typing in them
function redrawModals() {
  document.querySelectorAll('#modal-root .modal').forEach(m => {
    if (typeof m._redraw !== 'function' || m.contains(document.activeElement) && isTyping()) return;
    try { m._redraw(); } catch (e) { console.warn(e); }
  });
}
// Catch up whenever the app comes back into view or online, and check regularly in case live updates drop out
let lastWake = 0;
function wakeRefresh() {
  if (!S.me || S.me.status !== 'approved' || document.hidden || Date.now() - lastWake < 4000) return;
  lastWake = Date.now(); if (isTyping()) { dirty = true; return; } refresh();
}
document.addEventListener('visibilitychange', wakeRefresh);
addEventListener('focus', wakeRefresh);
addEventListener('online', wakeRefresh);
setInterval(() => {
  if (!S.me || S.me.status !== 'approved' || document.hidden) return;
  const live = S.api?.realtimeStatus === 'SUBSCRIBED' || S.api?.mode === 'demo';
  if (Date.now() - (S.lastSync || 0) > (live ? 120000 : 15000)) { if (isTyping()) dirty = true; else refresh(); }
}, 5000);
// A copy of the last loaded data is kept on this device so the app opens instantly,
// then quietly updates from the database. It is removed when you log out.
const DATA_STORE = 'thatha_data_v1';
function saveDataCache() {
  if (!S.api?.sessionUid || !S.me || S.me.status !== 'approved' || !S.data) return;
  const snap = { uid: S.me.id, at: Date.now(), me: S.me, data: S.data };
  setTimeout(() => { try { localStorage.setItem(DATA_STORE, JSON.stringify(snap)); } catch (_) { try { localStorage.removeItem(DATA_STORE); } catch (__) {} } }, 0);
}
function clearDataCache() { try { localStorage.removeItem(DATA_STORE); localStorage.removeItem('thatha_urls_v1'); } catch (_) {} }
async function startFromCache() {
  try {
    if (!S.api?.sessionUid) return false;
    const raw = localStorage.getItem(DATA_STORE); if (!raw) return false;
    const snap = JSON.parse(raw);
    if (!snap || Date.now() - snap.at > 14 * 864e5) return false;
    const uid = await S.api.sessionUid(); if (!uid || uid !== snap.uid) return false;
    S.me = snap.me; S.data = snap.data; wordStarPosts();
    if (typeof buildDatalists === 'function') buildDatalists();
    pickEvent(); showShell(); renderChrome(); renderView();
    return true;
  } catch (_) { return false; }
}
setInterval(() => { if (dirty && !isTyping()) { dirty = false; refresh(); } }, 1500);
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
// Whenever the welcome card is redrawn (sign in, register, waiting), point the logo sweep at the logo.
new MutationObserver(() => logoMasks($('#auth'))).observe(document.getElementById('auth') || document.body, { childList: true });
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
    ${authCardHead('Clan Treasury &amp; Family Tree', 'The Charles Thatha Ncube family portal, for descendants in South Africa, the UK, Zimbabwe and around the world.')}
    <div class="auth-tabs"><div class="seg"><button class="${tab === 'signin' ? 'on' : ''}" onclick="renderSignIn($('#auth'),'signin')">Sign in</button><button class="${tab === 'register' ? 'on' : ''}" onclick="renderSignIn($('#auth'),'register')">Register</button></div></div>
    <div id="auth-body"></div>
    ${canGetPhoneApp() && onPhone() ? '<a class="btn btn-ghost" style="width:100%;margin-top:14px;justify-content:center;box-sizing:border-box" href="install.html">Install the app on this phone</a>' : ''}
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
      <button class="btn btn-gold shine" style="width:100%;margin-top:6px" data-busy-text="Signing in…">Sign in</button>
      <div style="text-align:center"><button type="button" class="linkish" onclick="doReset()">Forgot password?</button></div>
    </form>
    ${demo ? `<div style="margin-top:18px"><div class="eyebrow" style="justify-content:center">Try a demo account · password demo1234</div>
      <div class="demo-accounts">${accounts.map(x => `<button onclick="doSignIn(null,'${esc(x.email)}')"><b>${esc(x.name)}</b><small>${esc(ROLES[x.role].label)}${x.status !== 'approved' ? ' · ' + x.status : ''}</small></button>`).join('')}</div>
      <div style="text-align:center;margin-top:10px"><button class="linkish" onclick="resetDemo()">Reset demo data</button></div></div>` : ''}`;
  } else {
    body.innerHTML = `<form class="form-grid" data-auth-form onsubmit="event.preventDefault();doRegister(this)">
      <label class="field full"><span>Full name</span><input name="full_name" required placeholder="As known in the family"></label>
      <label class="field"><span>E-mail</span><input name="email" type="email" required autocomplete="username"></label>
      <label class="field"><span>Phone / WhatsApp</span><input name="phone" type="tel" placeholder="+27 …"></label>
      <label class="field"><span>Password</span><input name="password" type="password" minlength="8" required autocomplete="new-password"></label>
      <label class="field"><span>Confirm password</span><input name="password2" type="password" minlength="8" required autocomplete="new-password"></label>
      <label class="field"><span>Where you live</span><select name="region_code">${regionOptions('SA')}</select></label>
      <label class="field"><span>City / town</span><input name="city"></label>
      <label class="field full"><span>Country (if "Other")</span><input name="country" placeholder="e.g. Botswana, USA, Canada"></label>
      <label class="field full"><span>Your Children House</span><select name="child_house_id" required>${houseOptions('')}</select><small>The house you descend from. An administrator confirms this when approving you.</small></label>
      <label class="toggle full" style="font-size:13px;color:var(--text)"><input type="checkbox" name="house_parent"><span></span> This house is named after me</label>
      <label class="field full"><span>How are you connected?</span><input name="relationship_note" placeholder="e.g. Grandchild of Grace, son of Sibusiso"></label>
      <div class="full" id="auth-msg"></div>
      <button class="btn btn-gold shine full" data-busy-text="Creating your account…">Create account</button>
      <p class="full t-muted" style="font-size:11.5px;text-align:center">After registering, an administrator for your house or country approves your account.</p>
    </form>`;
  }
}
async function doSignIn(form, demoEmail) {
  const f = form ? formData(form) : { email: demoEmail, password: 'demo1234' };
  const msg = $('#auth-msg');
  try { if (msg) msg.innerHTML = ''; await S.api.signIn(f.email, f.password); await refresh(); if (typeof rememberAfterSignIn === 'function') rememberAfterSignIn(form, f); if (S.me?.status === 'approved') { toast(`Welcome, ${S.me.full_name}`); applyPrefs(true); go(prefs().start || 'dashboard'); } }
  catch (e) { if (msg) msg.innerHTML = `<div class="err">${esc(e.message)}</div>`; else toast(e.message, true); if (typeof rememberOnFail === 'function') rememberOnFail(form, f, e); }
}
async function doRegister(form) {
  const f = formData(form); const msg = $('#auth-msg');
  if (f.password !== f.password2) return msg.innerHTML = '<div class="err">The passwords do not match.</div>';
  if (f.house_parent) f.relationship_note = [HOUSE_PARENT_NOTE, f.relationship_note].filter(Boolean).join('. ');
  try {
    const r = await S.api.signUp(f);
    if (r.needsConfirm) { msg.innerHTML = `<div class="okmsg">Almost there! We sent a confirmation link to ${esc(f.email)}. Confirm it, then sign in, an administrator will then approve your account. No e-mail after a few minutes? Check Spam, or ask your house representative or country administrator to confirm it for you.</div>`; form.querySelector('button.btn').disabled = true; }
    else await refresh();
  } catch (e) { msg.innerHTML = `<div class="err">${esc(e.message)}</div>`; }
}
async function doReset() {
  const email = $('#signin-form [name=email]').value.trim();
  if (!email) return toast('Enter your e-mail address first.', true);
  try { await S.api.resetPassword(email); toast('If that e-mail is registered, a reset link is on its way.'); } catch (e) { toast(e.message, true); }
}
async function resetDemo() { if (await confirmBox('Reset demo data?', 'All demo changes on this device will be replaced with fresh sample data.', 'Reset', true)) { await S.api.resetDemo(); location.reload(); } }
async function signOut() { clearDataCache(); await S.api.signOut(); S.me = null; S.data = null; location.reload(); }
function renderPending(a) {
  const st = S.me.status;
  const h = house(S.me.child_house_id);
  a.innerHTML = `<div class="auth-card pending-card">
    ${authCardHead(st === 'pending' ? 'Awaiting approval' : st === 'rejected' ? 'Registration not approved' : 'Account suspended',
      st === 'pending' ? 'Thank you for registering. An administrator for your house or country will review your details shortly.' : esc(S.me.status_note || 'Please contact the Clan Administrator.'))}
    <div class="hour"><svg viewBox="0 0 24 24"><path d="M6 2h12M6 22h12M7 2c0 5 10 7 10 10S7 17 7 22M17 2c0 5-10 7-10 10s10 5 10 10"/></svg></div>
    <dl class="kv" style="text-align:left"><dt>Name</dt><dd>${esc(S.me.full_name)}</dd><dt>House</dt><dd>${h ? esc(houseLabel(h.id)) : '-'}</dd><dt>Country</dt><dd>${flag(S.me.region_code)} ${esc(region(S.me.region_code).name)}</dd><dt>Status</dt><dd>${statusChip(st)}</dd></dl>
    <div class="modal-actions" style="justify-content:center"><button class="btn btn-ghost" onclick="refresh()">Check again</button><button class="btn btn-gold" onclick="signOut()">Sign out</button></div>
  </div>`;
}

// ---------------- Navigation & chrome ----------------
const navLabel = (n) => n.id === 'console' && can.rank() === 4 ? n.label4 : n.label;
function navVisible() { return NAV.filter(n => (n.min || 0) <= can.rank()); }
function renderChrome() {
  const me = S.me;
  logoMasks($('#sidebar'));
  setTimeout(() => { if (typeof renderDock === 'function') renderDock(); const sp = $('#star-pill'); if (sp && typeof starSpotlight === 'function') { sp.innerHTML = starSpotlight(true); } }, 0);
  $('#me-name').textContent = me.full_name;
  $('#me-role').outerHTML = `<span id="me-role">${roleBadge(me.role)}</span>`;
  const av = $('#me-avatar'), pic = myPic();
  if (!pic || av.dataset.img !== pic || !av.classList.contains('has-pic')) {   // already showing the right picture? leave it
    av.textContent = initials(me.full_name); av.style.backgroundImage = ''; av.classList.remove('has-pic');
    delete av.dataset.imgDone; delete av.dataset.img;
    if (pic) { av.dataset.img = pic; hydrateImages(av.parentElement); }
  }
  $('#demo-flag').classList.toggle('hidden', S.api.mode !== 'demo');
  const queue = myReviewQueue().length;
  const approvals = D().members.filter(m => m.status === 'pending' && can.manageMember(m)).length;
  const badges = { confirm: queue, members: approvals, inbox: typeof unreadMessages === 'function' ? unreadMessages() : 0 };
  const nav = $('#nav');
  nav.innerHTML = '<div id="nav-glider"></div>' + navVisible().map(n => n.sec ? `<div class="nav-sec">${n.sec}</div>` :
    `<button class="nav-item ${S.view === n.id ? 'active' : ''}" data-view="${n.id}" title="${esc(n.label)}"><i class="nav-ico" aria-hidden="true">${NAV_ICONS[n.id]}</i><span>${esc(navLabel(n))}</span>${badges[n.id] ? `<em class="alert">${badges[n.id]}</em>` : ''}</button>`).join('');
  $$('.nav-item', nav).forEach(b => b.onclick = () => go(b.dataset.view));
  placeGlider();
  // Bottom nav (phones)
  const bn = [['board', 'Home'], ['dashboard', 'Dashboard'], ['ledger', 'Pay'], ['inbox', 'Messages'], ['more', 'More']];
  $('#bottomnav').innerHTML = bn.map(([id, l]) => `<button class="${S.view === id ? 'active' : ''}" onclick="${id === 'more' ? 'toggleDrawer(true)' : `go('${id}')`}"><svg viewBox="0 0 24 24">${ICONS[id]}</svg>${l}${badges[id] ? `<em>${badges[id]}</em>` : ''}</button>`).join('');
  // Sidebar vault for the current event
  const m = S.ev ? eventMetrics(S.ev) : null;
  $('#sv-label').textContent = m ? (m.ev.status === 'sealed' ? '🔒 ' : '') + m.ev.title : 'Clan Treasury';
  animateNumber($('#side-total'), m ? m.collected : 0, v => fmt(v));
  $('#side-progress').style.width = (m ? m.pct : 0) + '%';
  $('#side-pct').textContent = (m ? m.pct : 0) + '% collected';
  $('#side-target').textContent = m ? 'of ' + fmt(m.target) : '';
  $('#ab-title').textContent = TITLES[S.view] || 'Thatha Descendants';
  renderTopbar(badges);
}

// ---------------- Top bar & user menu ----------------
function myPic() { return S.me?.avatar_url || person(S.me?.person_id)?.photo_url || ''; }
function renderTopbar(badges = {}) {
  const me = S.me; if (!me) return;
  const tb = $('#topbar'); if (!tb) return;
  const alerts = (badges.confirm || 0) + (badges.members || 0);
  const me2 = { ...me, avatar_url: myPic() };
  tb.innerHTML = `
    <div class="tb-left">${navButtonsHTML()}<div class="tb-crumb" id="tb-crumb">${crumbHTML()}</div></div>
    <div class="tb-right">
      ${hasDesktop ? '' : `<span class="tb-live"><i class="sync-dot ${S.api?.mode === 'demo' ? 'off' : ''}"></i>${S.api?.mode === 'demo' ? 'Demo' : 'Live'}</span>`}
      <button class="tb-icon" title="Change theme" onclick="cycleTheme()"><svg viewBox="0 0 24 24">${ICONS.palette}</svg></button>
      <button class="tb-search" onclick="openSearch()" title="Search everything (Ctrl+K)"><svg viewBox="0 0 24 24"><path d="M21 21l-4.35-4.35M17 11A6 6 0 115 11a6 6 0 0112 0z"/></svg><span>Search people, houses, payments…</span><kbd>Ctrl K</kbd></button>
      <button class="tb-icon" data-bell title="${alerts ? alerts + ' item(s) need your attention' : 'Notifications'}" onclick="toggleBell(event)"><svg viewBox="0 0 24 24">${ICONS.bell}</svg>${alerts ? `<em>${alerts > 99 ? '99+' : alerts}</em>` : ''}</button>
      <button class="tb-user" id="tb-user" onclick="toggleUserMenu(event)" aria-haspopup="menu" aria-expanded="false">
        ${avatarHTML(me2, 'sm')}
        <span class="tb-user-text"><b>${esc(me.full_name)}</b><small>${esc(ROLES[me.role]?.label || '')}</small></span>
        <svg class="chev" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>
      </button>
      <button class="tb-icon tb-logout" title="Log out" onclick="confirmSignOut()"><svg viewBox="0 0 24 24">${ICONS.logout}</svg></button>
    </div>`;
  const ab = $('#ab-user'); if (ab) { ab.innerHTML = avatarHTML(me2, 'sm'); }
  hydrateImages(tb); if (ab) hydrateImages(ab);
  renderUserMenu();
}
function renderUserMenu() {
  const me = S.me, m = $('#user-menu'); if (!me || !m) return;
  const theme = document.documentElement.dataset.theme;
  const item = (icon, label, js, extra = '') => `<button role="menuitem" class="um-item ${extra}" onclick="${js}"><svg viewBox="0 0 24 24">${ICONS[icon]}</svg><span>${label}</span></button>`;
  m.innerHTML = `
    <div class="um-head">
      ${avatarHTML({ ...me, avatar_url: myPic() }, 'lg')}
      <div style="min-width:0"><b>${esc(me.full_name)}</b><small>${esc(me.email || '')}</small>
        <div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap">${roleBadge(me.role)}${me.admin_region ? `<span class="chip">${flag(me.admin_region)} ${esc(region(me.admin_region).name)}</span>` : ''}</div></div>
    </div>
    ${me.child_house_id ? `<div class="um-house">${esc(houseLabel(me.child_house_id))}</div>` : ''}
    <div class="um-sec">
      ${item('person', 'My profile page', "closeUserMenu();openProfile()")}
      ${item('inbox', 'Messages', "closeUserMenu();openInbox()")}
      ${item('profile', 'Profile picture &amp; details', "openSettings('profile')")}
      ${item('lock', 'Account &amp; security', "openSettings('account')")}
      ${item('palette', 'Appearance', "openSettings('appearance')")}
      ${item('bell', 'Notifications', "openSettings('notifications')")}
      ${item('sliders', 'Preferences', "openSettings('preferences')")}
      ${item('download', 'My data &amp; activity', "openSettings('data')")}
      ${canGetPhoneApp() ? item('download', onPhone() ? 'Install the app on this phone' : 'Get the phone app', "location.href='install.html'") : ''}
      ${!window.desktop && !/Android|iPhone|iPad/i.test(navigator.userAgent) ? item('download', 'Get the Windows app', 'getWindowsApp()') : ''}
      ${window.desktop?.updates ? item('refresh', UPD.s?.state === 'ready' ? `Update to ${esc(UPD.s.latest.version)} now` : 'App updates', UPD.s?.state === 'ready' ? 'updInstall()' : "openSettings('updates')", UPD.s?.state === 'ready' ? 'um-update' : '') : ''}
    </div>
    <div class="um-themes">${THEMES.map(([k, l, c]) => `<button title="${l}" class="${theme === k ? 'on' : ''}" onclick="setTheme('${k}')"><i class="${c}"></i></button>`).join('')}</div>
    <div class="um-sec">
      ${can.rank() >= 2 ? item('members', 'Members &amp; approvals', "go('members')") : ''}
      ${can.countryAdmin() ? item('console', can.rank() === 4 ? 'Clan Administration' : 'Super Console', "go('console')") : ''}
      ${item('help', 'Help &amp; about', 'showHelp()')}
    </div>
    <div class="um-sec">
      ${item('logout', 'Log out', 'confirmSignOut()', 'danger')}
    </div>`;
  hydrateImages(m);
}
function toggleUserMenu(ev) {
  ev?.stopPropagation();
  const m = $('#user-menu'); const open = m.classList.contains('hidden');
  if (open) { renderUserMenu(); m.classList.remove('hidden'); requestAnimationFrame(() => m.classList.add('open')); }
  else closeUserMenu();
  $('#tb-user')?.setAttribute('aria-expanded', String(open));
}
function closeUserMenu() { const m = $('#user-menu'); if (!m || m.classList.contains('hidden')) return; m.classList.remove('open'); m.classList.add('hidden'); $('#tb-user')?.setAttribute('aria-expanded', 'false'); }
function openSettings(tab) { S.settingsTab = tab; closeUserMenu(); go('settings'); }
function cycleTheme() { const order = THEMES.map(t => t[0]); const t = document.documentElement.dataset.theme; setTheme(order[(order.indexOf(t) + 1) % order.length]); toast(`Theme: ${{ green: 'Thatha Green', dark: 'Midnight Dark', light: 'Ivory Light', yellow: 'Heritage Gold' }[document.documentElement.dataset.theme]}`); }
async function confirmSignOut() {
  closeUserMenu();
  if (await confirmBox('Log out?', 'You will need your e-mail and password to sign in again on this device.', 'Log out')) signOut();
}
function showHelp() {
  closeUserMenu();
  openModal(`<div class="modal-head"><h3>Help &amp; about</h3><button class="x" onclick="closeModal()">✕</button></div>
    <div class="space-y-3" style="font-size:13.5px;line-height:1.6">
      <p><b>Thatha Descendants</b> is the family portal of the descendants of Charles Thatha Ncube, the family tree, events, contributions and reports by country.</p>
      <div class="card pad" style="background:var(--panel-2,rgba(255,255,255,.03))"><b>Quick help</b>
        <ul style="margin:6px 0 0 18px;list-style:disc">
          <li>Record a payment under <b>Contributions</b>; your country's administrator confirms it.</li>
          <li>Find yourself under <b>Family Tree</b> and press <b>This is me</b>.</li>
          <li>Change your photo, password, theme and e-mails under <b>Settings</b>.</li>
          <li>Want it on a phone? Open <b>thathaclan.github.io/install</b> on that phone.</li>
          <li>Not receiving e-mails? Check Spam and add <b>thatha.descendants@gmail.com</b> to your contacts.</li>
        </ul></div>
      <p class="t-muted" style="font-size:12px">Questions or problems: contact your house representative or the family administrators via the e-mail address above. Version ${esc(window.APP_VERSION || '2.1')} · ${S.api?.mode === 'demo' ? 'Demo mode' : 'Live'}.</p>
    </div>
    <div class="modal-actions"><button class="btn btn-gold" onclick="closeModal()">Close</button></div>`);
}
document.addEventListener('click', (e) => { const m = $('#user-menu'); if (m && !m.classList.contains('hidden') && !m.contains(e.target) && !e.target.closest('#tb-user,#ab-user')) closeUserMenu(); });
function placeGlider() {
  const g = $('#nav-glider'), a = $('#nav .nav-item.active');
  if (!g) return;
  if (!a) { g.style.opacity = 0; return; }
  g.style.opacity = 1; g.style.transform = `translateY(${a.offsetTop}px)`;
}
function go(view, after) {
  closeUserMenu();
  if (!navVisible().some(n => n.id === view) && !(['profile', 'person'].includes(view) && S.me?.status === 'approved')) view = homeView();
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
  navRecord(); renderNavBits(); mediaSync();
}
// ---------------- Navigation: back / forward / home, breadcrumbs, section pager ----------------
// Every place you visit (page, tab, house tree) becomes a browser history entry, so the
// phone's back gesture, the browser buttons and our own Back / Next buttons all agree.
const NAVH = { i: -1, max: -1, restoring: false };
const TAB_KEYS = ['membersTab', 'consoleTab', 'settingsTab', 'reportTab', 'confirmTab', 'profileId', 'personId', 'profTab', 'inboxWith', 'celTab', 'wallFilter'];
function navState() { const t = {}; TAB_KEYS.forEach(k => t[k] = S[k]); return { v: S.view, ht: S.houseTree || null, t }; }
function navRecord() {
  if (NAVH.restoring || !S.me) return;
  const st = navState(), k = JSON.stringify(st);
  const cur = history.state && history.state.thatha;
  if (cur && JSON.stringify(cur) === k) return;
  try {
    if (NAVH.i < 0) { NAVH.i = 0; history.replaceState({ thatha: st, i: 0 }, ''); }
    else { NAVH.i++; history.pushState({ thatha: st, i: NAVH.i }, ''); }
    NAVH.max = NAVH.i;
  } catch (_) {}
}
function navRestore(st) {
  NAVH.restoring = true;
  try { TAB_KEYS.forEach(k => { if (st.t && k in st.t) S[k] = st.t[k]; }); S.houseTree = st.ht || null; go(st.v); } finally { NAVH.restoring = false; }
  renderNavBits();
}
function closeOverlays() {
  let closed = false;
  const m = [...document.querySelectorAll('.modal')].pop(); if (m) { closeModal(m); closed = true; }
  else if (closeMediaOverlay()) closed = true;
  else if (document.getElementById('cmdk')) { closeSearch(); closed = true; }
  else if (document.body.classList.contains('drawer-open')) { toggleDrawer(false); closed = true; }
  else if (document.getElementById('bell-menu')) { closeBell(); closed = true; }
  else { const um = document.getElementById('user-menu'); if (um && !um.classList.contains('hidden')) { closeUserMenu(); closed = true; } }
  return closed;
}
window.addEventListener('popstate', (e) => {
  const st = e.state && e.state.thatha; if (!st || !S.me) return;
  const dir = (e.state.i ?? 0) < NAVH.i ? 'back' : 'fwd';
  // Phone back gesture closes an open window or menu first, like a native app.
  if (dir === 'back' && closeOverlays()) { try { history.pushState({ thatha: navState(), i: NAVH.i }, ''); } catch (_) {} return; }
  NAVH.i = e.state.i ?? 0; navRestore(st);
});
function navBack() { if (NAVH.i > 0) history.back(); else go(homeView()); }
function nextSection() { const o = navVisible().filter(n => n.id), i = o.findIndex(n => n.id === S.view); return o[i + 1] || null; }
// Next goes forward again after Back; otherwise it moves on to the next section of the portal.
function navForward() { if (NAVH.i < NAVH.max) history.forward(); else { const n = nextSection(); if (n) go(n.id); } }
const canNext = () => NAVH.i < NAVH.max || !!nextSection();
function navHome() { const h = homeView(); if (S.view === h && !S.houseTree) { $('#main').scrollTo({ top: 0, behavior: 'smooth' }); return; } S.houseTree = null; go(h); }
const NB_ICON = { back: '<path d="M15 18l-6-6 6-6"/>', fwd: '<path d="M9 18l6-6-6-6"/>', home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>' };
function navButtonsHTML() {
  const canB = NAVH.i > 0, canF = canNext(), nx = NAVH.i < NAVH.max ? 'Go forward' : nextSection() ? 'Next: ' + nextSection().label : 'Next';
  return `<div class="nav-btns">
    <button class="nb nb-round" data-nb="back" onclick="navBack()" title="Back" aria-label="Back" ${canB ? '' : 'disabled'}><svg viewBox="0 0 24 24">${NB_ICON.back}</svg></button>
    <button class="nb nb-home" data-nb="home" onclick="navHome()" title="Home" aria-label="Home"><svg viewBox="0 0 24 24">${NB_ICON.home}</svg><span>Home</span></button>
    <button class="nb nb-next" data-nb="fwd" onclick="navForward()" title="${esc(nx)}" aria-label="${esc(nx)}" ${canF ? '' : 'disabled'}><span>Next</span><svg viewBox="0 0 24 24">${NB_ICON.fwd}</svg></button>
  </div>`;
}
function subLabel() {
  if (S.view === 'lineage' && S.houseTree) { const h = house(S.houseTree); return h ? h.name + ' House' : ''; }
  const btn = document.querySelector(`#view-${S.view} .seg button.on, #view-${S.view} .settings-tabs button.on`);
  return btn ? btn.innerText.replace(/\d+$/, '').trim().split('\n')[0] : '';
}
function crumbHTML() {
  const parts = [`<a onclick="navHome()">Home</a>`];
  if (S.view !== homeView()) parts.push(S.houseTree && S.view === 'lineage' ? `<a onclick="closeHouseTree()">${esc(TITLES[S.view] || '')}</a>` : `<b>${esc(TITLES[S.view] || '')}</b>`);
  const sub = subLabel(); if (sub && S.view !== homeView()) parts.push(`<b>${esc(sub)}</b>`);
  return parts.join('<span>›</span>');
}
function renderNavBits() {
  $$('.nb[data-nb="back"]').forEach(b => b.disabled = !(NAVH.i > 0));
  $$('.nb[data-nb="fwd"]').forEach(b => { b.disabled = !canNext(); const t = NAVH.i < NAVH.max ? 'Go forward' : nextSection() ? 'Next: ' + nextSection().label : 'Next'; b.title = t; b.setAttribute('aria-label', t); });
  const c = $('#tb-crumb'); if (c) c.innerHTML = crumbHTML();
  const mc = $('#mcrumb'); if (mc) mc.innerHTML = navButtonsHTML() + `<div class="mc-path">${crumbHTML()}</div>`;
}
function toggleDrawer(force) { document.body.classList.toggle('drawer-open', force === undefined ? !document.body.classList.contains('drawer-open') : force); }

// ---------------- Themes ----------------
function setTheme(t, persist = true) {
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('thatha_theme', t); } catch (_) {}
  const meta = $('meta[name=theme-color]'); if (meta) meta.content = (THEMES.find(x => x[0] === t) || THEMES[0])[3];
  if (persist && S.me) S.api.updateMyProfile({ theme: t }).catch(() => {});
  if (S.view === 'settings') renderView();
  renderUserMenu();
}

// ---------------- Boot ----------------
(async function boot() {
  if (hasDesktop) document.body.classList.add('desktop');
  const c = connection();
  try {
    if (c.url && c.key && !c.forceDemo && window.supabase) S.api = createSupabaseApi(c.url, c.key, c.siteUrl);
    else S.api = createDemoApi();
    await S.api.init();
  } catch (e) { console.error(e); S.api = createDemoApi(); await S.api.init(); toast('Could not connect to the database, running in Demo mode.', true); }

  // Motion preference
  const mt = $('#motion-toggle');
  try { mt.checked = localStorage.getItem('thatha_motion') !== 'off'; } catch (_) {}
  const applyMotion = () => { document.body.classList.toggle('no-motion', !mt.checked); Particles.set(mt.checked); try { localStorage.setItem('thatha_motion', mt.checked ? 'on' : 'off'); } catch (_) {} if (S.me && prefs().motion !== mt.checked) savePrefs({ motion: mt.checked }); };
  mt.onchange = applyMotion; applyMotion();

  // Currency switch
  $$('#currency-switcher button').forEach((b, i) => b.onclick = () => {
    S.cur = b.dataset.curr; $$('#currency-switcher button').forEach(x => x.classList.toggle('on', x === b));
    $('#cur-glider').style.transform = `translateX(${i * 100}%)`; renderChrome(); renderView();
  });

  if (hasDesktop) desktop.onWinState?.(s => { $('#max-icon').innerHTML = s.maximized ? '<rect x="3.5" y="1.5" width="7" height="7" rx="1"/><rect x="1.5" y="3.5" width="7" height="7" rx="1"/>' : '<rect x="2.2" y="2.2" width="7.6" height="7.6" rx="1"/>'; });
  addEventListener('resize', () => { placeGlider(); if (S.view === 'lineage') drawConnectors?.(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeModal(); toggleDrawer(false); closeUserMenu(); } });

  const quick = await startFromCache();
  if (quick) { if (S.me) applyPrefs(true); go(homeView()); S.booted = true; hideSplash(); }
  await refresh();
  if (S.me?.theme && S.me.theme !== document.documentElement.dataset.theme) setTheme(S.me.theme, false);
  S.api.subscribe(onRemoteChange);
  fetchLiveRates().then(ok => { if (ok && S.me) renderView(); });
  if (S.me) applyPrefs(true);
  if (S.me?.status === 'approved') { go(S.booted ? S.view : homeView()); S.booted = true; }

  hideSplash();
  setTimeout(() => { if (typeof webWhatsNew === 'function') webWhatsNew(); }, 2500);
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
    const hadSw = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').then(r => {
      r.update?.();
      // Look for a new release every few minutes and whenever the app is opened again
      setInterval(() => r.update?.().catch(() => {}), 5 * 60000);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update?.().catch(() => {}); });
    }).catch(() => {});
    // A new version finished installing: reload by itself as soon as nobody is typing or has a window open
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadSw || window._swReloading) return;
      window._swReloading = true;
      document.body.insertAdjacentHTML('beforeend', `<button id="sw-ready" class="sw-ready" onclick="location.reload()">✨ App updated with the latest, refreshing…</button>`);
      const t = setInterval(() => { if (!isTyping() && !$('#modal-root .modal')) { clearInterval(t); location.reload(); } }, 1500);
    });
  }
})();
