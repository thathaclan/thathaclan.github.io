/* REPORTS, Bank accounts & contacts: every published account for collecting money, and the administrators to contact in each country */
'use strict';

const PC_ROLE = { super_user: 'Portal administrator', clan_admin: 'Clan administrator', country_admin: 'Country administrator' };
function payContactsData() {
  const admin = can.rank() >= 3;
  const evId = S.pcEvent || 'ALL';
  const inScope = (a) => evId === 'ALL' || !a.event_id || a.event_id === evId;
  const accounts = (D().payAccounts || []).filter(a => (a.active || admin) && inScope(a)).sort((a, b) => (a.sort || 0) - (b.sort || 0) || String(a.label).localeCompare(String(b.label)));
  const approved = D().members.filter(m => m.status === 'approved');
  const familyWide = approved.filter(m => m.role === 'clan_admin' || m.role === 'super_user')
    .sort((a, b) => (a.role === 'super_user') - (b.role === 'super_user') || a.full_name.localeCompare(b.full_name));
  const countries = D().regions.map(r => ({
    r,
    accounts: accounts.filter(a => a.region_code === r.code),
    admins: approved.filter(m => m.role === 'country_admin' && (m.admin_region || m.region_code) === r.code).sort((a, b) => a.full_name.localeCompare(b.full_name)),
    reps: approved.filter(m => m.role === 'house_rep' && m.region_code === r.code).length
  }));
  const everywhere = accounts.filter(a => !a.region_code);
  const live = accounts.filter(a => a.active);
  return {
    evId, countries, everywhere, familyWide, accounts,
    noAccount: countries.filter(c => !c.accounts.some(a => a.active) && !everywhere.some(a => a.active)),
    noAdmin: countries.filter(c => !c.admins.length),
    live: live.length, hidden: accounts.length - live.length
  };
}
const pcScope = (a) => a.event_id ? (eventById(a.event_id)?.title || 'one event') : 'All events';
const pcContact = (m) => [m.phone, m.email].filter(Boolean);

function renderPayContactsView(el) {
  const d = payContactsData(); S.pcData = d;
  const evs = D().events.slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  el.innerHTML = `
  <div class="view-head">
    <div><div class="eyebrow">Collecting the family's money</div><h1 class="h-display">Bank accounts &amp; contacts</h1>
      <p class="sub">Every account published for collecting money, and the administrators to get in touch with in each country.</p></div>
    <div class="head-actions">${reportTabs()}</div>
  </div>
  <div class="toolbar">
    <label class="field inline"><span>Show accounts for</span><select onchange="S.pcEvent=this.value;renderView()">
      <option value="ALL" ${d.evId === 'ALL' ? 'selected' : ''}>Every event</option>
      ${evs.map(e => `<option value="${e.id}" ${d.evId === e.id ? 'selected' : ''}>${esc(e.title)}</option>`).join('')}</select></label>
    <div class="head-actions">
      <button class="btn btn-gold sm shine" onclick="exportPNG()">Save WhatsApp PNG</button>
      <button class="btn btn-ghost sm" onclick="exportPDF()">Save A4 PDF</button>
      <button class="btn btn-ok sm" onclick="openWhatsApp(payContactsText())">Share on WhatsApp</button>
      <button class="btn btn-ghost sm" onclick="copyOut(payContactsText())">Copy summary</button>
      <button class="btn btn-ghost sm" onclick="payContactsCSV()">Download CSV</button>
      ${canManagePay() ? '<button class="btn btn-ghost sm" onclick="managePayAccounts()">Manage accounts</button>' : ''}
    </div>
  </div>
  ${d.noAccount.length || d.noAdmin.length ? `<div class="banner warn">${[
      d.noAccount.length ? `<span><b>No account published</b> for ${d.noAccount.map(c => esc(c.r.name)).join(', ')}.${canManagePay() ? ' <button class="linkish" onclick="payAccountForm()">Publish one</button>' : ''}</span>` : '',
      d.noAdmin.length ? `<span><b>No country administrator</b> for ${d.noAdmin.map(c => esc(c.r.name)).join(', ')}, so family-wide administrators cover them.${can.rank() >= 4 ? ' <button class="linkish" onclick="S.membersTab=\'admins\';go(\'members\')">Appoint one</button>' : ''}</span>` : ''].filter(Boolean).join('<br>')}</div>` : ''}
  <div class="sheet-stage"><div id="report-sheet"></div></div>
  <div class="pc-contacts">${payContactsCards(d)}</div>`;
  renderPayContactsSheet(d);
}

