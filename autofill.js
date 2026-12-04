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
  }
}

const afObserver = new MutationObserver(muts => { for (const m of muts) for (const n of m.addedNodes) if (n.nodeType === 1) afApply(n); });
function startAutofill() {
  buildDatalists(); afApply(document.body);
  afObserver.observe(document.body, { childList: true, subtree: true });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startAutofill); else startAutofill();
