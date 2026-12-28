/* BANKING DETAILS: every account the family pays into, visible to all members.
   Super User and Clan Administrators change any of them; a Country Administrator changes only their own country's. */
'use strict';

const payCanAdd = () => can.rank() >= 4 || (S.me?.role === 'country_admin' && !!S.me.admin_region);
function bankingGroups(filter) {
  const all = (D().payAccounts || []).filter(a => a.active || payCanEdit(a));
  const ord = (a, b) => (a.sort || 0) - (b.sort || 0) || String(a.label).localeCompare(String(b.label));
  const evOk = (a) => !S.bankEvent || S.bankEvent === 'ALL' || !a.event_id || a.event_id === S.bankEvent;
  const list = all.filter(evOk);
  const groups = [{ code: '', name: 'All countries', flagHtml: '🌍', items: list.filter(a => !a.region_code).sort(ord) }]
    .concat(D().regions.map(r => ({ code: r.code, name: r.name, flagHtml: flag(r.code, 16), currency: r.currency, items: list.filter(a => a.region_code === r.code).sort(ord) })));
  return filter && filter !== 'ALL' ? groups.filter(g => g.code === filter || (g.code === '' && g.items.length)) : groups;
}
const countryAdminsOf = (code) => D().members.filter(m => m.status === 'approved' && m.role === 'country_admin' && (m.admin_region || m.region_code) === code);

VIEW_RENDER.banking = (el) => {
  const mineCode = S.me.role === 'country_admin' ? S.me.admin_region : null;
  if (S.bankCountry === undefined) S.bankCountry = 'ALL';
  const groups = bankingGroups(S.bankCountry);
  const total = groups.reduce((s, g) => s + g.items.filter(a => a.active).length, 0);
  const evs = D().events.filter(e => e.status !== 'sealed').sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  const chip = (code, label) => `<button class="${S.bankCountry === code ? 'on' : ''}" onclick="S.bankCountry='${code}';renderView()">${label}</button>`;
  el.innerHTML = `
  <div class="view-head">
    <div><div class="eyebrow">Where the family pays</div><h1 class="h-display">Banking Details</h1>
      <p class="sub">Every account, mobile-money number and cash contact for paying into family events. ${can.rank() >= 4 ? 'You can change any of them.' : mineCode ? `You can change the details for ${esc(region(mineCode).name)}.` : 'Only administrators can change them.'}</p></div>
    <div class="head-actions">
      ${payCanAdd() ? `<button class="btn btn-gold" onclick="payAccountForm()">＋ Add banking details</button>` : ''}
      <button class="btn btn-ok" onclick="openWhatsApp(bankingText())">Share on WhatsApp</button>
      <button class="btn btn-ghost" onclick="S.reportTab='paycontacts';go('reports')">Report &amp; contacts</button>
    </div>
  </div>
  <div class="toolbar bank-toolbar">
    <div class="seg seg-scroll">${chip('ALL', 'Every country')}${D().regions.map(r => chip(r.code, `${flag(r.code)} ${esc(r.name)}`)).join('')}</div>
    <label class="field inline"><span>Event</span><select onchange="S.bankEvent=this.value;renderView()"><option value="ALL">Every event</option>${evs.map(e => `<option value="${e.id}" ${S.bankEvent === e.id ? 'selected' : ''}>${esc(e.title)}</option>`).join('')}</select></label>
  </div>
  ${can.submit(currentEvent()) ? `<div class="banner info bank-next"><span>Paid already? Record it with your proof so your administrator can confirm it.</span><button class="btn btn-gold sm" onclick="paymentForm()">I have paid · record it</button></div>` : ''}
  ${groups.map(g => (g.items.length || g.code) ? `<section class="bank-group">
    <div class="bank-group-h"><h3>${g.flagHtml} ${esc(g.name)}${g.currency ? ` <small>${esc(g.currency)}</small>` : ''}</h3>
      ${g.code ? `<div class="bank-admins">${countryAdminsOf(g.code).map(m => `<button class="chip ghost" onclick="openProfile('${m.id}')">👤 ${esc(m.full_name)}</button>`).join('') || '<span class="t-muted">No country administrator yet</span>'}</div>` : ''}
      ${(g.code ? (can.rank() >= 4 || g.code === mineCode) : can.rank() >= 4) ? `<button class="btn btn-ghost sm" onclick="payAccountForm(null,'${g.code}')">＋ Add for ${esc(g.code ? g.name : 'every country')}</button>` : ''}</div>
    ${g.items.length ? `<div class="pay-grid">${g.items.map(a => payCardHTML(a)).join('')}</div>` : `<div class="empty sm">No banking details for ${esc(g.name)} yet${(bankingGroups()[0].items.some(a => a.active)) ? ', use an account for every country above' : ''}.</div>`}
  </section>` : '').join('')}
  ${!total && !payCanAdd() ? '<div class="empty">The administrators have not published banking details yet.</div>' : ''}`;
};

function bankingText() {
  const groups = bankingGroups(S.bankCountry).filter(g => g.items.some(a => a.active));
  const lines = ['*🏦 Banking details*', '_Thatha Descendants · published by the administrators_', WA_BAR];
  groups.forEach(g => {
    lines.push('', `*${g.code ? (region(g.code).flag && region(g.code).flag !== '🌍' ? region(g.code).flag + ' ' : '') + g.name : '🌍 From any country'}*`);
    g.items.filter(a => a.active).forEach(a => lines.push(`${(PAY_KINDS[a.kind] || PAY_KINDS.other)[0]} *${a.label}*${a.event_id ? ' · ' + (eventById(a.event_id)?.title || '') : ''}`, ...payFields(a).map(([l, v]) => `${l}: ${v}`), ...(a.instructions ? [a.instructions] : []), ''));
  });
  lines.push(WA_BAR, 'After paying, record it on the portal with your proof of payment 🙏🏾', portalURL());
  return lines.join('\n');
}

// On a Country Administrator's profile: their country's banking details, editable by them
function profileBankingCard(m) {
  if (m.role !== 'country_admin') return '';
  const code = m.admin_region || m.region_code, mine = m.id === meId();
  const list = (D().payAccounts || []).filter(a => a.region_code === code && (a.active || payCanEdit(a)));
  const edit = can.rank() >= 4 || (mine && S.me.role === 'country_admin');
  if (!list.length && !edit) return '';
  return `<div class="card pad c12 prof-bank"><div class="section-title"><span>🏦 Banking details · ${flag(code)} ${esc(region(code).name)}</span><em>${mine ? 'you look after these' : 'pay into these from ' + esc(region(code).name)}</em></div>
    ${list.length ? `<div class="pay-grid">${list.map(a => payCardHTML(a)).join('')}</div>` : `<div class="empty sm">${mine ? `Publish the account the family in ${esc(region(code).name)} should pay into.` : 'Nothing published yet.'}</div>`}
    <div class="flex gap-2" style="margin-top:12px;flex-wrap:wrap">
      ${edit ? `<button class="btn btn-gold sm" onclick="payAccountForm(null,'${code}')">＋ Add banking details</button>` : ''}
      <button class="btn btn-ghost sm" onclick="S.bankCountry='${code}';go('banking')">All banking details</button></div></div>`;
}