// Interactive list under the sheet: message any administrator in one tap
function payContactsCards(d) {
  const person = (m, role) => `<div class="pc-person">${memberAvatar(m.id, 'sm')}<span><b onclick="openProfile('${m.id}')">${esc(m.full_name)}</b><small>${esc(role)}${pcContact(m).length ? ' · ' + pcContact(m).map(esc).join(' · ') : ''}</small></span>
    ${m.id !== meId() ? `<button class="btn btn-ghost xs" onclick="openInbox('${m.id}')">Message</button>` : ''}${m.phone ? `<a class="btn btn-ghost xs" href="https://wa.me/${esc(String(m.phone).replace(/[^\d]/g, ''))}" target="_blank" rel="noopener">WhatsApp</a>` : ''}</div>`;
  return `<div class="section-title" style="margin-top:18px"><span>Get in touch</span><em>tap a name to open their profile</em></div>
    <div class="pc-grid">
      ${d.countries.map(c => `<div class="card pad"><div class="eyebrow">${flag(c.r.code)} ${esc(c.r.name)}</div>
        ${c.admins.map(m => person(m, PC_ROLE.country_admin)).join('') || '<div class="t-muted" style="font-size:12.5px;margin:6px 0">No country administrator yet. Contact a family-wide administrator below.</div>'}</div>`).join('')}
      <div class="card pad"><div class="eyebrow">🌍 Family-wide</div>${d.familyWide.map(m => person(m, PC_ROLE[m.role])).join('') || '<div class="t-muted">None yet.</div>'}</div>
    </div>`;
}

