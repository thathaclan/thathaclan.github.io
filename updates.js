/* APP UPDATES, desktop only. Talks to the self-updater in the main process. */
const UPD = { s: null };
const hasUpdater = () => !!(window.desktop && window.desktop.updates);
if (hasUpdater()) SETTINGS_TABS.push(['updates', 'App updates', 'refresh', 'Version and automatic updates for this computer']);

const fmtMB = (b) => b ? (b / 1048576).toFixed(1) + ' MB' : '';
function updStateText(s) {
  if (!s) return 'Loading…';
  const v = s.latest?.version;
  return {
    idle: 'Not checked yet.',
    checking: 'Checking for updates…',
    none: 'You have the latest version.',
    available: `Version ${v} is available.`,
    downloading: `Downloading version ${v}… ${Math.round((s.progress || 0) * 100)}%`,
    ready: `Version ${v} is downloaded, it installs when you close or reopen the app.`,
    applying: `Installing version ${v} in a few seconds…`,
    installing: 'Installing, the app will reopen in a moment…',
    error: s.error || 'Something went wrong.'
  }[s.state] || '';
}

SETTINGS_RENDER.updates = () => {
  const s = UPD.s;
  if (!s) return '<div class="card pad"><div class="empty">Loading…</div></div>';
  const busy = ['checking', 'downloading', 'installing', 'applying'].includes(s.state);
  const pkg = s.latest && (s.kind === 'patch' ? s.latest.patch : s.latest.full);
  const stuck = s.state === 'error' && s.pending && s.pending.attempts >= 2;
  return `<div class="card pad">
    <div class="section-title"><span>This computer</span><em>${s.platformSupported ? 'updates install automatically' : 'automatic install works in the installed Windows app'}</em></div>
    <div class="upd-hero">
      <div class="upd-ver"><small>Installed version</small><b>${esc(s.current)}</b></div>
      <div class="upd-state ${s.state}"><span class="upd-dot"></span><div><b>${esc(updStateText(s))}</b>
        <small>${s.lastChecked ? 'Last checked ' + timeAgo(s.lastChecked) : 'Checks every time the app opens'}${pkg && ['available', 'downloading', 'ready'].includes(s.state) ? ' · ' + (s.kind === 'patch' ? 'small update' : 'full installer') + (pkg.size ? ' · ' + fmtMB(pkg.size) : '') : ''}</small></div></div>
    </div>
    ${s.state === 'downloading' ? `<div class="upd-bar"><i style="width:${Math.round((s.progress || 0) * 100)}%"></i></div>` : ''}
    <div class="upd-actions">
      <button class="btn btn-ghost" ${busy ? 'disabled' : ''} onclick="updCheck()">Check now</button>
      ${s.state === 'ready' || stuck ? `<button class="btn btn-gold" onclick="updInstall()">Install ${esc(s.latest?.version || s.pending?.version || '')} now</button>` : ''}
    </div>
    ${s.latest?.notes?.length && cmpVersions(s.latest.version, s.current) > 0 ? `<div class="upd-notes"><b>What's new in ${esc(s.latest.version)}</b><ul>${s.latest.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul></div>` : ''}
  </div>
  <div class="card pad" style="margin-top:16px"><div class="section-title"><span>How updates work</span></div>
    <ul class="upd-how">
      <li><b>Every time the app opens</b> it checks the family website for a newer version.</li>
      <li>A new version downloads by itself (usually about 1 MB) and installs after a short countdown, the app reopens on the new version within seconds.</li>
      <li>If you are busy filling in a form, nothing interrupts you: the update installs when you close the app.</li>
      <li>Updates come only from thathaclan.github.io and are checked against a SHA-256 fingerprint before they run. Your sign-in and settings are kept.</li>
    </ul>
  </div>`;
};
function cmpVersions(a, b) { const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0) ? 1 : -1; } return 0; }

function updRerender() {
  if (S.view === 'settings' && S.settingsTab === 'updates') { const b = $('#settings-body'); if (b) b.innerHTML = SETTINGS_RENDER.updates(); }
  if (typeof renderUserMenu === 'function' && $('#user-menu')?.classList.contains('open')) renderUserMenu();
}
async function updCheck() { const s = await window.desktop.updates.check(); UPD.s = s; updRerender(); if (s.state === 'none') toast('You have the latest version (' + s.current + ').'); if (s.state === 'error') toast(s.error, true); }
async function updInstall() { $('#upd-overlay')?.remove(); await window.desktop.updates.install(); }

// Is the person in the middle of something they would lose?
function updUserBusy() {
  if (document.querySelector('.modal input:not([type=search]), .modal textarea, .modal select, .pe-modal')) return true;
  const a = document.activeElement;
  return !!(a && (a.matches?.('input:not([type=search]), textarea, select, [contenteditable]')) && a.closest('form, .form-grid, #prof-form'));
}

// The countdown shown just before the app updates itself
function updShowCountdown({ version, seconds }) {
  if (updUserBusy()) {
    window.desktop.updates.postpone();
    toast(`Version ${version} is ready, it will install when you close the app.`);
    return;
  }
  $('#upd-overlay')?.remove();
  const o = document.createElement('div');
  o.id = 'upd-overlay'; o.className = 'upd-overlay';
  o.innerHTML = `<div class="upd-card"><div class="upd-ring"><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="19"/><circle class="p" cx="22" cy="22" r="19"/></svg><b>${seconds}</b></div>
    <div><h3>Updating to version ${esc(version)}</h3><p>The app will close and open again in a few seconds. Everything you have is kept.</p></div>
    <button class="btn btn-gold sm" data-now>Update now</button></div>`;
  document.body.appendChild(o);
  requestAnimationFrame(() => o.classList.add('open'));
  o.querySelector('.p').style.animationDuration = seconds + 's';
  let left = seconds;
  const t = setInterval(() => { left--; const b = o.querySelector('.upd-ring b'); if (b) b.textContent = Math.max(0, left); if (left <= 0) clearInterval(t); }, 1000);
  // Started typing or opened a form during the countdown? Then wait until the app is closed.
  const watch = setInterval(() => {
    if (!document.body.contains(o)) return clearInterval(watch);
    if (updUserBusy()) {
      clearInterval(watch); clearInterval(t);
      window.desktop.updates.postpone();
      o.classList.remove('open'); setTimeout(() => o.remove(), 400);
      toast(`No problem, version ${version} will install when you close the app.`);
    }
  }, 250);
  o.querySelector('[data-now]').onclick = () => { clearInterval(t); clearInterval(watch); updInstall(); };
}

// "App updated" message, shown once after the desktop app or the website moves to a new version
function whatsNewModal(version, notes) {
  const list = (Array.isArray(notes) ? notes : String(notes || '').split('\n').map(x => x.replace(/^[-*•]\s*/, '').trim())).filter(Boolean);
  const m = openModal(`<div class="wn">
      <div class="wn-badge"><img src="t-icon.png" alt=""/><i>✨</i></div>
      <div class="eyebrow">Version ${esc(version || '')}</div>
      <h3>App updated with the latest</h3>
      <p class="t-muted">${list.length ? 'Here is what is new for the family.' : 'You have the newest version, with fixes and improvements to keep everything running smoothly.'} Everything you had is still here.</p>
      ${list.length ? `<ul class="wn-list">${list.map(n => `<li><span>✦</span>${esc(n)}</li>`).join('')}</ul>` : ''}
      <div class="modal-actions"><button class="btn btn-gold shine" data-x>Let's go</button></div>
    </div>`);
  m.querySelectorAll('[data-x]').forEach(b => b.onclick = () => closeModal(m));
  if (typeof Burst !== 'undefined') setTimeout(() => Burst.at(innerWidth / 2, innerHeight / 3, 26), 300);
  return m;
}
function updShowWhatsNew(s) {
  const notes = s.latest && s.latest.version === s.current ? s.latest.notes : null;
  whatsNewModal(s.current, notes);
  window.desktop.updates.ackUpdated();
}
// Website: after a new release has loaded, say so once and list the new features
async function webWhatsNew() {
  if (hasDesktop || !/^https?:/.test(location.protocol) || !S.me) return;
  try {
    const r = await fetch('desktop/latest.json', { cache: 'no-store' }); if (!r.ok) return;
    const j = await r.json(); const seen = localStorage.getItem('thatha_web_ver');
    localStorage.setItem('thatha_web_ver', j.version);
    if (seen && seen !== j.version) whatsNewModal(j.version, j.notes);
  } catch (_) {}
}

if (hasUpdater()) {
  window.desktop.updates.onStatus((s) => { UPD.s = s; updRerender(); });
  window.desktop.updates.onApplying(updShowCountdown);
  window.desktop.updates.get().then(s => {
    UPD.s = s; updRerender();
    if (s.updatedFrom) setTimeout(() => updShowWhatsNew(s), 2500);
  });
}

// Website: the phone app is installed from install.html. Hidden once the portal runs as an installed app.
const onPhone = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const canGetPhoneApp = () => !window.desktop && !matchMedia('(display-mode: standalone)').matches && navigator.standalone !== true;

// Website: offer the Windows app (always the newest full installer from the manifest)
async function getWindowsApp() {
  try {
    const m = await fetch('desktop/latest.json?t=' + Date.now(), { cache: 'no-store' }).then(r => r.json());
    if (!m.full?.url) throw new Error('No installer published yet.');
    const ok = await confirmBox('Install the Windows app?', `Version <b>${esc(m.version)}</b> · ${fmtMB(m.full.size)}. Run the downloaded file to install, no administrator rights needed. After that it keeps itself up to date.`, 'Download');
    if (ok) location.href = m.full.url;
  } catch (e) { toast('The Windows app is not available right now.', true); }
}
