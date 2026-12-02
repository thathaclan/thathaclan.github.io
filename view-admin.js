/* MEMBERS & APPROVALS · SUPER CONSOLE · PROFILE & THEMES */
'use strict';

// ---------------- Members ----------------
VIEW_RENDER.members = (el) => {
  const all = D().members;
  const pending = all.filter(x => x.status === 'pending' && can.manageMember(x));
  const tab = S.membersTab === 'pending' && !pending.length ? 'directory' : S.membersTab;
  const q = (S.memberSearch || '').toLowerCase(), rf = S.memberRegion || 'ALL';
  let list = tab === 'pending' ? pending : tab === 'admins' ? all.filter(x => RANKN(x.role) >= 2) : all;
  if (rf !== 'ALL') list = list.filter(x => x.region_code === rf);
  if (q) list = list.filter(x => [x.full_name, x.email, x.city, x.country, house(x.child_house_id)?.name].join(' ').toLowerCase().includes(q));
  const byRegion = D().regions.map(r => ({ r, n: all.filter(x => x.region_code === r.code && x.status === 'approved').length }));
  el.innerHTML = `
  <div class="view-head">
    <div><div class="eyebrow">${S.me.role === 'country_admin' ? `Scope · ${flag(S.me.admin_region)} ${esc(region(S.me.admin_region).name)}` : S.me.role === 'house_rep' ? `Scope · ${esc(house(S.me.child_house_id)?.name || '')}` : 'Whole clan'}</div>
      <h1 class="h-display">Members &amp; Approvals</h1>
      <p class="sub">New registrations wait here until approved. Approve people you can vouch for, place them in the right Children House, and appoint representatives and country administrators.</p></div>
  </div>
  <div class="reg-stats" style="margin-bottom:18px">${byRegion.map(({ r, n }) => `<div class="ft-stat" style="cursor:pointer" onclick="S.memberRegion='${S.memberRegion === r.code ? 'ALL' : r.code}';renderView()"><b>${flag(r.code)} ${n}</b><span>${esc(r.name)}</span></div>`).join('')}</div>
  <div class="toolbar">
    <div class="seg"><button class="${tab === 'pending' ? 'on' : ''}" onclick="S.membersTab='pending';renderView()">Awaiting approval<em>${pending.length}</em></button><button class="${tab === 'directory' ? 'on' : ''}" onclick="S.membersTab='directory';renderView()">Directory<em>${all.length}</em></button><button class="${tab === 'admins' ? 'on' : ''}" onclick="S.membersTab='admins';renderView()">Leadership</button></div>
    <div class="search" style="width:min(300px,100%)"><svg viewBox="0 0 24 24"><path d="M21 21l-4.35-4.35M17 11A6 6 0 115 11a6 6 0 0112 0z"/></svg><input type="search" placeholder="Search name, e-mail, city, house…" value="${esc(S.memberSearch || '')}" onchange="S.memberSearch=this.value;renderView()"></div>
  </div>
  ${list.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Member</th><th>House</th><th>Lives in</th><th>Role</th><th>Status</th><th>${tab === 'pending' ? 'Registered' : 'Joined'}</th><th></th></tr></thead><tbody>
    ${list.map(x => `<tr class="click" onclick="if(!event.target.closest('button'))memberModal('${x.id}')">
      <td><div class="person-cell"><div class="avatar">${initials(x.full_name)}</div><div><b>${esc(x.full_name)}</b>${x.id === S.me.id ? ' <span class="chip">You</span>' : ''}<div class="t-muted" style="font-size:11px">${esc(x.email || '')}${x.phone ? ' · ' + esc(x.phone) : ''}</div>${x.relationship_note ? `<div class="t-muted" style="font-size:11px;font-style:italic">“${esc(x.relationship_note)}”</div>` : ''}</div></div></td>
      <td>${esc(house(x.child_house_id)?.name || '—')}<div class="t-muted" style="font-size:11px">${esc(grandOf(x.child_house_id)?.name || '')}</div></td>
      <td>${flag(x.region_code)} ${esc(x.city || '')}<div class="t-muted" style="font-size:11px">${esc(x.country || region(x.region_code).name)}</div></td>
      <td>${roleBadge(x.role)}${x.admin_region ? ` <span class="chip ghost">${flag(x.admin_region)} ${esc(x.admin_region)}</span>` : ''}</td>
      <td>${statusChip(x.status)}</td>
      <td class="t-muted" style="font-size:11.5px">${timeAgo(x.approved_at || x.created_at)}</td>
      <td style="white-space:nowrap">${x.status === 'pending' && can.manageMember(x) ? `<button class="btn btn-ok xs" onclick="approveMember('${x.id}')">Approve</button> <button class="btn btn-ghost xs" onclick="rejectMember('${x.id}')">Reject</button>` : can.manageMember(x) ? '<button class="btn btn-ghost xs">Manage</button>' : ''}</td>
    </tr>`).join('')}</tbody></table></div>` : `<div class="card pad"><div class="empty">${tab === 'pending' ? '✓ No one is waiting for approval.' : 'No members match.'}</div></div>`}`;
};
async function approveMember(id) { const ok = await act(() => S.api.adminUpdateMember(id, { status: 'approved' }), `${member(id)?.full_name} approved — welcome to the portal.`); if (ok) Burst.at(innerWidth / 2, innerHeight / 2, 30); }
async function rejectMember(id) {
  const r = await confirmBox(`Reject ${member(id)?.full_name}?`, 'They will see your note when they sign in.', 'Reject', true, 'Note to the applicant');
  if (r !== null) act(() => S.api.adminUpdateMember(id, { status: 'rejected', note: r || 'Not approved' }), 'Registration rejected.');
}
function memberModal(id) {
  const x = member(id); if (!x) return;
  const manage = can.manageMember(x) && x.id !== S.me.id;
  const roles = can.assignable();
  const myPayments = D().contributions.filter(c => c.submitted_by === x.id);
  const m = openModal(`<h3><span class="avatar">${initials(x.full_name)}</span> ${esc(x.full_name)}</h3>
    <div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">${roleBadge(x.role)} ${statusChip(x.status)}</div>
    <dl class="kv">
      ${x.email ? `<dt>E-mail</dt><dd>${esc(x.email)}</dd>` : ''}${x.phone ? `<dt>Phone</dt><dd>${esc(x.phone)}</dd>` : ''}
      <dt>Lives in</dt><dd>${flag(x.region_code)} ${esc([x.city, x.country || region(x.region_code).name].filter(Boolean).join(', '))}</dd>
      <dt>House</dt><dd>${esc(houseLabel(x.child_house_id))}</dd>
      ${x.relationship_note ? `<dt>Connection</dt><dd>${esc(x.relationship_note)}</dd>` : ''}
      ${x.person_id ? `<dt>In the tree as</dt><dd>${esc(person(x.person_id)?.full_name || '')}</dd>` : ''}
      <dt>Registered</dt><dd>${fmtDateTime(x.created_at)}</dd>
      ${x.approved_by ? `<dt>Approved by</dt><dd>${esc(memberName(x.approved_by))} · ${fmtDateTime(x.approved_at)}</dd>` : ''}
      ${x.status_note ? `<dt>Note</dt><dd>${esc(x.status_note)}</dd>` : ''}
      <dt>Payments submitted</dt><dd>${myPayments.length}</dd>
    </dl>
    ${manage ? `<div class="form-grid" style="margin-top:16px;padding-top:14px;border-top:1px solid var(--line)">
      <label class="field"><span>Status</span><select name="status">${['approved', 'pending', 'suspended', 'rejected'].map(s => `<option ${x.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      <label class="field"><span>Role</span><select name="role" ${roles.length < 2 ? 'disabled' : ''}>${Object.keys(ROLES).filter(r => roles.includes(r) || r === x.role).map(r => `<option value="${r}" ${x.role === r ? 'selected' : ''}>${ROLES[r].label}</option>`).join('')}</select></label>
      <label class="field"><span>Administers country</span><select name="admin_region">${regionOptions(x.admin_region || x.region_code)}</select><small>Used when the role is Country Administrator.</small></label>
      <label class="field"><span>Children House</span><select name="child_house_id" ${can.countryAdmin() ? '' : 'disabled'}>${houseOptions(x.child_house_id, { emptyLabel: '— none —' })}</select></label>
      <label class="field full"><span>Note</span><input name="note" value="" placeholder="Optional note (e.g. reason for change)"></label>
    </div>` : x.id === S.me.id ? '<div class="banner info" style="margin-top:14px">You cannot change your own role or status. Edit your details on your Profile page.</div>' : ''}
    <div class="modal-actions"><button class="btn btn-ghost" data-x>Close</button>${manage ? '<button class="btn btn-gold" data-ok>Save changes</button>' : ''}</div>`, { wide: true });
  m.querySelector('[data-x]').onclick = () => closeModal(m);
  m.querySelector('[data-ok]')?.addEventListener('click', async () => {
    const f = formData(m);
    const o = {};
    if (f.status !== x.status) o.status = f.status;
    if (f.role && f.role !== x.role) o.role = f.role;
    if ((f.role || x.role) === 'country_admin' && f.admin_region !== x.admin_region) o.admin_region = f.admin_region;
    if (f.child_house_id && f.child_house_id !== x.child_house_id) o.child_house_id = f.child_house_id;
    if (f.note) o.note = f.note;
    if (!Object.keys(o).length) return closeModal(m);
    if ((o.role === 'super_user' || o.role === 'clan_admin') && !(await confirmBox('Appoint a senior administrator?', `${esc(x.full_name)} will become <b>${ROLES[o.role].label}</b> with wide powers over the clan records.`, 'Appoint'))) return;
    if (await act(() => S.api.adminUpdateMember(x.id, o), 'Member updated.')) closeModal(m);
  });
}

