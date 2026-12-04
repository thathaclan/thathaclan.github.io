/* AUTOFILL — works the same on the website and in the desktop app.
   1. Forms about YOU (sign-in, registration, your profile, e-mail/password) get the standard
      autocomplete hints, so browsers and password managers fill them correctly.
   2. Forms about OTHER people switch personal browser autofill off (so your own name or phone
      never lands in someone else's record) and offer suggestions from the family records instead:
      names, cities, countries, places and payers — via <datalist>, which also works in the desktop app.
   3. Your sign-in e-mail is remembered on this device. */
'use strict';

const AF_COUNTRIES = ['South Africa', 'United Kingdom', 'Zimbabwe', 'Botswana', 'Zambia', 'Namibia', 'Mozambique', 'Malawi', 'Eswatini', 'Lesotho', 'Kenya', 'Tanzania', 'Nigeria', 'Ghana', 'United States', 'Canada', 'Australia', 'New Zealand', 'Ireland', 'United Arab Emirates', 'Germany', 'Netherlands', 'France', 'China', 'India'];

// Personal fields: [autocomplete token when it is about you, datalist id]
const AF_FIELDS = {
  full_name: ['name', 'dl-names'],
  payer_name: [null, 'dl-payers'],
  email: ['email', null],
  phone: ['tel', null],
  city: ['address-level2', 'dl-cities'],
  country: ['country-name', 'dl-countries'],
  birth_place: [null, 'dl-places'],
  resting_place: [null, 'dl-places'],
  relationship_note: [null, 'dl-connections']
};

function afUniq(list) { const seen = new Set(), out = []; for (const v of list) { const t = String(v || '').trim(); const k = t.toLowerCase(); if (t && !seen.has(k)) { seen.add(k); out.push(t); } } return out.sort((a, b) => a.localeCompare(b)); }

function buildDatalists() {
  let root = document.getElementById('dl-root');
  if (!root) { root = document.createElement('div'); root.id = 'dl-root'; root.hidden = true; document.body.appendChild(root); }
  let d = null; try { d = typeof D === 'function' && S?.data ? D() : null; } catch { d = null; }
  const members = d?.members || [], people = d?.people || [], pays = d?.contributions || [];
  const names = afUniq([...members.map(m => m.full_name), ...people.map(p => p.full_name)]);
  const lists = {
    'dl-names': names,
    'dl-payers': afUniq([...pays.map(c => c.payer_name), ...members.map(m => m.full_name)]),
    'dl-cities': afUniq(members.map(m => m.city)),
    'dl-countries': afUniq([...AF_COUNTRIES, ...members.map(m => m.country), ...(d?.regions || []).filter(r => r.code !== 'OTHER').map(r => r.name)]),
    'dl-places': afUniq([...people.map(p => p.birth_place), ...people.map(p => p.resting_place), ...members.map(m => m.city)]),
    'dl-connections': afUniq([...members.map(m => m.relationship_note), ...people.filter(p => p.parent_id).slice(0, 400).flatMap(p => { const par = people.find(x => x.id === p.parent_id); return par ? [`Child of ${par.full_name}`] : []; })]).slice(0, 300)
  };
  root.innerHTML = Object.entries(lists).map(([id, vals]) => `<datalist id="${id}">${vals.map(v => `<option value="${esc(v)}"></option>`).join('')}</datalist>`).join('');
}

// Is this field about the signed-in person themselves?
function afIsSelf(el) {
  return !!el.closest('[data-self], #signin-form, [data-auth-form]');
}

function afApply(scope) {
  const els = (scope.matches?.('input, textarea') ? [scope] : []).concat([...(scope.querySelectorAll?.('input, textarea') || [])]);
  for (const el of els) {
    if (el.dataset.af) continue;
    el.dataset.af = '1';
    const type = (el.getAttribute('type') || 'text').toLowerCase();
    if (['checkbox', 'radio', 'file', 'range', 'hidden', 'color', 'button', 'submit'].includes(type)) continue;
    if (type === 'search') { el.setAttribute('autocomplete', 'off'); continue; }
    const key = el.name || '';
    const spec = AF_FIELDS[key];
    if (!spec) continue;
    if (el.hasAttribute('autocomplete') && el.getAttribute('autocomplete') !== 'on') { if (spec[1] && !el.hasAttribute('list')) el.setAttribute('list', spec[1]); continue; }
    const self = afIsSelf(el);
    if (self && spec[0]) el.setAttribute('autocomplete', spec[0]);
    else el.setAttribute('autocomplete', 'off');
    if (spec[1] && !el.hasAttribute('list') && !el.disabled && !(self && key === 'full_name')) el.setAttribute('list', spec[1]);
  }
  // Remember / prefill the sign-in e-mail on this device
  const sf = scope.querySelector?.('#signin-form') || (scope.id === 'signin-form' ? scope : null);
  if (sf && !sf.dataset.afMail) {
    sf.dataset.afMail = '1';
    const em = sf.querySelector('[name=email]'), pw = sf.querySelector('[name=password]');
    let last = ''; try { last = localStorage.getItem('thatha.lastEmail') || ''; } catch { }
    if (em && !em.value && last) { em.value = last; setTimeout(() => pw?.focus(), 60); }
    sf.addEventListener('submit', () => { try { if (em?.value) localStorage.setItem('thatha.lastEmail', em.value.trim()); } catch { } });
    rememberSetup(sf);
  }
}