async function renderPayContactsSheet(d) {
  const sheet = $('#report-sheet'); if (!sheet) return;
  const logo = await logoDataUrl();
  const mono = "font-family:'JetBrains Mono',monospace";
  const th = 'font-size:9.5px;text-transform:uppercase;color:#64748B;font-weight:700;letter-spacing:.05em;';
  const kpi = (label, value, sub, color = '#072826') => `<div style="padding:12px 14px;background:#FAF8F3;border:1px solid #EAE3D2;border-radius:10px;">
      <div style="${th}">${label}</div><div style="${mono};font-size:24px;font-weight:800;color:${color};line-height:1.15;margin-top:3px;">${value}</div><div style="font-size:10.5px;color:#64748B;margin-top:2px;">${sub}</div></div>`;
  const acc = (a) => {
    const k = PAY_KINDS[a.kind] || PAY_KINDS.other;
    return `<div style="border:1px solid #E6DDC8;border-radius:10px;padding:10px 12px;margin:0 0 8px;background:${a.active ? '#FFFFFF' : '#F6F3EC'};break-inside:avoid;">
      <div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline;">
        <div style="font-weight:800;color:#072826;font-size:12.5px;">${k[0]} ${esc(a.label)}${a.active ? '' : ' <span style="color:#B45309;font-size:10px;">(hidden from members)</span>'}</div>
        <div style="font-size:10px;color:#64748B;white-space:nowrap;">${esc(k[1])} · ${esc(pcScope(a))}</div></div>
      <table style="width:100%;border-collapse:collapse;margin-top:6px;font-size:11px;">${payFields(a).map(([l, v]) => `<tr><td style="color:#64748B;padding:2px 0;width:38%;">${esc(l)}</td><td style="${/number|code|swift|phone/i.test(l) ? mono + ';' : ''}font-weight:700;color:#102220;padding:2px 0;">${esc(v)}</td></tr>`).join('')}</table>
      ${a.instructions ? `<div style="font-size:10.5px;color:#475569;margin-top:6px;line-height:1.45;">${esc(a.instructions)}</div>` : ''}</div>`;
  };
  const who = (m, role) => `<div style="display:flex;justify-content:space-between;gap:8px;padding:5px 0;border-bottom:1px dashed #EEE7D8;font-size:11px;">
      <div><b style="color:#072826;">${esc(m.full_name)}</b><div style="color:#64748B;font-size:10px;">${esc(role)}</div></div>
      <div style="text-align:right;${mono};font-size:10.5px;color:#334155;">${pcContact(m).map(esc).join('<br>') || '<span style="font-family:inherit;color:#94A3B8;">Message on the portal</span>'}</div></div>`;
  const countryBlock = (c) => `<div style="margin-top:16px;break-inside:avoid;">
      <div style="display:flex;justify-content:space-between;align-items:center;background:#072826;color:#fff;border-radius:9px 9px 0 0;padding:8px 12px;">
        <div style="font-weight:800;font-size:13px;">${flag(c.r.code)} ${esc(c.r.name)}</div>
        <div style="font-size:10.5px;color:#F4C66A;font-weight:700;">${esc(c.r.currency || '')} · ${plural(c.accounts.filter(a => a.active).length, 'account')} · ${plural(c.admins.length, 'administrator')}</div></div>
      <div style="display:grid;grid-template-columns:1.35fr 1fr;gap:12px;border:1px solid #E6DDC8;border-top:0;border-radius:0 0 9px 9px;padding:12px;">
        <div><div style="${th}margin-bottom:6px;">Pay into</div>${c.accounts.map(acc).join('') || `<div style="font-size:11px;color:#9A3412;background:#FFF4E5;border:1px dashed #F2B77A;border-radius:8px;padding:8px 10px;">No account for ${esc(c.r.name)} yet${d.everywhere.some(a => a.active) ? ', use a family-wide account' : ''}.</div>`}</div>
        <div><div style="${th}margin-bottom:4px;">Get in touch</div>${c.admins.map(m => who(m, PC_ROLE.country_admin)).join('') || `<div style="font-size:11px;color:#475569;padding:5px 0;">No country administrator yet. The family-wide administrators below look after ${esc(c.r.name)}.</div>`}
          ${c.reps ? `<div style="font-size:10px;color:#64748B;margin-top:6px;">${plural(c.reps, 'house representative')} in ${esc(c.r.name)} can also help.</div>` : ''}</div>
      </div></div>`;
  sheet.innerHTML = `
    <div style="height:8px;background:linear-gradient(90deg,#072826 70%,#F4A91E 70%);"></div>
    <div style="padding:26px 32px 28px;">
      <div style="display:flex;justify-content:space-between;align-items:center;padding-bottom:14px;border-bottom:2px solid #072826;gap:14px;">
        <div style="display:flex;align-items:center;gap:14px;"><img src="${logo}" style="height:60px;width:auto;"/>
          <div><div style="font-family:'Cinzel',serif;font-size:17px;font-weight:800;color:#072826;letter-spacing:.04em;">CHARLES THATHA NCUBE FAMILY</div>
          <div style="font-size:11.5px;font-weight:700;color:#C9830B;text-transform:uppercase;letter-spacing:.13em;">Bank Accounts &amp; Contacts${d.evId !== 'ALL' ? ' · ' + esc(eventById(d.evId)?.title || '') : ''}</div></div></div>
        <div style="text-align:right;font-size:10.5px;color:#475569;line-height:1.55;"><div><b>Generated:</b> ${fmtDateTime(new Date().toISOString())}</div><div><b>Prepared by:</b> ${esc(S.me.full_name)}</div><div><b>Portal:</b> thathaclan.github.io</div></div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:16px;">
        ${kpi('Accounts published', d.live, d.hidden ? `+${d.hidden} hidden from members` : 'visible to the family')}
        ${kpi('Countries covered', `${d.countries.length - d.noAccount.length}/${d.countries.length}`, d.noAccount.length ? 'missing: ' + d.noAccount.map(c => c.r.code).join(', ') : 'every country has an account', d.noAccount.length ? '#B45309' : '#047857')}
        ${kpi('Country administrators', d.countries.reduce((s, c) => s + c.admins.length, 0), d.noAdmin.length ? 'none yet in ' + d.noAdmin.map(c => c.r.code).join(', ') : 'every country covered', d.noAdmin.length ? '#B45309' : '#072826')}
        ${kpi('Family-wide administrators', d.familyWide.length, 'cover every country')}
      </div>
      ${d.everywhere.length ? `<div style="margin-top:16px;"><div style="${th}margin-bottom:6px;">🌍 Accepted from every country</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:0 10px;">${d.everywhere.map(acc).join('')}</div></div>` : ''}
      ${d.countries.map(countryBlock).join('')}
      <div style="margin-top:16px;break-inside:avoid;"><div style="${th}margin-bottom:4px;">🌍 Family-wide administrators</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0 18px;">${d.familyWide.map(m => who(m, PC_ROLE[m.role])).join('')}</div></div>
      <div style="margin-top:16px;padding:10px 12px;background:#FAF8F3;border:1px solid #EAE3D2;border-radius:9px;font-size:10.5px;color:#475569;line-height:1.5;">
        Use your house name as the payment reference unless an account says otherwise. After paying, record the payment on the portal with your proof so your country administrator can confirm it. Only administrators can publish or change these details, and every change is recorded in the audit trail.</div>
    </div><div style="height:6px;background:#072826;"></div>`;
}

function payContactsText() {
  const d = payContactsData();
  const contact = (m, role) => `• ${m.full_name} (${role})${pcContact(m).length ? ': ' + pcContact(m).join(', ') : ''}`;
  const acc = (a) => [`${(PAY_KINDS[a.kind] || PAY_KINDS.other)[0]} *${a.label}*${a.event_id ? ' · ' + pcScope(a) : ''}`, ...payFields(a).map(([l, v]) => `${l}: ${v}`)].join('\n');
  const live = (l) => l.filter(a => a.active);
  return [`*💳 Bank accounts & contacts*`, `_Thatha Descendants · ${fmtDate(today())}_`, WA_BAR,
    ...(live(d.everywhere).length ? ['', '*🌍 From any country*', ...live(d.everywhere).map(acc)] : []),
    ...d.countries.flatMap(c => ['', `*${c.r.flag && c.r.flag !== '🌍' ? c.r.flag + ' ' : ''}${c.r.name}*`,
      ...(live(c.accounts).length ? live(c.accounts).map(acc) : ['No account for this country yet.']),
      ...(c.admins.length ? ['_Get in touch:_', ...c.admins.map(m => contact(m, 'country administrator'))] : ['_Get in touch with a family-wide administrator below._'])]),
    '', '*Family-wide administrators*', ...d.familyWide.map(m => contact(m, PC_ROLE[m.role].toLowerCase())),
    '', WA_BAR, 'After paying, record it on the portal with your proof of payment 🙏🏾', portalURL()].join('\n');
}

function payContactsCSV() {
  const d = payContactsData();
  const rows = [];
  const accRow = (country, a) => rows.push(['Account', country, a.label, (PAY_KINDS[a.kind] || PAY_KINDS.other)[1], pcScope(a), a.bank_name, a.account_name, a.account_number, a.branch_code, a.swift, a.currency, a.reference_hint, a.contact_name, a.contact_phone, a.active ? 'Visible' : 'Hidden', '', '']);
  const admRow = (country, m, role) => rows.push(['Administrator', country, m.full_name, role, '', '', '', '', '', '', '', '', '', '', '', m.phone || '', m.email || '']);
  d.everywhere.forEach(a => accRow('All countries', a));
  d.countries.forEach(c => { c.accounts.forEach(a => accRow(c.r.name, a)); c.admins.forEach(m => admRow(c.r.name, m, PC_ROLE.country_admin)); });
  d.familyWide.forEach(m => admRow('All countries', m, PC_ROLE[m.role]));
  downloadCSV(`Thatha-Bank-Accounts-and-Contacts-${today()}`, ['Type', 'Country', 'Name', 'Kind / role', 'Event', 'Bank / service', 'Account name', 'Account / number', 'Branch / sort code', 'SWIFT', 'Currency', 'Reference', 'Give to', 'Contact phone', 'Status', 'Phone', 'E-mail'], rows);
}
