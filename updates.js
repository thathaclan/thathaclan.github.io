/* APP UPDATES — desktop only. Talks to the self-updater in the main process. */
const UPD = { s: null, toldReady: false };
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
    ready: `Version ${v} is downloaded and ready to install.`,
    installing: 'Installing — the app will reopen in a moment…',
    error: s.error || 'Something went wrong.'
  }[s.state] || '';
}

SETTINGS_RENDER.updates = () => {
  const s = UPD.s;
  if (!s) return '<div class="card pad"><div class="empty">Loading…</div></div>';
  const busy = ['checking', 'downloading', 'installing'].includes(s.state);
  const pkg = s.latest && (s.kind === 'patch' ? s.latest.patch : s.latest.full);
  return `<div class="card pad">
    <div class="section-title"><span>This computer</span><em>${s.platformSupported ? 'updates install by themselves' : 'automatic install works in the installed Windows app'}</em></div>
    <div class="upd-hero">
      <div class="upd-ver"><small>Installed version</small><b>${esc(s.current)}</b></div>
      <div class="upd-state ${s.state}"><span class="upd-dot"></span><div><b>${esc(updStateText(s))}</b>
        <small>${s.lastChecked ? 'Last checked ' + timeAgo(s.lastChecked) : 'Checks when the app opens and every 4 hours'}${pkg && ['available', 'downloading', 'ready'].includes(s.state) ? ' · ' + (s.kind === 'patch' ? 'small update' : 'full installer') + (pkg.size ? ' · ' + fmtMB(pkg.size) : '') : ''}</small></div></div>
    </div>
    ${s.state === 'downloading' ? `<div class="upd-bar"><i style="width:${Math.round((s.progress || 0) * 100)}%"></i></div>` : ''}
    <div class="upd-actions">
      <button class="btn btn-ghost" ${busy ? 'disabled' : ''} onclick="updCheck()">Check for updates</button>
      ${s.state === 'available' && s.platformSupported ? '<button class="btn btn-gold" onclick="updDownload()">Download update</button>' : ''}
      ${s.state === 'ready' ? `<button class="btn btn-gold" onclick="updInstall()">Restart &amp; install ${esc(s.latest.version)}</button>` : ''}
    </div>
    ${s.latest?.notes?.length && cmpVersions(s.latest.version, s.current) > 0 ? `<div class="upd-notes"><b>What's new in ${esc(s.latest.version)}</b><ul>${s.latest.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul></div>` : ''}
  </div>
  <div class="card pad" style="margin-top:16px"><div class="section-title"><span>Automatic updates</span></div>
    <div class="setting-row"><div><b>Download updates automatically</b><small>New versions download quietly in the background</small></div>
      <label class="toggle" style="color:var(--text)"><input type="checkbox" ${s.prefs.auto ? 'checked' : ''} onchange="updPrefs({auto:this.checked})"><span></span></label></div>
    <div class="setting-row"><div><b>Install when I close the app</b><small>A downloaded update is installed as you close the app, ready for next time</small></div>
      <label class="toggle" style="color:var(--text)"><input type="checkbox" ${s.prefs.installOnQuit ? 'checked' : ''} onchange="updPrefs({installOnQuit:this.checked})"><span></span></label></div>
    <p class="t-muted" style="font-size:12px;margin-top:10px">Updates come only from thathaclan.github.io and are checked against a SHA-256 fingerprint before they run. Your sign-in and settings are kept.</p>
  </div>`;
};
function cmpVersions(a, b) { const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0) ? 1 : -1; } return 0; }

function updRerender() {
  if (S.view === 'settings' && S.settingsTab === 'updates') { const b = $('#settings-body'); if (b) b.innerHTML = SETTINGS_RENDER.updates(); }
  if (typeof renderUserMenu === 'function' && $('#user-menu')?.classList.contains('open')) renderUserMenu();
  document.querySelectorAll('[data-upd-dot]').forEach(e => e.hidden = UPD.s?.state !== 'ready');
}
async function updCheck() { const s = await window.desktop.updates.check(); UPD.s = s; updRerender(); if (s.state === 'none') toast('You have the latest version (' + s.current + ').'); if (s.state === 'error') toast(s.error, true); }
async function updDownload() { UPD.s = await window.desktop.updates.download(); updRerender(); }
async function updInstall() {
  if (!(await confirmBox('Install the update now?', `The app will close, install version <b>${esc(UPD.s?.latest?.version || '')}</b> and open again in a few seconds.`, 'Restart & install'))) return;
  await window.desktop.updates.install();
}
async function updPrefs(p) { UPD.s = await window.desktop.updates.setPrefs({ ...UPD.s.prefs, ...p }); updRerender(); toast('Saved.'); }

function updShowWhatsNew(s) {
  const notes = s.latest && s.latest.version === s.current ? s.latest.notes : null;
  openModal(`<div class="modal-head"><h3>Updated to version ${esc(s.current)}</h3><button class="x" data-x>✕</button></div>
    <p style="margin:6px 0 10px">The app was updated from version ${esc(s.updatedFrom)}. Everything you had is still here.</p>
    ${notes?.length ? `<div class="upd-notes"><b>What's new</b><ul>${notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul></div>` : ''}
    <div class="modal-actions"><button class="btn btn-gold" data-x>Great</button></div>`);
  document.querySelectorAll('#modal-root [data-x]').forEach(b => b.onclick = () => closeModal());
  window.desktop.updates.ackUpdated();
}

if (hasUpdater()) {
  window.desktop.updates.onStatus((s) => {
    const was = UPD.s?.state; UPD.s = s; updRerender();
    if (s.state === 'ready' && was !== 'ready' && !UPD.toldReady) {
      UPD.toldReady = true;
      toast(`Update ${s.latest.version} is ready. ${s.prefs.installOnQuit ? 'It installs when you close the app — or restart now from Settings → App updates.' : 'Install it from Settings → App updates.'}`);
    }
  });
  window.desktop.updates.get().then(s => {
    UPD.s = s; updRerender();
    if (s.updatedFrom) setTimeout(() => updShowWhatsNew(s), 2500);
  });
}

// Website: offer the Windows app (always the newest full installer from the manifest)
async function getWindowsApp() {
  try {
    const m = await fetch('desktop/latest.json?t=' + Date.now(), { cache: 'no-store' }).then(r => r.json());
    if (!m.full?.url) throw new Error('No installer published yet.');
    const ok = await confirmBox('Install the Windows app?', `Version <b>${esc(m.version)}</b> · ${fmtMB(m.full.size)}. Run the downloaded file to install — no administrator rights needed. After that it keeps itself up to date.`, 'Download');
    if (ok) location.href = m.full.url;
  } catch (e) { toast('The Windows app is not available right now.', true); }
}
