/* HOW TO PAY: bank accounts, mobile money and cash contacts published by administrators */
'use strict';

const PAY_KINDS = { bank: ['🏦', 'Bank transfer'], mobile: ['📱', 'Mobile money'], cash: ['💵', 'Cash handover'], online: ['💳', 'Online payment'], other: ['📌', 'Other'] };
const canManagePay = () => can.rank() >= 4 || S.me?.role === 'country_admin';
const payCanEdit = (a) => can.rank() >= 4 || (S.me?.role === 'country_admin' && a.region_code === S.me.admin_region);
function payAccountsFor(ev, regionCode, includeHidden) {
  return (D().payAccounts || []).filter(a => (includeHidden || a.active) && (!a.event_id || a.event_id === ev?.id) && (!regionCode || !a.region_code || a.region_code === regionCode))
    .sort((a, b) => (a.region_code === (S.me?.region_code) ? -1 : 0) - (b.region_code === (S.me?.region_code) ? -1 : 0) || (a.sort || 0) - (b.sort || 0));
}
function payFields(a) {
  return [['Bank / service', a.bank_name], ['Account name', a.account_name], [a.kind === 'mobile' ? 'Number' : 'Account number', a.account_number], ['Branch / sort code', a.branch_code], ['SWIFT / BIC', a.swift],
    ['Currency', a.currency], ['Reference to use', a.reference_hint], ['Give to', a.contact_name], ['Phone', a.contact_phone]].filter(x => x[1]);
}
function payCardHTML(a, compact) {
  const k = PAY_KINDS[a.kind] || PAY_KINDS.other;
  return `<div class="pay-acc ${a.active ? '' : 'off'}">
    <div class="pay-acc-h"><i>${k[0]}</i><div><b>${esc(a.label)}</b><small>${k[1]}${a.region_code ? ' · ' + esc(region(a.region_code).name) : ' · All countries'}${a.event_id ? ' · ' + esc(eventById(a.event_id)?.title || 'this event') : ''}${a.active ? '' : ' · hidden'}</small></div>
      ${payCanEdit(a) && !compact ? `<button class="btn btn-ghost xs" onclick="payAccountForm('${a.id}')">Edit</button>` : ''}</div>
    <dl class="pay-dl">${payFields(a).map(([l, v]) => `<dt>${l}</dt><dd><span>${esc(v)}</span>${/number|code|swift|reference|phone/i.test(l) ? `<button class="copy" title="Copy" onclick="copyOut(${esc(JSON.stringify(String(v)))}, '${l} copied.')">⧉</button>` : ''}</dd>`).join('')}</dl>
    ${!a.instructions ? '' : a.instructions.length > 160 ? `<details class="pay-more"><summary>Instructions</summary><p class="pay-note">${linkify(a.instructions)}</p></details>` : `<p class="pay-note">${linkify(a.instructions)}</p>`}
    ${a.active && !compact ? `<div class="pay-share"><button class="btn btn-wa xs" onclick="cardToWhatsApp(payShareCard('${a.id}'))" title="Send this card as a picture on WhatsApp">${WA_ICON} WhatsApp</button>${navigator.canShare && !hasDesktop ? `<button class="btn btn-gold xs" onclick="shareCard(payShareCard('${a.id}'))">Share</button>` : ''}<button class="btn btn-ghost xs" onclick="saveCard(payShareCard('${a.id}'))">Save picture</button><button class="btn btn-ghost xs" onclick="copyOut(payShareCard('${a.id}').text())">Copy text</button></div>` : ''}
  </div>`;
}
// One account as a picture card to share; it grows with the instructions so nothing is cut off
function payShareCard(id) {
  const a = D().payAccounts.find(x => x.id === id), ev = a.event_id ? eventById(a.event_id) : null, k = PAY_KINDS[a.kind] || PAY_KINDS.other;
  return { id: 'banking-' + String(a.label).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), title: a.label, text: () => payText(ev, [a]),
    html: () => cardShell('Banking details', a.label, `
      <div style="display:flex;align-items:center;gap:8px;${cs.mute}margin-bottom:12px;">${a.region_code ? cardFlag(a.region_code) : ''}<span>${k[1]} · ${a.region_code ? esc(region(a.region_code).name) : 'All countries'}${ev ? ' · ' + esc(ev.title) : ''}</span></div>
      ${payFields(a).map(([l, v]) => `<div style="padding:9px 0;border-bottom:1px solid rgba(255,255,255,.1);"><div style="${cs.tiny}">${esc(l)}</div><div style="font-weight:800;font-size:18px;line-height:1.35;word-break:break-word;${/number|code|swift|phone/i.test(l) ? "font-family:'JetBrains Mono',monospace;color:#F4C66A;" : ''}">${esc(v)}</div></div>`).join('')}
      ${a.instructions ? `<div style="margin-top:14px;font-size:13px;line-height:1.5;">${esc(a.instructions).replace(/\n/g, '<br>')}</div>` : ''}
      <div style="margin-top:14px;${cs.mute}">After paying, record it on the portal with your proof of payment.</div>`, true) };
}
function payText(ev, list) {
  return [`*💳 How to pay${ev ? ' · ' + ev.title : ''}*`, `_Thatha Descendants · published by the administrators_`, '',
    ...list.map(a => [`${(PAY_KINDS[a.kind] || PAY_KINDS.other)[0]} *${a.label}*${a.region_code ? ' (' + region(a.region_code).name + ')' : ''}`, ...payFields(a).map(([l, v]) => `${l}: ${v}`), a.instructions || '', ''].filter(x => x !== '').join('\n')),
    '', ev ? `Pledge per house: ${fmt(ev.pledge_per_house, 'ZAR')}` : '', 'After paying, record it on the portal with your proof of payment 🙏🏾', portalURL()].filter(x => x !== null).join('\n');
}
// Dashboard card
function howToPayCard(ev) {
  const list = payAccountsFor(ev);
  if (!list.length && !canManagePay()) return '';
  return `<div class="card spot pad c12 reveal pay-card"><div class="section-title"><span>💳 How to pay</span><em>${list.length ? 'published by the administrators' : ''}</em></div>
    ${list.length ? `<div class="pay-grid">${list.map(a => payCardHTML(a)).join('')}</div>` : `<div class="empty">No payment details published yet.</div>`}
    <div class="flex gap-2" style="margin-top:14px;flex-wrap:wrap">
      ${can.submit(ev) ? '<button class="btn btn-gold" onclick="paymentForm()">I have paid · record it</button>' : ''}
      ${list.length ? `<button class="btn btn-ok" onclick="openWhatsApp(payText(currentEvent(), payAccountsFor(currentEvent())))">Share on WhatsApp</button>` : ''}
      ${canManagePay() ? '<button class="btn btn-ghost" onclick="managePayAccounts()">⚙️ Manage banking details</button>' : ''}
    </div></div>`;
}
// Inside "Record a payment": details for the chosen country
function payBlock(ev, regionCode) {
  const list = payAccountsFor(ev, regionCode);
  if (!list.length) return '';
  return `<details class="pay-inline" open><summary>💳 Where to pay${regionCode ? ' from ' + esc(region(regionCode).name) : ''} (${list.length})</summary><div class="pay-grid one">${list.map(a => payCardHTML(a, true)).join('')}</div></details>`;
}
function managePayAccounts() { return go('banking');
}
function managePayAccountsModal() {
  const draw = () => {
    const list = (D().payAccounts || []).slice().sort((a, b) => (a.sort || 0) - (b.sort || 0));
    return `<div class="modal-head"><h3>💳 Payment details</h3><button class="x" data-x>✕</button></div>
      <p class="t-muted" style="margin:0 0 12px;font-size:13px">Only administrators can publish these. ${S.me.role === 'country_admin' ? `You can manage details for ${esc(region(S.me.admin_region).name)}.` : 'Choose a country to show details only to members there, and an event to show them only for that event.'} Every change is recorded in the audit trail.</p>
      <div class="pay-grid one">${list.map(a => payCardHTML(a)).join('') || '<div class="empty">Nothing published yet.</div>'}</div>
      <div class="modal-actions"><button class="btn btn-ghost" data-x>Close</button><button class="btn btn-gold" data-add>＋ Add payment details</button></div>`;
  };
  const m = openModal(draw(), { wide: true });
  const wire = () => { m.querySelectorAll('[data-x]').forEach(b => b.onclick = () => closeModal(m)); m.querySelector('[data-add]').onclick = () => payAccountForm(); };
  wire();
}
function payAccountForm(id, presetRegion) {
  const a = (D().payAccounts || []).find(x => x.id === id) || { kind: 'bank', active: true, region_code: S.me.role === 'country_admin' ? S.me.admin_region : (presetRegion || ''), event_id: '', currency: presetRegion ? region(presetRegion).currency : '' };
  const ctry = can.rank() >= 4;
  const m = openModal(`<div class="modal-head"><h3>${id ? 'Edit' : 'Add'} payment details</h3><button class="x" data-x>✕</button></div>
    <div class="form-grid">
      <label class="field"><span>Type</span><select name="kind">${Object.entries(PAY_KINDS).map(([k, [i, l]]) => `<option value="${k}" ${a.kind === k ? 'selected' : ''}>${i} ${l}</option>`).join('')}</select></label>
      <label class="field"><span>Name shown to the family</span><input name="label" maxlength="80" required value="${esc(a.label || '')}" placeholder="e.g. Family Fund (South Africa)"></label>
      <label class="field"><span>Country</span><select name="region_code" ${ctry ? '' : 'disabled'}><option value="">All countries</option>${D().regions.map(r => `<option value="${r.code}" ${a.region_code === r.code ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></label>
      <label class="field"><span>Event</span><select name="event_id"><option value="">Every event</option>${D().events.filter(e => e.status !== 'sealed' || e.id === a.event_id).map(e => `<option value="${e.id}" ${a.event_id === e.id ? 'selected' : ''}>${esc(e.title)}</option>`).join('')}</select></label>
      <label class="field"><span>Bank / service</span><input name="bank_name" maxlength="80" value="${esc(a.bank_name || '')}" placeholder="e.g. FNB, Monzo, EcoCash"></label>
      <label class="field"><span>Account name</span><input name="account_name" maxlength="120" value="${esc(a.account_name || '')}"></label>
      <label class="field"><span>Account / mobile number</span><input name="account_number" maxlength="60" value="${esc(a.account_number || '')}"></label>
      <label class="field"><span>Branch / sort code</span><input name="branch_code" maxlength="40" value="${esc(a.branch_code || '')}"></label>
      <label class="field"><span>SWIFT / BIC (international)</span><input name="swift" maxlength="40" value="${esc(a.swift || '')}"></label>
      <label class="field"><span>Currency</span><select name="currency"><option value="">-</option>${CURRENCIES.map(c => `<option ${a.currency === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
      <label class="field full"><span>Reference to use</span><input name="reference_hint" maxlength="160" value="${esc(a.reference_hint || '')}" placeholder="e.g. Your Children House name"></label>
      <label class="field"><span>Cash: give to (name)</span><input name="contact_name" maxlength="120" value="${esc(a.contact_name || '')}"></label>
      <label class="field"><span>Contact phone</span><input name="contact_phone" maxlength="40" value="${esc(a.contact_phone || '')}"></label>
      <label class="field full"><span>Instructions</span><textarea name="instructions" rows="3" maxlength="1500">${esc(a.instructions || '')}</textarea></label>
      <label class="check-pill toggle full" style="font-size:13px;color:var(--text)"><input type="checkbox" name="active" ${a.active !== false ? 'checked' : ''}><span></span> Show to the family</label>
    </div>
    <p class="t-muted" style="font-size:11.5px;margin:6px 0 0">Double-check every number before publishing; members will pay into this account.</p>
    <div class="modal-actions">${id && payCanEdit(a) ? '<button class="btn btn-danger" data-del style="margin-right:auto">Remove</button>' : ''}<button class="btn btn-ghost" data-x>Cancel</button><button class="btn btn-gold" data-ok>${id ? 'Save changes' : 'Publish'}</button></div>`, { wide: true });
  m.querySelectorAll('[data-x]').forEach(b => b.onclick = () => closeModal(m));
  m.querySelector('[data-del]')?.addEventListener('click', async () => { if (await confirmBox('Remove these payment details?', 'Members will no longer see them.', 'Remove', true)) { closeModal(m); act(() => S.api.deletePayAccount(id), 'Removed.'); } });
  m.querySelector('[data-ok]').onclick = async () => {
    const f = formData(m), row = { id: id || undefined, kind: f.kind, label: (f.label || '').trim(), region_code: ctry ? (f.region_code || null) : (S.me.role === 'country_admin' ? S.me.admin_region : a.region_code || null), event_id: f.event_id || null, active: !!f.active };
    ['bank_name', 'account_name', 'account_number', 'branch_code', 'swift', 'currency', 'reference_hint', 'contact_name', 'contact_phone', 'instructions'].forEach(k => row[k] = (f[k] || '').trim() || null);
    if (!row.label) return toast('Give the payment details a name.', true);
    if (!row.id) delete row.id;
    if (!(await confirmBox(id ? 'Save these payment details?' : 'Publish these payment details?', `${esc(row.label)}${row.account_number ? ' · ' + esc(row.account_number) : ''}. Members ${row.region_code ? 'in ' + esc(region(row.region_code).name) : 'in every country'} will see them.`, id ? 'Save' : 'Publish'))) return;
    if (await act(() => S.api.savePayAccount(row), id ? 'Payment details updated.' : 'Payment details published.')) closeModal(m);
  };
}