const afObserver = new MutationObserver(muts => { for (const m of muts) for (const n of m.addedNodes) if (n.nodeType === 1) afApply(n); });
function startAutofill() {
  buildDatalists(); afApply(document.body);
  afObserver.observe(document.body, { childList: true, subtree: true });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startAutofill); else startAutofill();


// ---------------- Desktop: "Remember me on this computer" ----------------
// The desktop app has no browser password manager, so the e-mail and password are kept
// encrypted by the operating system (Windows DPAPI via Electron safeStorage) for this Windows user only.
const credApi = () => (window.desktop && window.desktop.credentials) || null;

async function rememberSetup(sf) {
  const api = credApi(); if (!api || sf.dataset.rememberReady) return;
  sf.dataset.rememberReady = '1';
  let ok = false; try { ok = await api.available(); } catch { }
  if (!ok) return;
  const btn = sf.querySelector('button.btn');
  const saved = await api.get().catch(() => null);
  const box = document.createElement('label');
  box.className = 'remember-me';
  box.innerHTML = `<input type="checkbox" name="remember" ${saved || !sf.dataset.forgot ? 'checked' : ''}><span>Remember me on this computer</span>`;
  btn.parentNode.insertBefore(box, btn);
  if (!saved) return;
  const em = sf.querySelector('[name=email]'), pw = sf.querySelector('[name=password]');
  if (em) em.value = saved.email || em.value;
  if (pw && saved.password) { pw.value = saved.password; sf.dataset.savedPw = '1'; }
  if (saved.password) {
    const q = document.createElement('div');
    q.className = 'quick-signin';
    q.innerHTML = `${avatarHTML({ full_name: saved.name || saved.email }, '')}<div><small>Welcome back</small><b>${esc(saved.name || saved.email)}</b><span>${esc(saved.email)}</span></div>
      <button type="button" class="btn btn-gold" data-quick>Continue</button>
      <button type="button" class="linkish" data-forget>Not you? Forget me</button>`;
    sf.parentNode.insertBefore(q, sf);
    q.querySelector('[data-quick]').onclick = () => doSignIn(sf);
    q.querySelector('[data-forget]').onclick = async () => { await api.forget(); q.remove(); if (em) em.value = ''; if (pw) pw.value = ''; delete sf.dataset.savedPw; const r = sf.querySelector('[name=remember]'); if (r) r.checked = false; try { localStorage.removeItem('thatha.lastEmail'); } catch { } toast('This computer no longer remembers your sign-in.'); };
    setTimeout(() => q.querySelector('[data-quick]').focus(), 80);
  } else setTimeout(() => pw?.focus(), 80);
}

// Called by doSignIn after a successful sign-in / after a failure
async function rememberAfterSignIn(form, f) {
  const api = credApi(); if (!api || !form) return;
  const r = form.querySelector('[name=remember]');
  if (!r) return;
  if (r.checked) await api.save({ email: f.email, password: f.password, name: S.me?.full_name || '' }).catch(() => { });
  else await api.forget().catch(() => { });
}
async function rememberOnFail(form, f, err) {
  const api = credApi(); if (!api || !form || form.dataset.savedPw !== '1') return;
  if (!/invalid|credential|password/i.test(err?.message || '')) return;
  await api.save({ email: f.email, password: null, name: '' }).catch(() => { });
  delete form.dataset.savedPw;
  document.querySelector('.quick-signin')?.remove();
  const pw = form.querySelector('[name=password]'); if (pw) { pw.value = ''; pw.focus(); }
  const msg = document.getElementById('auth-msg');
  if (msg) msg.innerHTML = '<div class="err">The password saved on this computer no longer works — perhaps it was changed. Please type your current password; it will be remembered again.</div>';
}

// Settings → Account: manage the saved sign-in
async function renderSavedSignin() {
  const el = document.getElementById('saved-signin'); const api = credApi();
  if (!el || !api) return;
  const ok = await api.available().catch(() => false);
  const saved = ok ? await api.get().catch(() => null) : null;
  el.innerHTML = `<div class="section-title"><span>Sign-in on this computer</span></div>
    <div class="setting-row"><div><b>${saved ? 'Remembered' : 'Not remembered'}</b><small>${!ok ? 'This computer cannot store passwords securely.' : saved ? `${esc(saved.email)}${saved.password ? ' · password saved (encrypted by Windows)' : ' · e-mail only'}` : 'Tick "Remember me on this computer" when you sign in for one-click sign-in next time.'}</small></div>
      ${saved ? '<button class="btn btn-ghost sm" onclick="forgetSavedSignin()">Forget</button>' : ''}</div>`;
}
async function forgetSavedSignin() {
  if (!(await confirmBox('Forget your sign-in on this computer?', 'Your saved e-mail and password will be removed from this computer. You will type them next time.', 'Forget'))) return;
  await credApi()?.forget(); try { localStorage.removeItem('thatha.lastEmail'); } catch { }
  toast('This computer no longer remembers your sign-in.'); renderSavedSignin();
}
