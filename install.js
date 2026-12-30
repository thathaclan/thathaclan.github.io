/* INSTALL PAGE (thathaclan.github.io/install): one link that puts the portal on any phone.
   Android browsers let a page open their own install window. Apple does not, so iPhones get the steps. */
(() => {
  const LINK = 'https://thathaclan.github.io/install';
  const ua = navigator.userAgent;
  const body = document.getElementById('ins-body');
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(ua);
  // Pages opened inside Facebook, Instagram and similar apps cannot install anything
  const inApp = /FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|WhatsApp/i.test(ua) || (android && /; wv\)/.test(ua)) || (ios && !/Safari\//.test(ua));
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  if (installed) { location.replace('index.html'); return; }
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});

  const ic = (d) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const SHARE = ic('<path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"/>');
  const DOTS_V = ic('<path d="M12 5h.01M12 12h.01M12 19h.01" stroke-width="3.5"/>');
  const DOTS_H = ic('<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.5"/>');
  const ADD = ic('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>');
  const card = (h) => `<div class="ins-card">${h}</div>`;
  const $ = (id) => document.getElementById(id);

  async function copyLink(btn) {
    let ok = false;
    try { await navigator.clipboard.writeText(LINK); ok = true; } catch (_) {
      const t = document.createElement('textarea'); t.value = LINK; document.body.appendChild(t); t.select();
      try { ok = document.execCommand('copy'); } catch (_) {} t.remove();
    }
    btn.textContent = ok ? 'Link copied' : 'thathaclan.github.io/install';
  }
  $('ins-share').onclick = () => { location.href = 'https://wa.me/?text=' + encodeURIComponent(`Install the Thatha Descendants family app on your phone:\n${LINK}`); };

  /* ---------- Android ---------- */
  let offer = null, waiting = null;
  const menuSteps = (/Firefox/.test(ua)
    ? `<ol><li>Tap the menu ${DOTS_V} of your browser.</li><li>Tap <b>Install</b> or <b>Add to Home screen</b>.</li></ol>`
    : `<ol><li>Tap the menu ${DOTS_V} at the top right of your browser.<small>Samsung Internet: the three lines at the bottom right.</small></li><li>Tap <b>Install app</b> or <b>Add to Home screen</b>, then <b>Install</b>.</li></ol>`);

  function androidPage() {
    body.innerHTML = card(`<button type="button" class="btn btn-gold shine" id="ins-go">Install the app</button>
      <div id="ins-wait" hidden><div class="ins-bar"><i></i></div><p id="ins-msg" style="text-align:center"></p></div>
      <p class="ins-note">Free. No app store needed, and it keeps itself up to date.</p>`)
      + `<div id="ins-manual" hidden>${card(`<h2>Install from your browser's menu</h2>${menuSteps}
        <p class="ins-note">Already installed? Look for the gold T among your apps.</p>`)}</div>`;
    $('ins-go').onclick = install;
  }
  async function install() {
    if (!offer) return wait();
    const e = offer; offer = null;
    e.prompt();
    const { outcome } = await e.userChoice;
    if (outcome === 'accepted') done();
    else { $('ins-wait').hidden = true; $('ins-go').disabled = false; $('ins-go').textContent = 'Install the app'; $('ins-manual').hidden = false; }
  }
  // Chrome only allows installing after a tap and about 30 seconds on the page, so say so and count it down
  function wait() {
    if (waiting) return;
    const go = $('ins-go'), t0 = Date.now(), LONG = 35;
    go.disabled = true; go.textContent = 'Getting the app ready…';
    $('ins-wait').hidden = false;
    $('ins-msg').textContent = 'Your phone checks the app first. This can take half a minute, please keep this page open.';
    $('ins-manual').hidden = false;
    waiting = setInterval(() => {
      const s = (Date.now() - t0) / 1000;
      document.querySelector('.ins-bar i').style.width = Math.min(100, s / LONG * 100) + '%';
      if (s >= LONG) {
        clearInterval(waiting); waiting = null;
        go.disabled = false; go.textContent = 'Try again';
        $('ins-wait').hidden = true;
        $('ins-manual').scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 500);
  }
  function done() {
    clearInterval(waiting); waiting = null;
    body.innerHTML = card('<h2>Thank you, the app is being added</h2><p>In a few moments you will find the gold T among your apps or on your Home screen. Open it from there and sign in as usual.</p>');
    $('ins-web').hidden = true;
  }
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); offer = e;
    if (!$('ins-go')) { if (inApp || ios) return; androidPage(); }
    clearInterval(waiting); waiting = null;
    $('ins-wait').hidden = true;
    $('ins-go').disabled = false; $('ins-go').textContent = 'Install now';
  });
  window.addEventListener('appinstalled', done);

  /* ---------- Which phone is this? ---------- */
  if (inApp && android) {
    body.innerHTML = card(`<h2>One step first</h2><p>This page opened inside another app, where installing is not possible. Open it in Chrome to install.</p>
      <a class="btn btn-gold" href="intent://thathaclan.github.io/install#Intent;scheme=https;package=com.android.chrome;end">Open in Chrome</a>
      <button type="button" class="btn btn-ghost" id="ins-copy">Copy the link</button>`);
    $('ins-copy').onclick = (e) => copyLink(e.currentTarget);
  } else if (inApp && ios) {
    body.innerHTML = card(`<h2>Open this page in Safari first</h2><p>It opened inside another app, where installing is not possible.</p>
      <ol><li>Tap ${DOTS_H} or the compass on this screen, then <b>Open in Safari</b> or <b>Open in browser</b>.</li><li>No such button? Copy the link, open Safari and paste it there.</li></ol>
      <button type="button" class="btn btn-gold" id="ins-copy" style="margin-top:14px">Copy the link</button>`);
    $('ins-copy').onclick = (e) => copyLink(e.currentTarget);
  } else if (ios) {
    const other = /CriOS|FxiOS|EdgiOS/.test(ua);
    body.innerHTML = card(`<h2>Add it to your ${/iPad|Macintosh/.test(ua) ? 'iPad' : 'iPhone'}</h2>
      <ol><li>Tap <b>Share</b> ${SHARE} ${other ? 'beside the address bar.<small>Or tap the menu and then Share.</small>' : `in Safari.<small>Cannot see it? Tap ${DOTS_H} beside the address bar, then Share.</small>`}</li>
      <li>Scroll down and tap <b>Add to Home Screen</b> ${ADD}</li>
      <li>Tap <b>Add</b>.<small>If you see "Open as Web App", leave it switched on.</small></li></ol>
      <p class="ins-note">Apple does not allow a website to install itself, so these three taps are needed once. The gold T then opens like any other app.</p>`);
  } else if (android) {
    androidPage();
  } else {
    body.innerHTML = card(`<h2>Open this link on your phone</h2><p><b>thathaclan.github.io/install</b></p>
      <button type="button" class="btn btn-gold" id="ins-copy">Copy the link</button><a class="btn btn-ghost" id="ins-win" hidden>Download for Windows</a>`);
    $('ins-copy').onclick = (e) => copyLink(e.currentTarget);
    if (/Windows/.test(ua)) fetch('desktop/latest.json', { cache: 'no-store' }).then(r => r.json()).then(m => { if (m.full?.url) { $('ins-win').href = m.full.url; $('ins-win').hidden = false; } }).catch(() => {});
  }
})();