// ---------------- Super console ----------------
VIEW_RENDER.console = (el) => {
  const tabs = [['houses', 'Houses & Lineages'], ['audit', 'Audit Trail'], ['data', 'Data & Backups']];
  if (can.super()) tabs.push(['settings', 'Settings & Connection']);
  const tab = tabs.some(t => t[0] === S.consoleTab) ? S.consoleTab : 'houses';
  el.innerHTML = `
  <div class="view-head">
    <div><div class="eyebrow">${can.super() ? '⚡ Super User · Vuselelo Dube engineering access' : 'Clan Administrator'}</div><h1 class="h-display">${can.super() ? 'Super Console' : 'Clan Administration'}</h1>
      <p class="sub">${can.super() ? 'Full control: lineage structure, roles at every level, unsealing (with a logged reason), connection settings and data. Every change is written to the permanent audit trail.' : 'Manage the lineage structure and review the audit trail.'}</p></div>
  </div>
  <div class="toolbar"><div class="seg">${tabs.map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" onclick="S.consoleTab='${k}';renderView()">${l}</button>`).join('')}</div></div>
  <div id="console-body"></div>`;
  ({ houses: consoleHouses, audit: consoleAudit, data: consoleData, settings: consoleSettings })[tab]($('#console-body', el));
};
function consoleHouses(el) {
  el.innerHTML = `<div class="head-actions" style="margin-bottom:14px"><button class="btn btn-gold sm" onclick="grandForm()">+ Grand House</button><button class="btn btn-ghost sm" onclick="childForm()">+ Children House</button></div>
  <div class="events-grid">${D().grand.map(g => `<div class="ev" style="--acc:${g.accent}">
    <div style="display:flex;align-items:center;gap:10px"><span class="dot" style="background:${g.accent};color:${g.accent};width:14px;height:14px"></span><h3 style="margin:0;flex:1">${esc(g.name)}</h3><button class="btn btn-ghost xs" onclick="grandForm('${g.id}')">Edit</button></div>
    <div class="pay-list" style="margin-top:12px">${D().houses.filter(h => h.grand_house_id === g.id).sort((a, b) => a.sort - b.sort).map(h => `<div class="pay" style="grid-template-columns:1fr auto" onclick="childForm('${h.id}')"><div><div class="who">${esc(h.name)}${h.archived ? ' <span class="chip bad">archived</span>' : ''}</div><div class="meta">${D().people.filter(p => p.child_house_id === h.id).length} people · ${D().members.filter(x => x.child_house_id === h.id).length} members · id ${esc(h.id)}</div></div><span class="t-gold">Edit</span></div>`).join('')}</div>
  </div>`).join('')}</div>`;
}
function grandForm(id) {
  const g = D().grand.find(x => x.id === id) || { accent: '#F4A91E' };
  const m = openModal(`<h3>${id ? 'Edit Grand House' : 'New Grand House'}</h3><div class="form-grid" style="margin-top:14px">
    <label class="field"><span>Name</span><input name="name" value="${esc(g.name || '')}"></label>
    <label class="field"><span>Accent colour</span><input name="accent" type="text" value="${esc(g.accent)}" placeholder="#F4A91E"></label></div>
    <div class="modal-actions"><button class="btn btn-ghost" data-x>Cancel</button><button class="btn btn-gold" data-ok>Save</button></div>`);
  m.querySelector('[data-x]').onclick = () => closeModal(m);
  m.querySelector('[data-ok]').onclick = async () => {
    const f = formData(m); if (!f.name) return toast('Enter a name.', true);
    const row = { id: id || f.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), name: f.name.toUpperCase(), accent: /^#[0-9a-f]{6}$/i.test(f.accent) ? f.accent : '#F4A91E', sort: g.sort || D().grand.length + 1 };
    if (await act(() => S.api.saveGrandHouse(row), 'Grand House saved.')) closeModal(m);
  };
}
function childForm(id) {
  const h = D().houses.find(x => x.id === id) || { grand_house_id: D().grand[0]?.id, archived: false };
  const m = openModal(`<h3>${id ? 'Edit Children House' : 'New Children House'}</h3><div class="form-grid" style="margin-top:14px">
    <label class="field"><span>Name</span><input name="name" value="${esc(h.name || '')}" placeholder="e.g. Sipho House"></label>
    <label class="field"><span>Grand House</span><select name="grand_house_id">${D().grand.map(g => `<option value="${g.id}" ${g.id === h.grand_house_id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select></label>
    <label class="field"><span>Order</span><input name="sort" type="number" value="${esc(h.sort || '')}"></label>
    ${id ? `<label class="toggle" style="align-self:end;color:var(--text)"><input type="checkbox" name="archived" ${h.archived ? 'checked' : ''}><span></span> Archived (hidden, history kept)</label>` : ''}</div>
    <div class="modal-actions"><button class="btn btn-ghost" data-x>Cancel</button><button class="btn btn-gold" data-ok>Save</button></div>`);
  m.querySelector('[data-x]').onclick = () => closeModal(m);
  m.querySelector('[data-ok]').onclick = async () => {
    const f = formData(m); if (!f.name) return toast('Enter a name.', true);
    const name = /house$/i.test(f.name) ? f.name : f.name + ' House';
    const row = { id: id || `${f.grand_house_id}-${name.toLowerCase().replace(/\s*house$/, '').replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36).slice(-4)}`, grand_house_id: f.grand_house_id, name, sort: Number(f.sort) || (D().houses.filter(x => x.grand_house_id === f.grand_house_id).length + 1), archived: !!f.archived };
    if (await act(() => S.api.saveChildHouse(row), 'Children House saved.')) closeModal(m);
  };
}
function consoleAudit(el) {
  const q = (S.auditSearch || '').toLowerCase();
  const rows = D().audit.filter(a => !q || JSON.stringify(a).toLowerCase().includes(q)).slice(0, 300);
  const icon = (a) => /sealed/.test(a.action) ? '🔒' : /unsealed/.test(a.action) ? '🔓' : /delete/.test(a.action) ? '🗑️' : /insert/.test(a.action) ? '➕' : '✏️';
  const summary = (d) => { if (!d) return ''; const s = JSON.stringify(d.new || d.old || d); return esc(s.length > 160 ? s.slice(0, 160) + '…' : s); };
  el.innerHTML = `<div class="card pad"><div class="section-title"><span>Permanent audit trail</span><div class="search" style="width:min(300px,100%)"><svg viewBox="0 0 24 24"><path d="M21 21l-4.35-4.35M17 11A6 6 0 115 11a6 6 0 0112 0z"/></svg><input type="search" placeholder="Filter…" value="${esc(S.auditSearch || '')}" onchange="S.auditSearch=this.value;renderView()"></div></div>
    <p class="t-muted" style="font-size:12px;margin-top:6px">Written by the database on every change. Nobody — not even the Super User — can edit or delete these entries.</p>
    <div class="tbl-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Details</th></tr></thead><tbody>
    ${rows.map(a => `<tr><td class="mono" style="font-size:11px;white-space:nowrap">${fmtDateTime(a.at)}</td><td>${esc(a.actor_name || 'system')}</td><td>${icon(a)} <b>${esc(a.action)}</b></td><td class="mono" style="font-size:10.5px;color:var(--muted);max-width:520px;word-break:break-all">${summary(a.details)}</td></tr>`).join('') || '<tr><td colspan="4"><div class="empty">No entries.</div></td></tr>'}
    </tbody></table></div></div>`;
}
function consoleData(el) {
  el.innerHTML = `<div class="grid-auto">
    <div class="card pad c6"><div class="section-title"><span>Full backup</span></div><p class="sub">Download everything you can see — events, payments, family tree, members and audit — as one JSON file. Keep copies safe.</p>
      <div class="head-actions" style="margin-top:14px"><button class="btn btn-gold" onclick="exportAll()">Download full backup</button></div></div>
    <div class="card pad c6"><div class="section-title"><span>Import desktop v1 ledger</span></div><p class="sub">Bring payments from the first desktop version (Admin → Export Backup) into an event. Each paid house becomes a confirmed South African payment.${can.super() ? '' : ' Super User only.'}</p>
      ${can.super() ? `<div class="form-grid" style="margin-top:12px"><label class="field"><span>Into event</span><select id="imp-event">${eventOptions(S.ev)}</select></label><label class="field"><span>Backup file (.json)</span><input type="file" id="imp-file" accept=".json,application/json"></label></div>
      <div class="head-actions" style="margin-top:12px"><button class="btn btn-ghost" onclick="importV1()">Import payments</button></div>` : ''}</div>
  </div>`;
}
function exportAll() {
  const blob = new Blob([JSON.stringify({ exported_at: new Date().toISOString(), exported_by: S.me.full_name, mode: S.api.mode, ...S.data }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `Thatha-Full-Backup-${today()}.json`; a.click();
  toast('Full backup downloaded.');
}
async function importV1() {
  const file = $('#imp-file').files[0], evId = $('#imp-event').value;
  if (!file) return toast('Choose the backup file.', true);
  const ev = eventById(evId); if (ev?.status === 'sealed') return toast('That event is sealed.', true);
  let raw; try { raw = JSON.parse(await file.text()); } catch (_) { return toast('That file is not valid JSON.', true); }
  const paid = (raw.lineages || []).flatMap(l => (l.houses || []).filter(h => (h.paid || Number(h.amount) > 0) && Number(h.amount) > 0));
  if (!paid.length) return toast('No paid houses found in that file.', true);
  if (!(await confirmBox('Import payments?', `${paid.length} payment(s) will be added to <b>${esc(ev.title)}</b> and confirmed by you.`, 'Import'))) return;
  let n = 0, skipped = 0;
  for (const hRow of paid) {
    if (!house(hRow.id)) { skipped++; continue; }
    try {
      const c = await S.api.submitContribution({ event_id: evId, child_house_id: hRow.id, payer_name: hRow.name.replace(/\s*House$/i, '') + ' family', region_code: 'SA', amount: Number(hRow.amount), currency: 'ZAR', fx_to_zar: 1, method: hRow.method || 'Cash', reference: hRow.note || 'Imported from desktop v1', paid_on: hRow.paidAt ? new Date(hRow.paidAt).toISOString().slice(0, 10) : today(), notes: 'Imported from desktop ledger v1' });
      await S.api.reviewContribution(c.id, 'confirmed', 'Imported from desktop ledger v1');
      n++;
    } catch (e) { skipped++; console.warn(e); }
  }
  await refresh(); toast(`Imported ${n} payment(s)${skipped ? `, skipped ${skipped}` : ''}.`);
}
function consoleSettings(el) {
  const st = D().settings || {};
  const c = connection();
  el.innerHTML = `<div class="grid-auto">
    <div class="card pad c6"><div class="section-title"><span>Database connection</span>${statusChip(S.api.mode === 'demo' ? 'pending' : 'approved').replace('Pending approval', 'Demo mode').replace('Approved', 'Live')}</div>
      <dl class="kv"><dt>Mode</dt><dd>${S.api.mode === 'demo' ? 'Demo \u2014 data stays in this browser' : 'Live \u2014 shared worldwide'}</dd><dt>Project</dt><dd class="mono">${esc(maskRef(c.url))}</dd><dt>Live sync</dt><dd>${S.api.mode === 'demo' ? 'Between tabs on this device' : esc(S.api.realtimeStatus || 'connecting')}</dd></dl>
      <div class="head-actions" style="margin-top:14px"><button class="btn btn-gold" onclick="connectionForm()">Connection details</button>${S.api.mode === 'demo' ? '<button class="btn btn-ghost" onclick="resetDemo()">Reset demo data</button>' : ''}</div></div>
    <div class="card pad c6"><div class="section-title"><span>Clan settings</span></div>
      <div class="form-grid" style="margin-top:12px">
        <label class="field full"><span>Clan name</span><input id="set-clan" value="${esc(st.clan_name || 'Charles Thatha Ncube')}"></label>
        <label class="field full"><span>Super User e-mail (auto-approved on sign-up)</span><input id="set-super" type="email" value="${esc(st.super_user_email || SUPER_USER_EMAIL)}"></label>
      </div><div class="head-actions" style="margin-top:12px"><button class="btn btn-ghost" onclick="saveSettings()">Save settings</button></div></div>
    <div class="card pad c12" id="notice-card"><div class="section-title"><span>E-mail notices</span><em id="notice-chip">checking…</em></div>
      <div class="form-grid" style="margin-top:12px">
        <label class="field"><span>Sender name</span><input id="ntc-name" value="${esc(st.notify_from_name || 'Thatha Descendants')}"></label>
        <label class="field"><span>Sender e-mail (verified in Brevo)</span><input id="ntc-from" type="email" value="${esc(st.notify_from_email || st.super_user_email || SUPER_USER_EMAIL)}"></label>
        <label class="field full"><span>Portal address used in e-mail buttons</span><input id="ntc-url" value="${esc(st.portal_url || 'https://thathaclan.github.io/')}"></label>
        <label class="toggle" style="grid-column:1/-1;color:var(--text);font-size:13px"><input type="checkbox" id="ntc-on" ${st.notify_enabled === false ? '' : 'checked'}><span></span><b>Send e-mail notices</b></label>
      </div>
      <div class="head-actions" style="margin-top:12px"><button class="btn btn-ghost" onclick="saveNoticeSettings()">Save</button><button class="btn btn-gold" onclick="sendTestNotice()">Send me a test</button><button class="btn btn-ghost" onclick="loadNoticeStatus()">Refresh log</button></div>
      <div id="notice-log" style="margin-top:14px"></div></div>
  </div>`;
  loadNoticeStatus();
}
const NOTICE_KIND = { registration: 'New registration', approved: 'Member approved', rejected: 'Registration declined', suspended: 'Access paused', role: 'Role changed',
  payment_submitted: 'Payment to confirm', payment_confirmed: 'Payment confirmed', payment_rejected: 'Payment rejected', announcement: 'Announcement',
  event_new: 'New event', event_sealed: 'Event sealed', event_unsealed: 'Event unsealed', test: 'Test' };
async function loadNoticeStatus() {
  const chip = $('#notice-chip'), box = $('#notice-log'); if (!box) return;
  try {
    const st = await S.api.noticeStatus();
    if (st.demo) { chip.textContent = 'demo mode — not sent'; box.innerHTML = '<div class="empty">Notices are sent only from the live portal.</div>'; return; }
    chip.innerHTML = st.key_set ? `Brevo connected · ${st.sent_24h || 0} sent in 24 h` : '<b style="color:var(--bad,#e5484d)">Brevo API key missing</b>';
    const rows = st.recent || [];
    const badge = (s) => `<span class="chip ${({ sent: 'ok', queued: 'wait', skipped: 'wait', failed: 'bad', error: 'bad' })[s] || ''}">${esc(s)}</span>`;
    box.innerHTML = (st.key_set ? '' : `<div class="empty" style="text-align:left">Add your Brevo <b>API key</b> in Supabase → Project Settings → <b>Vault</b> as a secret named <code>brevo_api_key</code>. Until then notices are logged here as <i>skipped</i>.</div>`)
      + (rows.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>When</th><th>Notice</th><th>Subject</th><th>To</th><th>Status</th></tr></thead><tbody>${rows.map(r => `<tr><td class="mono">${esc(new Date(r.at).toLocaleString())}</td><td>${esc(NOTICE_KIND[r.kind] || r.kind)}</td><td>${esc(r.subject || '')}${r.detail ? `<div class="t-muted" style="font-size:11px">${esc(r.detail)}</div>` : ''}</td><td>${r.recipients}</td><td>${badge(r.status)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No notices sent yet.</div>');
  } catch (e) { chip.textContent = 'not set up'; box.innerHTML = `<div class="empty">${esc(e.message || String(e))}</div>`; }
}
async function saveNoticeSettings() {
  const ok = await act(() => S.api.updateSettings({ notify_from_name: $('#ntc-name').value.trim() || 'Thatha Descendants', notify_from_email: $('#ntc-from').value.trim().toLowerCase(),
    portal_url: $('#ntc-url').value.trim() || 'https://thathaclan.github.io/', notify_enabled: $('#ntc-on').checked }), 'E-mail notice settings saved.');
  if (ok) loadNoticeStatus();
}
async function sendTestNotice() {
  try { const r = await S.api.sendTestNotice(); toast(/^queued/.test(r || '') ? `Test sent to ${S.me.email}. Check your inbox (and Spam).` : `Not sent: ${r}`, !/^queued/.test(r || '')); }
  catch (e) { toast(e.message || String(e), true); }
  setTimeout(loadNoticeStatus, 4000);
}
async function saveSettings() { act(() => S.api.updateSettings({ clan_name: $('#set-clan').value.trim(), super_user_email: $('#set-super').value.trim().toLowerCase() }), 'Settings saved.'); }

// ---------------- Profile & themes ----------------
VIEW_RENDER.profile = (el) => {
  const me = S.me, theme = document.documentElement.dataset.theme;
  const mine = D().contributions.filter(c => c.submitted_by === me.id).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  const linked = person(me.person_id);
  el.innerHTML = `
  <div class="view-head"><div><div class="eyebrow">Your account</div><h1 class="h-display">${esc(me.full_name)}</h1>
    <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">${roleBadge(me.role)}${me.admin_region ? `<span class="chip">${flag(me.admin_region)} Administers ${esc(region(me.admin_region).name)}</span>` : ''}<span class="chip ghost">${esc(houseLabel(me.child_house_id))}</span></div></div>
    <div class="head-actions"><button class="btn btn-ghost" onclick="signOut()">Sign out</button></div></div>
  <div class="grid-auto">
    <div class="card pad c12"><div class="section-title"><span>Theme</span><em>saved to your account on every device</em></div>
      <div class="themes" style="margin-top:14px">${[['green', 'Thatha Green', 'sw-green'], ['dark', 'Midnight Dark', 'sw-dark'], ['light', 'Ivory Light', 'sw-light'], ['yellow', 'Heritage Gold', 'sw-yellow']].map(([k, l, c]) => `<button class="theme-swatch ${theme === k ? 'on' : ''}" onclick="setTheme('${k}')"><i class="${c}"></i>${l}</button>`).join('')}</div></div>
    <div class="card pad c7"><div class="section-title"><span>My details</span></div>
      <div class="form-grid" style="margin-top:14px" id="prof-form">
        <label class="field full"><span>Full name</span><input name="full_name" value="${esc(me.full_name)}"></label>
        <label class="field"><span>Phone / WhatsApp</span><input name="phone" value="${esc(me.phone || '')}"></label>
        <label class="field"><span>Where you live</span><select name="region_code">${regionOptions(me.region_code)}</select></label>
        <label class="field"><span>City / town</span><input name="city" value="${esc(me.city || '')}"></label>
        <label class="field"><span>Country</span><input name="country" value="${esc(me.country || '')}"></label>
        <label class="field full"><span>How you are connected</span><input name="relationship_note" value="${esc(me.relationship_note || '')}"></label>
        ${can.clan() ? `<label class="field full"><span>Children House</span><select id="my-house" onchange="act(()=>S.api.adminUpdateMember(S.me.id,{child_house_id:this.value}),'Your house is updated.')">${houseOptions(me.child_house_id, { emptyLabel: '— choose your house —' })}</select><small>As an administrator you can set your own house.</small></label>` : `<label class="field full"><span>Children House</span><input value="${esc(houseLabel(me.child_house_id))}" disabled><small>Ask an administrator if this needs to change.</small></label>`}
      </div>
      <div class="head-actions" style="margin-top:14px"><button class="btn btn-gold" onclick="saveProfile()">Save details</button></div></div>
    <div class="card pad c5"><div class="section-title"><span>Security &amp; preferences</span></div>
      <div class="space-y-3" style="margin-top:14px">
        <label class="field"><span>New password</span><input id="new-pw" type="password" minlength="8" placeholder="At least 8 characters"></label>
        <button class="btn btn-ghost" onclick="changePw()">Change password</button>
        <div style="padding-top:10px;border-top:1px solid var(--line)"><label class="toggle" style="color:var(--text);font-size:13px"><input type="checkbox" id="my-notify" ${me.notify_email === false ? '' : 'checked'} onchange="setMyNotices(this.checked)"><span></span><b>E-mail notices</b></label>
          <p class="t-muted" style="font-size:11px;margin-top:6px">Approvals, payment confirmations, announcements and new events, sent to ${esc(me.email || 'your e-mail')}.</p></div>
        <div style="padding-top:10px;border-top:1px solid var(--line)"><div class="t-muted" style="font-size:12px">In the family tree as</div><b>${linked ? esc(linked.full_name) : '— not linked —'}</b>
          <div style="margin-top:8px"><button class="btn btn-ghost sm" onclick="${me.child_house_id ? `openHouseTree('${me.child_house_id}')` : "toast('Ask an administrator to set your house first.',true)"}">${linked ? 'Open my family tree' : 'Find myself in the tree'}</button></div>
          <p class="t-muted" style="font-size:11px;margin-top:6px">Open a person card in your house tree and press <b>This is me</b>.</p></div>
      </div></div>
    <div class="card pad c12"><div class="section-title"><span>My submitted payments</span><em>${mine.length}</em></div>
      <div class="pay-list" style="margin-top:12px">${mine.map(c => payRow(c).replace('<div class="who">', `<div class="who">${esc(eventById(c.event_id)?.title || '')} · `)).join('') || '<div class="empty">You have not submitted any payments yet.</div>'}</div></div>
  </div>`;
};
async function saveProfile() { const f = formData($('#prof-form')); if (!f.full_name) return toast('Name cannot be empty.', true); act(() => S.api.updateMyProfile(f), 'Your details are saved.'); }
async function setMyNotices(on) { act(() => S.api.updateMyProfile({ notify_email: on }), on ? 'E-mail notices are on.' : 'E-mail notices are off.'); }
async function changePw() { const v = $('#new-pw').value; if (v.length < 8) return toast('Use at least 8 characters.', true); act(() => S.api.changePassword(v), 'Password changed.'); }
