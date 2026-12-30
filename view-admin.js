/* MEMBERS & APPROVALS · SUPER CONSOLE · PROFILE & THEMES */
'use strict';

// ---------------- Members ----------------
VIEW_RENDER.members = (el) => {
  loadAuthFlags();
  const all = D().members;
  const pending = all.filter(x => x.status === 'pending' && can.manageMember(x));
  const tab = S.membersTab || 'pending';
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
    ${can.rank() >= 3 ? '<div class="head-actions"><button class="btn btn-ghost sm" onclick="checkPhotos()">Check photos</button></div>' : ''}
  </div>
  <div class="reg-stats" style="margin-bottom:18px">${byRegion.map(({ r, n }) => `<div class="ft-stat" style="cursor:pointer" onclick="S.memberRegion='${S.memberRegion === r.code ? 'ALL' : r.code}';renderView()"><b>${flag(r.code)} ${n}</b><span>${esc(r.name)}</span></div>`).join('')}</div>
  <div class="toolbar">
    <div class="seg"><button class="${tab === 'pending' ? 'on' : ''}" onclick="S.membersTab='pending';renderView()">✋ Approvals<em class="${pending.length ? 'hot' : ''}">${pending.length}</em></button><button class="${tab === 'directory' ? 'on' : ''}" onclick="S.membersTab='directory';renderView()">Directory<em>${all.length}</em></button><button class="${tab === 'admins' ? 'on' : ''}" onclick="S.membersTab='admins';renderView()">Leadership</button></div>
    <div class="search" style="width:min(300px,100%)"><svg viewBox="0 0 24 24"><path d="M21 21l-4.35-4.35M17 11A6 6 0 115 11a6 6 0 0112 0z"/></svg><input type="search" placeholder="Search name, e-mail, city, house…" value="${esc(S.memberSearch || '')}" onchange="S.memberSearch=this.value;renderView()"></div>
  </div>
  ${tab === 'pending' ? approvalsPanel(all, rf, q) : list.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Member</th><th>House</th><th>Lives in</th><th>Role</th><th>Status</th><th>${tab === 'pending' ? 'Registered' : 'Joined'}</th><th></th></tr></thead><tbody>
    ${list.map(x => `<tr class="click" onclick="if(!event.target.closest('button'))${can.manageMember(x) ? `memberModal('${x.id}')` : `openProfile('${x.id}')`}">
      <td><div class="person-cell">${memberAvatar(x)}<div><b>${esc(x.full_name)}</b>${x.id === S.me.id ? ' <span class="chip">You</span>' : ''}${authChip(x.id)}<div class="t-muted" style="font-size:11px">${esc(x.email || '')}${x.phone ? ' · ' + esc(x.phone) : ''}</div>${x.relationship_note ? `<div class="t-muted" style="font-size:11px;font-style:italic">“${esc(x.relationship_note)}”</div>` : ''}</div></div></td>
      <td>${esc(house(x.child_house_id)?.name || '-')}<div class="t-muted" style="font-size:11px">${esc(grandOf(x.child_house_id)?.name || '')}</div></td>
      <td>${flag(x.region_code)} ${esc(x.city || '')}<div class="t-muted" style="font-size:11px">${esc(x.country || region(x.region_code).name)}</div></td>
      <td>${roleBadge(x.role)}${x.admin_region ? ` <span class="chip ghost">${flag(x.admin_region)} ${esc(x.admin_region)}</span>` : ''}</td>
      <td>${statusChip(x.status)}</td>
      <td class="t-muted" style="font-size:11.5px">${timeAgo(x.approved_at || x.created_at)}</td>
      <td style="white-space:nowrap">${x.status === 'pending' && can.manageMember(x) ? `${authFlag(x.id) && !authFlag(x.id).email_confirmed ? `<button class="btn btn-ghost xs" onclick="confirmEmailFor('${x.id}')">Confirm e-mail</button> ` : ''}<button class="btn btn-ok xs" onclick="approveMember('${x.id}')">Approve</button> <button class="btn btn-ghost xs" onclick="rejectMember('${x.id}')">Reject</button>` : can.manageMember(x) ? `<button class="btn btn-ghost xs" onclick="memberModal('${x.id}','details')">Manage</button>` : ''}</td>
    </tr>`).join('')}</tbody></table></div>` : `<div class="card pad"><div class="empty">${tab === 'pending' ? '✓ No one is waiting for approval.' : 'No members match.'}</div></div>`}`;
};
// ---- Approvals: everyone who is waiting, with what an approver needs to decide ----
function approvalsPanel(all, rf, q) {
  const match = (x) => (rf === 'ALL' || x.region_code === rf) && (!q || [x.full_name, x.email, x.city, x.country, x.phone, house(x.child_house_id)?.name].join(' ').toLowerCase().includes(q));
  const waiting = all.filter(x => x.status === 'pending' && match(x)).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  const mine = waiting.filter(x => can.manageMember(x)), others = waiting.filter(x => !can.manageMember(x));
  const rejected = all.filter(x => x.status === 'rejected' && can.manageMember(x) && match(x)).slice(0, 12);
  const ready = mine.filter(x => !authFlag(x.id) || authFlag(x.id).email_confirmed);
  const card = (x, act) => {
    const f = authFlag(x.id), h = house(x.child_house_id), days = Math.floor((Date.now() - new Date(x.created_at)) / 864e5);
    return `<div class="appr-card ${days >= 3 ? 'old' : ''}">
      <div class="appr-who" onclick="memberModal('${x.id}')">${memberAvatar(x)}<div><b>${esc(x.full_name)}</b><small>${esc(x.email || '')}${x.phone ? ' · ' + esc(x.phone) : ''}</small></div></div>
      <div class="appr-facts">
        <span><i>House</i>${h ? `${esc(h.name)} <em>${esc(grandOf(h.id)?.name || '')}</em>` : '<em class="warn">Not chosen, set it when approving</em>'}</span>
        <span><i>Lives in</i>${flag(x.region_code)} ${esc([x.city, x.country || region(x.region_code).name].filter(Boolean).join(', '))}</span>
        ${x.relationship_note ? `<span><i>Connection</i>${esc(x.relationship_note)}</span>` : ''}
        <span><i>Registered</i>${timeAgo(x.created_at)}${days >= 3 ? ` <em class="warn">waiting ${days} days</em>` : ''}</span>
        <span><i>E-mail</i>${!f ? '<em>checking…</em>' : f.email_confirmed ? '<b class="ok">✓ confirmed</b>' : '<em class="warn">not confirmed yet</em>'}</span>
      </div>
      ${act ? `<div class="appr-actions">
        ${f && !f.email_confirmed ? `<button class="btn btn-ghost xs" onclick="confirmEmailFor('${x.id}')">Confirm e-mail</button>` : ''}
        <button class="btn btn-ghost xs" onclick="memberModal('${x.id}','details')">Review details</button>
        <button class="btn btn-ghost xs" onclick="rejectMember('${x.id}')">Reject</button>
        <button class="btn btn-ok sm" onclick="approveMember('${x.id}')">✓ Approve</button>
      </div>` : `<div class="appr-actions"><span class="t-muted" style="font-size:11.5px">Outside your area, ${x.region_code ? 'the ' + esc(region(x.region_code).name) + ' administrator' : 'an administrator'} will approve</span></div>`}
    </div>`;
  };
  return `<div class="appr-head card pad">
      <div class="appr-count"><b>${mine.length}</b><span>${mine.length === 1 ? 'person is' : 'people are'} waiting for your approval${others.length ? ` · ${others.length} more in other areas` : ''}</span></div>
      <div class="head-actions">
        ${ready.length > 1 ? `<button class="btn btn-ok sm" onclick="approveAll()">✓ Approve all ${ready.length} with confirmed e-mail</button>` : ''}
        ${mine.length ? `<button class="btn btn-ghost sm" onclick="openWhatsApp(approvalsText())">Share list on WhatsApp</button>` : ''}
      </div>
    </div>
    ${mine.length ? `<div class="appr-list">${mine.map(x => card(x, true)).join('')}</div>` : `<div class="card pad"><div class="empty">✓ No one is waiting for your approval right now.</div></div>`}
    ${others.length ? `<div class="section-title" style="margin:24px 0 10px"><span>Waiting in other areas</span><em>${others.length}</em></div><div class="appr-list">${others.map(x => card(x, false)).join('')}</div>` : ''}
    ${rejected.length ? `<div class="section-title" style="margin:24px 0 10px"><span>Recently rejected</span><em>can be reconsidered</em></div>
      <div class="appr-list">${rejected.map(x => `<div class="appr-card muted"><div class="appr-who" onclick="memberModal('${x.id}')">${memberAvatar(x)}<div><b>${esc(x.full_name)}</b><small>${esc(x.email || '')} · ${timeAgo(x.created_at)}</small></div></div><div class="appr-actions"><button class="btn btn-ghost xs" onclick="approveMember('${x.id}')">Reconsider &amp; approve</button></div></div>`).join('')}</div>` : ''}`;
}
async function approveAll() {
  const ready = D().members.filter(x => x.status === 'pending' && can.manageMember(x) && (!authFlag(x.id) || authFlag(x.id).email_confirmed));
  if (!ready.length) return;
  if (!(await confirmBox(`Approve ${ready.length} people?`, ready.map(x => esc(x.full_name)).join(', ') + '. Each one will be able to sign in straight away.', `Approve ${ready.length}`))) return;
  let n = 0; for (const x of ready) { try { await S.api.adminUpdateMember(x.id, { status: 'approved' }); n++; } catch (e) { toast(`${x.full_name}: ${e.message}`, true); } }
  toast(`${n} ${n === 1 ? 'person' : 'people'} approved, welcome to the portal.`); Burst.at(innerWidth / 2, innerHeight / 2, 40); await refresh();
}
function approvalsText() {
  const w = D().members.filter(x => x.status === 'pending' && can.manageMember(x));
  return [`*✋ Waiting for approval (${w.length})*`, `_Thatha Descendants · ${fmtDate(today())}_`, '',
    ...w.map(x => `▫️ *${x.full_name}*, ${house(x.child_house_id)?.name || 'house not chosen'} · ${region(x.region_code).flag} ${x.city || region(x.region_code).name} · ${timeAgo(x.created_at)}`),
    '', 'If you know them, please help us confirm they are family 🤝🏾'].join('\n');
}
async function approveMember(id) { const ok = await act(() => S.api.adminUpdateMember(id, { status: 'approved' }), `${member(id)?.full_name} approved, welcome to the portal.`); if (ok) { Burst.at(innerWidth / 2, innerHeight / 2, 30); offerParentLink(id); } }
// ---- Photo check: find profile and tree pictures that cannot be shown ----
async function checkPhotos() {
  const items = [];
  D().members.forEach(m => { if (m.avatar_url) items.push({ kind: 'profile', id: m.id, name: m.full_name, ref: m.avatar_url, sub: houseLabel(m.child_house_id) }); });
  D().people.forEach(p => { if (p.photo_url) items.push({ kind: 'tree', id: p.id, name: p.full_name, ref: p.photo_url, sub: house(p.child_house_id)?.name || '' }); });
  const m = openModal(`<div class="modal-head"><h3>Check photos</h3><button class="x" data-x>✕</button></div>
    <p class="t-muted" style="margin:4px 0 12px">Checking ${items.length} profile and family-tree pictures…</p><div data-out><div class="upd-bar"><i style="width:0%"></i></div></div>`, { wide: true });
  m.querySelector('[data-x]').onclick = () => closeModal(m);
  const bad = [], odd = [];
  let done = 0;
  const bar = () => { const i = m.querySelector('.upd-bar i'); if (i) i.style.width = Math.round(done / Math.max(1, items.length) * 100) + '%'; };
  await Promise.all(items.map(async it => {
    let u = await resolveUrl(it.ref, true);
    const why = !u ? 'The file is missing from storage' : null;
    let ok = false, w = 0, h = 0;
    if (u) await new Promise(res => { const i = new Image(); i.onload = () => { ok = i.naturalWidth > 0; w = i.naturalWidth; h = i.naturalHeight; res(); }; i.onerror = () => res(); i.src = u; });
    const ext = (it.ref.split('.').pop() || '').toLowerCase();
    if (!ok) bad.push({ ...it, why: why || (['heic', 'heif', 'tif', 'tiff', 'raw', 'dng'].includes(ext) ? `A .${ext} picture, browsers cannot show this format` : 'The picture could not be opened (damaged or not an image)') });
    else if (Math.abs(w - h) / Math.max(w, h) > 0.15) odd.push({ ...it, why: `Not square (${w}×${h}), the face may be cut off in the circle` });
    done++; bar();
  }));
  const row = (x, fix) => `<div class="adopt-row"><div><b>${esc(x.name)}</b><small>${x.kind === 'profile' ? 'Profile picture' : 'Family-tree photo'} · ${esc(x.sub)}, ${esc(x.why)}</small></div>
    <span style="display:flex;gap:4px">${x.kind === 'profile' ? `<button class="btn btn-ghost xs" onclick="memberModal('${x.id}','access')">Open</button>` : `<button class="btn btn-ghost xs" onclick="personForm(person('${x.id}'))">Open</button>`}${fix ? `<button class="btn btn-ghost xs" onclick="clearBadPhoto('${x.kind}','${x.id}')">Remove picture</button>` : ''}</span></div>`;
  m.querySelector('[data-out]').innerHTML = `
    ${bad.length ? `<div class="mm-card"><div class="mm-card-h">Cannot be shown (${bad.length})</div><div class="adopt-list">${bad.map(x => row(x, true)).join('')}</div>
      <p class="t-muted" style="font-size:12px;margin-top:8px">Removing a broken picture shows the person's initials again. They (or you, for a tree photo) can then add a new JPG or PNG with the photo editor.</p></div>` : ''}
    ${odd.length ? `<div class="mm-card"><div class="mm-card-h">Shown, but may look wrong (${odd.length})</div><div class="adopt-list">${odd.map(x => row(x, false)).join('')}</div>
      <p class="t-muted" style="font-size:12px;margin-top:8px">These were added before the photo editor existed. Re-adding them with the editor lets the face be positioned inside the circle.</p></div>` : ''}
    ${!bad.length && !odd.length ? `<div class="banner info">All ${items.length} pictures open correctly. If one still looks wrong on a particular computer, ask that person to refresh the page (Ctrl+F5) or reopen the app.</div>` : ''}`;
}
async function clearBadPhoto(kind, id) {
  if (!(await confirmBox('Remove this picture?', 'The broken picture is removed and the initials are shown instead. A new picture can be added at any time.', 'Remove', true))) return;
  const ok = kind === 'profile' ? await act(() => S.api.adminEditMember(id, { clear_avatar: true }), 'Picture removed.')
    : await act(() => S.api.savePerson({ ...person(id), photo_url: null }), 'Picture removed.');
  if (ok) { document.querySelectorAll('.modal').forEach(x => x.remove()); checkPhotos(); }
}

// ---- E-mail confirmation status (who is stuck before they can sign in) ----
const authFlag = (id) => S.authFlags?.[id];
function authChip(id) {
  const f = authFlag(id); if (!f) return '';
  if (f.pending_email) return ` <span class="chip warn" title="Waiting for them to confirm ${esc(f.pending_email)}">E-mail change pending</span>`;
  return f.email_confirmed ? '' : ' <span class="chip warn" title="They have not clicked the link in the confirmation e-mail yet">E-mail not confirmed</span>';
}
async function loadAuthFlags(force) {
  if (!S.api.authFlags || can.rank() < 2 || S._authFlagsBusy) return;
  if (!force && S.authFlagsAt && Date.now() - S.authFlagsAt < 60000) return;
  S._authFlagsBusy = true;
  try {
    const rows = await S.api.authFlags();
    S.authFlags = Object.fromEntries(rows.map(r => [r.id, r])); S.authFlagsAt = Date.now();
    if (S.view === 'members') renderView();
  } catch (e) { /* not fatal: the list works without the badges */ }
  finally { S._authFlagsBusy = false; }
}
async function confirmEmailFor(id, after) {
  const x = member(id); if (!x) return;
  const f = authFlag(id);
  const pending = f?.pending_email;
  const ok = await confirmBox(pending ? `Complete ${esc(x.full_name)}'s e-mail change?` : `Confirm ${esc(x.full_name)}'s e-mail?`,
    pending ? `Their sign-in e-mail will change to <b>${esc(pending)}</b> straight away, without them clicking the link. Only do this if you are sure the address is theirs.`
            : `Use this when they cannot find or open the confirmation e-mail. Only confirm <b>${esc(x.email || '')}</b> if you are sure it belongs to them, for example you spoke to them.`,
    pending ? 'Change e-mail' : 'Confirm e-mail');
  if (!ok) return;
  const r = await act(() => S.api.adminConfirmEmail(id), pending ? 'E-mail changed.' : 'E-mail confirmed, they can sign in now.');
  if (r) { S.authFlags = { ...(S.authFlags || {}), [id]: { id, email_confirmed: !!r.email_confirmed_at, pending_email: r.pending_email, last_sign_in_at: r.last_sign_in_at } }; if (S.view === 'members') renderView(); after?.(r); }
}
async function rejectMember(id) {
  const r = await confirmBox(`Reject ${member(id)?.full_name}?`, 'They will see your note when they sign in.', 'Reject', true, 'Note to the applicant');
  if (r !== null) act(() => S.api.adminUpdateMember(id, { status: 'rejected', note: r || 'Not approved' }), 'Registration rejected.');
}
// ---------------- Manage a member (overview · details · family tree · access) ----------------
const MM_TABS = [['overview', 'Overview'], ['details', 'Profile details'], ['tree', 'Family tree'], ['access', 'Access & role']];
function memberModal(id, tab = 'overview') {
  const get = () => member(id) || (id === S.me?.id ? S.me : null);
  if (!get()) return;
  const m = openModal('<div data-mm></div>', { wide: true });
  m.classList.add('mm-modal');
  const draw = (t) => {
    const x = get(); if (!x) return closeModal(m);
    const self = x.id === S.me.id, manage = can.manageMember(x), edit = self || manage;
    const tabs = MM_TABS.filter(([k]) => k === 'overview' || edit);
    if (!tabs.some(([k]) => k === t)) t = 'overview';
    m.querySelector('[data-mm]').innerHTML = `
      <div class="mm-head">${memberAvatar(x, 'lg')}<div><h3>${esc(x.full_name)}${self ? ' <span class="chip">You</span>' : ''}</h3>
        <div class="mm-badges">${roleBadge(x.role)} ${statusChip(x.status)}${x.person_id && person(x.person_id)?.is_deceased ? ' <span class="chip ghost">✝ Deceased</span>' : ''}</div>
        ${x.status === 'approved' ? `<div class="mm-links"><a onclick="closeModal();openProfile('${x.id}')">View profile</a> · <a onclick="viewProfilePicture('${x.id}')">View picture</a>${!self ? ` · <a onclick="closeModal();openInbox('${x.id}')">Message</a>` : ''}</div>` : ''}</div>
        <button class="x" data-x aria-label="Close">✕</button></div>
      ${tabs.length > 1 ? `<div class="seg mm-tabs">${tabs.map(([k, l]) => `<button data-tab="${k}" class="${k === t ? 'on' : ''}">${l}</button>`).join('')}</div>` : ''}
      <div class="mm-body">${MM_RENDER[t](x, { self, manage })}</div>`;
    m.querySelector('[data-x]').onclick = () => closeModal(m);
    m.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => draw(b.dataset.tab));
    MM_WIRE[t]?.(m, x, { self, manage, redraw: () => draw(t) });
    if ((self || manage) && (t === 'overview' || t === 'access') && S.api.memberAuthInfo) mmAuthInfo(m, x, { self, manage, redraw: () => draw(t) });
  };
  draw(tab);
  return m;
}
async function mmAuthInfo(m, x, { self, manage, redraw }) {
  let i; try { i = await S.api.memberAuthInfo(x.id); } catch (e) { const c = m.querySelector('[data-auth-card]'); if (c) c.lastElementChild.textContent = 'Could not read the sign-in status.'; return; }
  if (!i || !m.isConnected) return;
  const line = m.querySelector('[data-auth-line]');
  if (line) line.innerHTML = i.pending_email ? ` <span class="chip warn">changing to ${esc(i.pending_email)}</span>` : i.email_confirmed_at ? ' <span class="chip ok">✓ confirmed</span>' : ' <span class="chip warn">not confirmed</span>';
  const c = m.querySelector('[data-auth-card]'); if (!c) return;
  c.innerHTML = `<div class="mm-card-h">Sign-in &amp; e-mail</div>
    <dl class="kv">
      <dt>E-mail</dt><dd>${esc(i.email || '-')} ${i.email_confirmed_at ? `<span class="chip ok">✓ confirmed ${fmtDateTime(i.email_confirmed_at)}</span>` : '<span class="chip warn">Not confirmed</span>'}</dd>
      ${i.pending_email ? `<dt>Change requested</dt><dd>${esc(i.pending_email)} <span class="chip warn">waiting for them to confirm</span></dd>` : ''}
      <dt>Last signed in</dt><dd>${i.last_sign_in_at ? fmtDateTime(i.last_sign_in_at) + ' · ' + timeAgo(i.last_sign_in_at) : '<span class="t-muted">Never</span>'}</dd>
    </dl>
    ${!i.email_confirmed_at || i.pending_email ? `<div class="banner info" style="margin-top:10px">${i.pending_email ? 'They asked to change their sign-in e-mail but have not clicked the link sent to the new address.' : 'They have not clicked the link in their confirmation e-mail, so they cannot sign in yet.'} If they are struggling, you can confirm it for them.</div>
    <div class="modal-actions"><button class="btn btn-gold" data-confirm-email>${i.pending_email ? 'Complete the e-mail change' : 'Confirm e-mail for them'}</button></div>` : ''}`;
  S.authFlags = { ...(S.authFlags || {}), [x.id]: { id: x.id, email_confirmed: !!i.email_confirmed_at, pending_email: i.pending_email, last_sign_in_at: i.last_sign_in_at } };
  c.querySelector('[data-confirm-email]')?.addEventListener('click', () => confirmEmailFor(x.id, () => redraw()));
}
const mmSave = async (x, patch, msg) => {
  const ok = await act(() => S.api.adminEditMember(x.id, patch), msg);
  if (ok && x.id === S.me.id && ok.id) Object.assign(S.me, ok);
  return ok;
};
const lifeLine = (p) => p.is_deceased ? `✝ Deceased${p.death_date ? ' · ' + fmtDate(p.death_date) : ''}${p.resting_place ? ' · rests at ' + esc(p.resting_place) : ''}` : 'Alive';
const personLabel = (p) => `${p.full_name}${p.parent_id ? ', child of ' + (person(p.parent_id)?.full_name || '?') : p.is_house_founder ? ', house founder' : ''}${p.is_deceased ? ' ✝' : ''}`;

const MM_RENDER = {
  overview(x) {
    const pays = D().contributions.filter(c => c.submitted_by === x.id);
    const tp = person(x.person_id);
    return `<dl class="kv">
      ${x.email ? `<dt>E-mail</dt><dd>${esc(x.email)}<span data-auth-line></span></dd>` : ''}${x.phone ? `<dt>Phone</dt><dd>${esc(x.phone)}</dd>` : ''}
      <dt>Lives in</dt><dd>${flag(x.region_code)} ${esc([x.city, x.country || region(x.region_code).name].filter(Boolean).join(', '))}</dd>
      <dt>House</dt><dd>${esc(houseLabel(x.child_house_id))}</dd>
      ${x.relationship_note ? `<dt>Connection</dt><dd>${esc(x.relationship_note)}</dd>` : ''}
      <dt>In the tree as</dt><dd>${tp ? `${esc(personLabel(tp))}<br><small class="t-muted">${lifeLine(tp)}</small>` : '<span class="t-muted">Not linked yet</span>'}</dd>
      <dt>Registered</dt><dd>${fmtDateTime(x.created_at)}</dd>
      ${x.approved_by ? `<dt>Approved by</dt><dd>${esc(memberName(x.approved_by))} · ${fmtDateTime(x.approved_at)}</dd>` : ''}
      ${x.status_note ? `<dt>Note</dt><dd>${esc(x.status_note)}</dd>` : ''}
      <dt>Payments submitted</dt><dd>${pays.length}${pays.length ? ` · ${pays.filter(c => c.status === 'confirmed').length} confirmed` : ''}</dd>
    </dl>
    <div class="link-row">
      ${x.child_house_id ? `<button class="btn btn-ghost sm" data-go-tree>Family tree of ${esc(house(x.child_house_id)?.name || 'their house')}</button><button class="btn btn-ghost sm" data-go-ledger>House in the ledger</button>` : ''}
      ${tp ? `<button class="btn btn-ghost sm" data-go-person>Open tree card</button>` : ''}
      ${pays.length ? `<button class="btn btn-ghost sm" data-go-pays>Payments</button>` : ''}
      ${x.phone ? `<a class="btn btn-ghost sm" target="_blank" rel="noopener" href="https://wa.me/${esc(String(x.phone).replace(/[^0-9]/g, ''))}">WhatsApp</a>` : ''}
      ${x.email ? `<a class="btn btn-ghost sm" href="mailto:${esc(x.email)}">E-mail</a>` : ''}
    </div>`;
  },
  details(x, { self, manage }) {
    const moveCountry = self || can.rank() >= 4;
    return `<form class="form-grid" data-f ${self ? 'data-self' : ''}>
      <label class="field full"><span>Full name</span><input name="full_name" required value="${esc(x.full_name)}"></label>
      <label class="field"><span>Phone / WhatsApp</span><input name="phone" value="${esc(x.phone || '')}" placeholder="+27…"></label>
      <label class="field"><span>E-mail</span><input value="${esc(x.email || '')}" disabled><small>${self ? 'Change it under Settings → Account.' : 'Only the member can change their sign-in e-mail.'}</small></label>
      <label class="field"><span>Country</span><select name="region_code" ${moveCountry ? '' : 'disabled'}>${regionOptions(x.region_code)}</select></label>
      <label class="field"><span>City / town</span><input name="city" value="${esc(x.city || '')}"></label>
      <label class="field"><span>Country name (if "Other")</span><input name="country" value="${esc(x.country || '')}"></label>
      <label class="field full"><span>Connection to the family</span><input name="relationship_note" value="${esc(x.relationship_note || '')}" placeholder="e.g. Son of Norah"></label>
    </form>
    <div class="modal-actions"><button class="btn btn-gold" data-save>Save details</button></div>`;
  },
  tree(x, { self, manage }) {
    const tp = person(x.person_id);
    if (!x.child_house_id) return `<div class="banner info">${self ? 'You are' : 'This member is'} not in a Children House yet. ${manage && can.rank() >= 3 ? 'Choose one under <b>Access &amp; role</b> first.' : 'Ask an administrator to place them.'}</div>`;
    const wide = !self && can.rank() >= 3;
    const pool = D().people.filter(p => wide || p.child_house_id === x.child_house_id)
      .filter(p => p.id === x.person_id || !D().members.some(mm => mm.person_id === p.id && mm.id !== x.id));
    const byHouse = {}; pool.forEach(p => (byHouse[p.child_house_id] ||= []).push(p));
    const order = [x.child_house_id, ...Object.keys(byHouse).filter(h => h !== x.child_house_id)];
    const opts = order.filter(h => byHouse[h]).map(h => `<optgroup label="${esc(house(h)?.name || h)}">${byHouse[h].sort((a, b) => a.full_name.localeCompare(b.full_name)).map(p => `<option value="${p.id}" ${p.id === x.person_id ? 'selected' : ''}>${esc(personLabel(p))}</option>`).join('')}</optgroup>`).join('');
    const housePeople = D().people.filter(p => p.child_house_id === x.child_house_id);
    const founder = housePeople.find(p => p.is_house_founder);
    const first = s => String(s || '').trim().split(/\s+/)[0].toLowerCase();
    const suspicious = tp && first(tp.full_name) !== first(x.full_name);
    const defParent = suspicious ? tp : (tp && person(tp.parent_id)) || founder;
    const who = self ? 'you' : esc(x.full_name.split(' ')[0]);
    return `
      <div class="mm-card">
        <div class="mm-card-h">Currently linked to</div>
        ${tp ? `<div class="mm-linked">${personThumb(tp)}<div><b>${esc(tp.full_name)}</b><small>${esc(house(tp.child_house_id)?.name || '')}${tp.parent_id ? ' · child of ' + esc(person(tp.parent_id)?.full_name || '') : tp.is_house_founder ? ' · house founder' : ''}</small><small>${lifeLine(tp)}</small></div>
          <button class="btn btn-ghost xs" data-open-card>Open card</button><button class="btn btn-ghost xs" data-unlink>Unlink</button></div>`
        : `<div class="t-muted">Not linked to anyone in the tree yet.</div>`}
        ${suspicious ? `<div class="banner warn" style="margin-top:12px">This card is <b>${esc(tp.full_name)}</b>${tp.is_house_founder ? ', the founder of the house' : ''}, which does not look like ${who}. If ${who === 'you' ? 'you are' : who + ' is'} ${esc(tp.full_name)}'s child, use <b>Add as a new person</b> below with ${esc(tp.full_name)} as the parent.</div>` : ''}
      </div>

      <div class="mm-card"><details ${!tp || suspicious ? 'open' : ''}><summary><div class="mm-card-h">Add ${who} as a new person in the tree</div></summary>
        <p class="t-muted mm-help">Creates a tree card named <b>${esc(x.full_name)}</b> in ${esc(house(x.child_house_id)?.name || 'the house')} and links it${tp ? `, replacing the link to ${esc(tp.full_name)}` : ''}.</p>
        <div class="form-grid" data-new>
          <label class="field"><span>Child of</span><select name="parent_id"><option value="">- no parent recorded -</option>${housePeople.sort((a, b) => a.full_name.localeCompare(b.full_name)).map(p => `<option value="${p.id}" ${defParent?.id === p.id ? 'selected' : ''}>${esc(personLabel(p))}</option>`).join('')}</select></label>
          <label class="field"><span>Gender</span><select name="gender"><option value="">-</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option></select></label>
          <label class="field"><span>Date of birth</span><input type="date" name="birth_date"></label>
        </div>
        <div class="modal-actions"><button class="btn btn-gold" data-create>${defParent ? `Add ${who === 'you' ? 'me' : who} as a child of ${esc(defParent.full_name)}` : 'Add to the tree and link'}</button></div>
      </details></div>

      <div class="mm-card"><details ${!tp ? 'open' : ''}><summary><div class="mm-card-h">${tp ? 'Link to a different person in the tree' : '…or link to someone already in the tree'}</div></summary>
        <div class="form-grid"><label class="field full"><span>Person</span><select name="link_person" data-link-sel><option value="">- choose -</option>${opts}</select>${wide ? '<small>Choosing someone from another house also moves the member to that house.</small>' : ''}</label></div>
        <div class="modal-actions"><button class="btn btn-ghost" data-link>Link to this person</button></div>
      </details></div>

      ${tp ? `<div class="mm-card">
        <div class="mm-card-h">Life details of ${esc(tp.full_name)}</div>
        <div class="form-grid" data-life>
          <label class="field"><span>Status</span><select name="is_deceased"><option value="false" ${tp.is_deceased ? '' : 'selected'}>Alive</option><option value="true" ${tp.is_deceased ? 'selected' : ''}>Deceased</option></select></label>
          <label class="field"><span>Gender</span><select name="gender">${['', 'male', 'female', 'other'].map(g => `<option value="${g}" ${(tp.gender || '') === g ? 'selected' : ''}>${g ? g[0].toUpperCase() + g.slice(1) : '-'}</option>`).join('')}</select></label>
          <label class="field"><span>Date of birth</span><input type="date" name="birth_date" value="${esc(tp.birth_date || '')}"></label>
          <label class="field" data-dead><span>Date of death</span><input type="date" name="death_date" value="${esc(tp.death_date || '')}"></label>
          <label class="field full" data-dead><span>Resting place</span><input name="resting_place" value="${esc(tp.resting_place || '')}"></label>
        </div>
        ${!self && tp.is_deceased && x.status === 'approved' ? '<div class="banner info" style="margin-top:10px">This member is recorded as deceased. You may want to suspend their sign-in under <b>Access &amp; role</b>.</div>' : ''}
        <div class="modal-actions"><button class="btn btn-gold" data-life-save>Save life details</button></div>
      </div>` : ''}`;
  },
  access(x, { self, manage }) {
    const roles = can.assignable();
    const signin = !self && manage ? `<div class="mm-card" data-auth-card><div class="mm-card-h">Sign-in &amp; e-mail</div><div class="t-muted">Checking…</div></div>` : '';
    const tools = signin + `<div class="mm-card"><div class="mm-card-h">Sign-in help</div>
      <div class="link-row" style="margin-top:0;border:0;padding-top:0">
        ${x.email ? `<button class="btn btn-ghost sm" data-reset>Send password-reset e-mail</button>` : ''}
        ${x.avatar_url ? `<button class="btn btn-ghost sm" data-noavatar>Remove profile picture</button>` : ''}
        ${self ? `<button class="btn btn-ghost sm" data-settings>Open my Settings</button>` : ''}
      </div></div>`;
    if (self) return `<div class="banner info">You cannot change your own role or status, another administrator must do that.</div>${tools}`;
    if (!manage) return `<div class="banner info">You can view this member but not change their access.</div>`;
    return `<div class="form-grid" data-acc>
      <label class="field"><span>Status</span><select name="status">${['approved', 'pending', 'suspended', 'rejected'].map(s => `<option ${x.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      <label class="field"><span>Role</span><select name="role" ${roles.length < 2 ? 'disabled' : ''}>${Object.keys(ROLES).filter(r => roles.includes(r) || r === x.role).map(r => `<option value="${r}" ${x.role === r ? 'selected' : ''}>${ROLES[r].label}</option>`).join('')}</select></label>
      <label class="field"><span>Administers country</span><select name="admin_region">${regionOptions(x.admin_region || x.region_code)}</select><small>Used when the role is Country Administrator.</small></label>
      <label class="field"><span>Children House</span><select name="child_house_id" ${can.countryAdmin() ? '' : 'disabled'}>${houseOptions(x.child_house_id, { emptyLabel: '- none -' })}</select></label>
      <label class="field full"><span>Note</span><input name="note" value="" placeholder="Optional note (e.g. reason for change)"></label>
    </div>
    <div class="modal-actions"><button class="btn btn-gold" data-acc-save>Save access</button></div>${tools}`;
  }
};
function personThumb(p) { return avatarHTML({ full_name: p.full_name, avatar_url: p.photo_url || linkedMember(p)?.avatar_url }, 'sm'); }

const MM_WIRE = {
  overview(m, x) {
    const go2 = (sel, fn) => m.querySelector(sel)?.addEventListener('click', () => { closeModal(m); fn(); });
    go2('[data-go-tree]', () => openHouseTree(x.child_house_id));
    go2('[data-go-ledger]', () => jumpToHouse(x.child_house_id));
    go2('[data-go-person]', () => personForm(person(x.person_id)));
    go2('[data-go-pays]', () => { S.ledgerFilter = 'all'; S.ledgerSearch = x.full_name; go('ledger'); });
  },
  details(m, x, { redraw }) {
    m.querySelector('[data-save]').onclick = async () => {
      const f = formData(m.querySelector('[data-f]'));
      if (!f.full_name?.trim()) return toast('A name is required.', true);
      const patch = {};
      ['full_name', 'phone', 'city', 'country', 'relationship_note', 'region_code'].forEach(k => { if (k in f && (f[k] || '') !== (x[k] || '')) patch[k] = f[k]; });
      if (!Object.keys(patch).length) return toast('Nothing changed.');
      if (await mmSave(x, patch, 'Details saved.')) redraw();
    };
  },
  tree(m, x, { redraw }) {
    m.querySelector('[data-open-card]')?.addEventListener('click', () => { closeModal(m); personForm(person(x.person_id)); });
    m.querySelector('[data-unlink]')?.addEventListener('click', async () => {
      if (!(await confirmBox('Unlink from the tree?', `${esc(x.full_name)} will no longer be linked to <b>${esc(person(x.person_id)?.full_name || '')}</b>. The tree card itself stays.`, 'Unlink'))) return;
      if (await mmSave(x, { person_id: null }, 'Unlinked.')) redraw();
    });
    m.querySelector('[data-create]')?.addEventListener('click', async () => {
      const f = formData(m.querySelector('[data-new]'));
      if (await mmSave(x, { create_person: { parent_id: f.parent_id || '', gender: f.gender || '', birth_date: f.birth_date || '' } }, 'Added to the family tree and linked.')) redraw();
    });
    m.querySelector('[data-link]')?.addEventListener('click', async () => {
      const pid = m.querySelector('[data-link-sel]').value;
      if (!pid) return toast('Choose a person first.', true);
      if (pid === x.person_id) return toast('Already linked to this person.');
      if (await mmSave(x, { person_id: pid }, `Linked to ${person(pid)?.full_name}.`)) redraw();
    });
    const life = m.querySelector('[data-life]');
    if (life) {
      const sync = () => { const dead = life.querySelector('[name=is_deceased]').value === 'true'; life.querySelectorAll('[data-dead]').forEach(e => e.style.display = dead ? '' : 'none'); };
      life.querySelector('[name=is_deceased]').onchange = sync; sync();
      m.querySelector('[data-life-save]').onclick = async () => {
        const f = formData(life); const dead = f.is_deceased === 'true';
        if (dead && f.death_date && f.birth_date && f.death_date < f.birth_date) return toast('Date of death cannot be before date of birth.', true);
        if (await mmSave(x, { life: { is_deceased: dead, death_date: dead ? f.death_date || '' : '', resting_place: dead ? f.resting_place || '' : '', birth_date: f.birth_date || '', gender: f.gender || '' } }, 'Life details saved.')) redraw();
      };
    }
  },
  access(m, x, { self, redraw }) {
    m.querySelector('[data-reset]')?.addEventListener('click', async () => {
      if (!(await confirmBox('Send a password-reset e-mail?', `A link to set a new password will be sent to <b>${esc(x.email)}</b>.`, 'Send'))) return;
      act(() => S.api.resetPassword(x.email), 'Password-reset e-mail sent.');
    });
    m.querySelector('[data-noavatar]')?.addEventListener('click', async () => {
      if (!(await confirmBox('Remove the profile picture?', 'Their initials will show instead until a new picture is added.', 'Remove', true))) return;
      if (await mmSave(x, { clear_avatar: true }, 'Profile picture removed.')) redraw();
    });
    m.querySelector('[data-settings]')?.addEventListener('click', () => { closeModal(m); openSettings('profile'); });
    m.querySelector('[data-acc-save]')?.addEventListener('click', async () => {
      const f = formData(m.querySelector('[data-acc]'));
      const o = {};
      if (f.status !== x.status) o.status = f.status;
      if (f.role && f.role !== x.role) o.role = f.role;
      if ((f.role || x.role) === 'country_admin' && f.admin_region !== x.admin_region) o.admin_region = f.admin_region;
      if (f.child_house_id && f.child_house_id !== x.child_house_id) o.child_house_id = f.child_house_id;
      if (f.note) o.note = f.note;
      if (!Object.keys(o).length) return toast('Nothing changed.');
      if ((o.role === 'super_user' || o.role === 'clan_admin') && !(await confirmBox('Appoint a senior administrator?', `${esc(x.full_name)} will become <b>${ROLES[o.role].label}</b> with wide powers over the clan records.`, 'Appoint'))) return;
      if (await act(() => S.api.adminUpdateMember(x.id, o), 'Member updated.')) redraw();
    });
  }
};

// ---------------- Super console ----------------
VIEW_RENDER.console = (el) => {
  // Country administrators see the same houses, to add family members and correct spelling in the tree; nothing else
  const tabs = [['houses', 'Houses & Lineages']];
  if (can.clan()) tabs.push(['audit', 'Audit Trail'], ['data', 'Data & Backups']);
  if (can.super()) tabs.push(['settings', 'Settings & Connection']);
  const tab = tabs.some(t => t[0] === S.consoleTab) ? S.consoleTab : 'houses';
  el.innerHTML = `
  <div class="view-head">
    <div><div class="eyebrow">${can.super() ? '⚡ Super User · Vuselelo Dube engineering access' : can.clan() ? 'Clan Administrator' : 'Country Administrator'}</div><h1 class="h-display">${can.super() || !can.clan() ? 'Super Console' : 'Clan Administration'}</h1>
      <p class="sub">${can.super() ? 'Full control: lineage structure, roles at every level, unsealing (with a logged reason), connection settings and data. Every change is written to the permanent audit trail.' : can.clan() ? 'Manage the lineage structure and review the audit trail.' : 'Add houses and family members, and correct spelling. Correcting a house name also corrects its founder, and the other way round.'}</p></div>
  </div>
  <div class="toolbar"><div class="seg">${tabs.map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" onclick="S.consoleTab='${k}';renderView()">${l}</button>`).join('')}</div></div>
  <div id="console-body"></div>`;
  ({ houses: consoleHouses, audit: consoleAudit, data: consoleData, settings: consoleSettings })[tab]($('#console-body', el));
};
function consoleHouses(el) {
  const clan = can.clan();
  el.innerHTML = `<div class="head-actions" style="margin-bottom:14px">${clan ? '<button class="btn btn-gold sm" onclick="grandForm()">+ Grand House</button>' : ''}<button class="btn btn-ghost sm" onclick="childForm()">+ Children House</button><button class="btn btn-ghost sm" onclick="addPerson()">+ Add person</button><button class="btn btn-ghost sm" onclick="houseParentsModal()">House parents</button></div>
  <div class="events-grid">${D().grand.map(g => `<div class="ev" style="--acc:${g.accent}">
    <div style="display:flex;align-items:center;gap:10px"><span class="dot" style="background:${g.accent};color:${g.accent};width:14px;height:14px"></span><h3 style="margin:0;flex:1">${esc(g.name)}</h3>${clan ? `<button class="btn btn-ghost xs" onclick="grandForm('${g.id}')">Edit</button>` : ''}</div>
    <div class="pay-list" style="margin-top:12px">${D().houses.filter(h => h.grand_house_id === g.id && (clan || !h.archived)).sort((a, b) => a.sort - b.sort).map(h => `<div class="pay house-row" onclick="childForm('${h.id}')"><div><div class="who">${esc(h.name)}${h.archived ? ' <span class="chip bad">archived</span>' : ''}</div><div class="meta">${D().people.filter(p => p.child_house_id === h.id).length} people · ${D().members.filter(x => x.child_house_id === h.id).length} members${parentTag(h.id)}${clan ? ` · id ${esc(h.id)}` : ''}</div></div>${houseActs(h.id)}</div>`).join('')}</div>
    <button class="btn btn-ghost sm house-add" onclick="childForm(null,'${g.id}')">+ Add house to ${esc(g.name)}</button>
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
function childForm(id, presetGrand) {
  if (!can.editHouses()) return;
  // Country administrators name and order houses; moving or archiving one stays with Clan Administrators
  const clan = can.clan(), h = D().houses.find(x => x.id === id) || { grand_house_id: presetGrand || D().grand[0]?.id, archived: false };
  const m = openModal(`<h3>${id ? 'Edit Children House' : 'New Children House'}</h3><div class="form-grid" style="margin-top:14px">
    <label class="field"><span>Name</span><input name="name" value="${esc(h.name || '')}" placeholder="e.g. Sipho House"></label>
    <label class="field"><span>Grand House</span><select name="grand_house_id" ${id && !clan ? 'disabled' : ''}>${D().grand.map(g => `<option value="${g.id}" ${g.id === h.grand_house_id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select></label>
    <label class="field"><span>Order</span><input name="sort" type="number" value="${esc(h.sort || '')}"></label>
    ${id ? '' : `<label class="field"><span>The parent it is named after</span><select name="life"><option value="">Not sure yet</option><option value="living">Still living, create their profile</option><option value="passed">Passed away</option></select></label>`}
    ${id && clan ? `<label class="toggle" style="align-self:end;color:var(--text)"><input type="checkbox" name="archived" ${h.archived ? 'checked' : ''}><span></span> Archived (hidden, history kept)</label>` : ''}</div>
    <div class="modal-actions"><button class="btn btn-ghost" data-x>Cancel</button><button class="btn btn-gold" data-ok>Save</button></div>`);
  m.querySelector('[data-x]').onclick = () => closeModal(m);
  m.querySelector('[data-ok]').onclick = async () => {
    const f = formData(m); if (!f.name) return toast('Enter a name.', true);
    if (id && !clan) { f.grand_house_id = h.grand_house_id; f.archived = h.archived; }
    const name = /house$/i.test(f.name) ? f.name : f.name + ' House';
    const row = { id: id || `${f.grand_house_id}-${name.toLowerCase().replace(/\s*house$/, '').replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36).slice(-4)}`, grand_house_id: f.grand_house_id, name, sort: Number(f.sort) || (D().houses.filter(x => x.grand_house_id === f.grand_house_id).length + 1), archived: !!f.archived };
    if (await act(() => S.api.saveChildHouse(row, f.life === 'living' ? { life_confirmed: true } : f.life === 'passed' ? { is_deceased: true } : {}), 'Children House saved.')) closeModal(m);
  };
}
function consoleAudit(el) {
  const q = (S.auditSearch || '').toLowerCase();
  const rows = D().audit.filter(a => !q || JSON.stringify(a).toLowerCase().includes(q)).slice(0, 300);
  const icon = (a) => /sealed/.test(a.action) ? '🔒' : /unsealed/.test(a.action) ? '🔓' : /delete/.test(a.action) ? '🗑️' : /insert/.test(a.action) ? '➕' : '✏️';
  const summary = (d) => { if (!d) return ''; const s = JSON.stringify(d.new || d.old || d); return esc(s.length > 160 ? s.slice(0, 160) + '…' : s); };
  el.innerHTML = `<div class="card pad"><div class="section-title"><span>Permanent audit trail</span><div class="search" style="width:min(300px,100%)"><svg viewBox="0 0 24 24"><path d="M21 21l-4.35-4.35M17 11A6 6 0 115 11a6 6 0 0112 0z"/></svg><input type="search" placeholder="Filter…" value="${esc(S.auditSearch || '')}" onchange="S.auditSearch=this.value;renderView()"></div></div>
    <p class="t-muted" style="font-size:12px;margin-top:6px">Written by the database on every change. Nobody, not even the Super User, can edit or delete these entries.</p>
    <div class="tbl-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Details</th></tr></thead><tbody>
    ${rows.map(a => `<tr><td class="mono" style="font-size:11px;white-space:nowrap">${fmtDateTime(a.at)}</td><td><span class="who-cell">${a.actor ? memberAvatar(a.actor, 'xs') : ''} ${esc(a.actor_name || 'system')}</span></td><td>${icon(a)} ${auditLink(a) ? `<button class="linkish" onclick="${auditLink(a)}"><b>${esc(a.action)}</b></button>` : `<b>${esc(a.action)}</b>`}</td><td class="mono" style="font-size:10.5px;color:var(--muted);max-width:520px;word-break:break-all">${summary(a.details)}</td></tr>`).join('') || '<tr><td colspan="4"><div class="empty">No entries.</div></td></tr>'}
    </tbody></table></div></div>`;
}
function consoleData(el) {
  el.innerHTML = `<div class="grid-auto">
    <div class="card pad c6"><div class="section-title"><span>Full backup</span></div><p class="sub">Download everything you can see, events, payments, family tree, members and audit, as one JSON file. Keep copies safe.</p>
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
        <label class="field"><span>Sender e-mail (the family Gmail)</span><input id="ntc-from" type="email" value="${esc(st.notify_from_email || st.super_user_email || SUPER_USER_EMAIL)}"></label>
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
    if (st.demo) { chip.textContent = 'demo mode, not sent'; box.innerHTML = '<div class="empty">Notices are sent only from the live portal.</div>'; return; }
    chip.innerHTML = `Sending from ${esc(st.sender || '')} · ${st.sent_24h || 0} sent in 24 h${st.pending ? ` · ${st.pending} waiting` : ''}`;
    const rows = st.recent || [];
    const badge = (s) => `<span class="chip ${({ sent: 'ok', queued: 'wait', skipped: 'wait', 'partly sent': 'wait', failed: 'bad', error: 'bad' })[s] || ''}">${esc(s)}</span>`;
    box.innerHTML = (st.last_error && rows.some(r => r.status === 'failed') ? `<div class="empty" style="text-align:left"><b>Last sending error:</b> ${esc(st.last_error)}<br>If it mentions the username or password, create a new Google App Password and update <code>GMAIL_APP_PASSWORD</code> in Supabase → Edge Functions → Secrets.</div>` : '')
      + (rows.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>When</th><th>Notice</th><th>Subject</th><th>To</th><th>Status</th></tr></thead><tbody>${rows.map(r => `<tr><td class="mono">${esc(new Date(r.at).toLocaleString())}</td><td>${esc(NOTICE_KIND[r.kind] || r.kind)}</td><td>${esc(r.subject || '')}${r.detail ? `<div class="t-muted" style="font-size:11px">${esc(r.detail)}</div>` : ''}</td><td>${r.recipients}</td><td>${badge(r.status)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No notices sent yet.</div>');
  } catch (e) { chip.textContent = 'not set up'; box.innerHTML = `<div class="empty">${esc(e.message || String(e))}</div>`; }
}
async function saveNoticeSettings() {
  const ok = await act(() => S.api.updateSettings({ notify_from_name: $('#ntc-name').value.trim() || 'Thatha Descendants', notify_from_email: $('#ntc-from').value.trim().toLowerCase(),
    portal_url: $('#ntc-url').value.trim() || 'https://thathaclan.github.io/', notify_enabled: $('#ntc-on').checked }), 'E-mail notice settings saved.');
  if (ok) loadNoticeStatus();
}
async function sendTestNotice() {
  try { const r = await S.api.sendTestNotice(); toast(/^queued/.test(r || '') ? `Test queued for ${S.me.email}, it should arrive within a minute.` : `Not sent: ${r}`, !/^queued/.test(r || '')); }
  catch (e) { toast(e.message || String(e), true); }
  setTimeout(loadNoticeStatus, 4000);
}
async function saveSettings() { act(() => S.api.updateSettings({ clan_name: $('#set-clan').value.trim(), super_user_email: $('#set-super').value.trim().toLowerCase() }), 'Settings saved.'); }

// Audit entries open the record they are about
function auditLink(a) {
  const id = String(a.entity_id || '');
  if (!id) return '';
  if (a.entity === 'contributions' && D().contributions.some(c => c.id === id)) return `paymentDetail('${id}')`;
  if (a.entity === 'profiles' && member(id)) return `memberModal('${id}')`;
  if (a.entity === 'people' && person(id)) return `personForm(person('${id}'))`;
  if (a.entity === 'events' && eventById(id)) return `setEvent('${id}');go('dashboard')`;
  if (a.entity === 'child_houses' && house(id)) return `openHouseTree('${id}')`;
  return '';
}
// ---------------- Settings (everyone) ----------------
const SETTINGS_TABS = [
  ['profile', 'Profile & photo', 'profile', 'Your name, picture and where you live'],
  ['account', 'Account & security', 'lock', 'E-mail, password and sign-in'],
  ['appearance', 'Appearance', 'palette', 'Theme, text size and motion'],
  ['notifications', 'Notifications', 'bell', 'Which e-mails you receive'],
  ['preferences', 'Preferences', 'sliders', 'Start page and currency'],
  ['data', 'My data & activity', 'download', 'Your payments and a copy of your data']
];
VIEW_RENDER.settings = (el) => {
  const tab = SETTINGS_TABS.some(t => t[0] === S.settingsTab) ? S.settingsTab : 'profile';
  S.settingsTab = tab;
  const t = SETTINGS_TABS.find(x => x[0] === tab);
  el.innerHTML = `
  <div class="view-head"><div><div class="eyebrow">Settings</div><h1 class="h-display">${esc(t[1])}</h1><p class="lead" style="margin-top:6px">${esc(t[3])}</p></div></div>
  <div class="settings-layout">
    <nav class="settings-tabs" aria-label="Settings sections">
      ${SETTINGS_TABS.map(([k, l, ic]) => `<button class="${k === tab ? 'on' : ''}" onclick="S.settingsTab='${k}';renderView()"><svg viewBox="0 0 24 24">${ICONS[ic]}</svg><span>${esc(l)}</span></button>`).join('')}
      <button class="st-logout" onclick="confirmSignOut()"><svg viewBox="0 0 24 24">${ICONS.logout}</svg><span>Log out</span></button>
    </nav>
    <div class="settings-body" id="settings-body">${SETTINGS_RENDER[tab]()}</div>
  </div>`;
  if (tab === 'account') loadSessionInfo();
};
const SETTINGS_RENDER = {
  profile() {
    const me = S.me, linked = person(me.person_id);
    const treeP = person(me.person_id), canTree = treeP && can.editTree(treeP.child_house_id);
    return `<div class="card pad"><div class="section-title"><span>Profile picture</span><em>shown at the top right, in the menu, the member list and payments</em></div>
      <div class="photo-row">
        <div class="photo-ring">${avatarHTML({ ...me, avatar_url: myPic() }, 'xl', 'id="photo-preview"')}${me.avatar_url ? '<button class="photo-edit" title="Adjust position and zoom" onclick="adjustAvatar()">✎</button>' : ''}</div>
        <div class="space-y-3" style="flex:1;min-width:240px">
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <label class="btn btn-gold">${me.avatar_url ? 'Change photo' : 'Upload a photo'}<input type="file" accept="image/*" hidden onchange="pickAvatar(this)"></label>
            <label class="btn btn-ghost">Take a photo<input type="file" accept="image/*" capture="user" hidden onchange="pickAvatar(this)"></label>
            ${me.avatar_url ? '<button class="btn btn-ghost" onclick="adjustAvatar()">Adjust position</button><button class="btn btn-ghost" onclick="removeAvatar()">Remove</button>' : ''}
            ${!me.avatar_url && treeP?.photo_url ? '<button class="btn btn-ghost" onclick="useTreePhoto()">Use my family-tree photo</button>' : ''}
          </div>
          <p class="t-muted" style="font-size:12px">After choosing a picture you can drag it into place, zoom, rotate, mirror and brighten it. ${canTree ? 'You can also use it as your photo in the family tree.' : treeP ? '' : 'Link yourself in the family tree to show it there too.'}</p>
        </div>
      </div></div>
    <div class="card pad"><div class="section-title"><span>My details</span></div>
      <div class="form-grid" style="margin-top:14px" id="prof-form" data-self>
        <label class="field full"><span>Full name</span><input name="full_name" value="${esc(me.full_name)}"></label>
        <label class="field"><span>Phone / WhatsApp</span><input name="phone" value="${esc(me.phone || '')}" placeholder="+27 …"></label>
        <label class="field"><span>Where you live</span><select name="region_code">${regionOptions(me.region_code)}</select></label>
        <label class="field"><span>City / town</span><input name="city" value="${esc(me.city || '')}"></label>
        <label class="field"><span>Country</span><input name="country" value="${esc(me.country || '')}"></label>
        <label class="field full"><span>How you are connected</span><input name="relationship_note" value="${esc(me.relationship_note || '')}" placeholder="e.g. Grandchild of Grace"></label>
        ${can.clan() ? `<label class="field full"><span>Children House</span><select onchange="act(()=>S.api.adminUpdateMember(S.me.id,{child_house_id:this.value}),'Your house is updated.')">${houseOptions(me.child_house_id, { emptyLabel: '- choose your house -' })}</select><small>As an administrator you can set your own house.</small></label>`
        : `<label class="field full"><span>Children House</span><input value="${esc(houseLabel(me.child_house_id))}" disabled><small>Ask an administrator if this needs to change.</small></label>`}
      </div>
      <div class="head-actions" style="margin-top:14px"><button class="btn btn-gold" onclick="saveProfile()">Save details</button></div></div>
    <div class="card pad"><div class="section-title"><span>In the family tree</span></div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-top:10px">
        <div><div class="t-muted" style="font-size:12px">Linked as</div><b>${linked ? esc(linked.full_name) : '- not linked yet -'}</b>
          <p class="t-muted" style="font-size:11.5px;margin-top:4px">Open your house tree, tap your own card and press <b>This is me</b>.</p></div>
        <button class="btn btn-ghost" onclick="${me.child_house_id ? `openHouseTree('${me.child_house_id}')` : "toast('Ask an administrator to set your house first.',true)"}">${linked ? 'Open my family tree' : 'Find myself in the tree'}</button>
        <button class="btn btn-gold" onclick="memberModal(S.me.id,'tree')">${linked ? 'Correct my place in the tree' : 'Add me to the tree'}</button>
      </div></div>`;
  },
  account() {
    const me = S.me;
    if (window.desktop?.credentials) setTimeout(renderSavedSignin, 0);
    return `${window.desktop?.credentials ? '<div class="card pad" id="saved-signin" style="margin-bottom:16px"></div>' : ''}<div class="card pad"><div class="section-title"><span>Sign-in e-mail</span></div>
      <div class="form-grid" style="margin-top:14px">
        <label class="field full"><span>Current e-mail</span><input value="${esc(me.email || '')}" disabled></label>
        <label class="field full"><span>New e-mail address</span><input id="new-email" type="email" autocomplete="email" placeholder="name@example.com"><small>We send a confirmation link to the new address. The change happens once you click it.</small></label>
      </div>
      <div class="head-actions" style="margin-top:12px"><button class="btn btn-ghost" onclick="changeEmail()">Change e-mail</button></div></div>
    <div class="card pad"><div class="section-title"><span>Password</span></div>
      <div class="form-grid" style="margin-top:14px">
        <label class="field"><span>New password</span><input id="new-pw" type="password" minlength="8" autocomplete="new-password" placeholder="At least 8 characters"></label>
        <label class="field"><span>Repeat new password</span><input id="new-pw2" type="password" minlength="8" autocomplete="new-password"></label>
      </div>
      <div class="head-actions" style="margin-top:12px"><button class="btn btn-gold" onclick="changePw()">Change password</button></div></div>
    <div class="card pad"><div class="section-title"><span>Sign-in &amp; devices</span></div>
      <div class="kv-list" id="session-info" style="margin-top:10px"><div class="t-muted">Loading…</div></div>
      <div class="head-actions" style="margin-top:12px;justify-content:flex-start">
        <button class="btn btn-ghost" onclick="confirmSignOut()">Log out on this device</button>
        <button class="btn btn-ghost danger" onclick="signOutEverywhere()">Log out on all devices</button>
      </div></div>
    <div class="card pad"><div class="section-title"><span>Your role</span></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">${roleBadge(me.role)}${me.admin_region ? `<span class="chip">${flag(me.admin_region)} Administers ${esc(region(me.admin_region).name)}</span>` : ''}<span class="chip ghost">Member since ${esc(fmtDate(me.created_at))}</span></div>
      <p class="t-muted" style="font-size:12px;margin-top:8px">Roles are given by the family administrators.</p></div>`;
  },
  appearance() {
    const theme = document.documentElement.dataset.theme, p = prefs();
    const seg = (key, opts) => `<div class="seg">${opts.map(([v, l]) => `<button class="${p[key] === v ? 'on' : ''}" onclick="savePrefs({${key}:'${v}'});renderView()">${l}</button>`).join('')}</div>`;
    return `<div class="card pad"><div class="section-title"><span>Theme</span><em>saved to your account on every device</em></div>
      <div class="themes" style="margin-top:14px">${THEMES.map(([k, l, c]) => `<button class="theme-swatch ${theme === k ? 'on' : ''}" onclick="setTheme('${k}')"><i class="${c}"></i>${l}</button>`).join('')}</div></div>
    <div class="card pad"><div class="section-title"><span>Reading</span></div>
      <div class="setting-row"><div><b>Text size</b><small>Larger text is easier to read on phones</small></div>${seg('text', [['normal', 'Normal'], ['large', 'Large'], ['xl', 'Extra large']])}</div>
      <div class="setting-row"><div><b>Layout density</b><small>Compact fits more on the screen</small></div>${seg('density', [['comfortable', 'Comfortable'], ['compact', 'Compact']])}</div>
      <div class="setting-row"><div><b>Background motion</b><small>Gold particles and animations</small></div>
        <label class="toggle" style="color:var(--text)"><input type="checkbox" ${p.motion ? 'checked' : ''} onchange="savePrefs({motion:this.checked})"><span></span></label></div></div>`;
  },
  notifications() {
    const me = S.me, p = prefs(), on = me.notify_email !== false;
    const topic = (k, l, d, admin) => (admin && can.rank() < 3) ? '' : `<div class="setting-row ${on ? '' : 'disabled'}"><div><b>${l}</b><small>${d}</small></div>
      <label class="toggle" style="color:var(--text)"><input type="checkbox" ${p.notify[k] === false ? '' : 'checked'} ${on ? '' : 'disabled'} onchange="savePrefs({notify:{${k}:this.checked}},this.checked?'You will receive these e-mails.':'These e-mails are switched off.')"><span></span></label></div>`;
    const perm = 'Notification' in window ? Notification.permission : 'unsupported';
    return `<div class="card pad"><div class="section-title"><span>Pop-up notifications</span><em>on this device</em></div>
      <div class="setting-row"><div><b>Show pop-ups for new messages, stars and family notices</b><small>A notice slides in while the portal is open${perm !== 'unsupported' ? ', and your computer or phone shows a notification when the portal is in the background' : ''}.</small></div>
        ${perm === 'granted' || hasDesktop ? `<label class="toggle" style="color:var(--text)"><input type="checkbox" ${p.popups === false ? '' : 'checked'} onchange="savePrefs({popups:this.checked},'Saved.')"><span></span></label>`
          : perm === 'denied' ? '<small class="t-muted">Blocked in your browser settings</small>' : perm === 'unsupported' ? '<small class="t-muted">In-app pop-ups only</small>' : '<button class="btn btn-gold sm" onclick="enablePopups()">Turn on</button>'}</div></div>
    <div class="card pad"><div class="section-title"><span>E-mail notices</span><em>sent to ${esc(me.email || '')} from thatha.descendants@gmail.com</em></div>
      <div class="setting-row"><div><b>Send me e-mail notices</b><small>Switch off to stop all family notices (sign-in e-mails such as password resets still arrive)</small></div>
        <label class="toggle" style="color:var(--text)"><input type="checkbox" id="my-notify" ${on ? 'checked' : ''} onchange="setMyNotices(this.checked)"><span></span></label></div>
      ${topic('payments', 'My payments', 'When an administrator confirms or rejects a payment you recorded')}
      ${topic('announcements', 'Announcements', 'Family news and meetings')}
      ${topic('events', 'Events', 'When a new event opens or an event is closed and sealed')}
      ${topic('stars', 'Stars', 'When a family member appreciates you with stars')}
      ${topic('achievements', 'Family milestones', 'When a family member reaches a big goal (Connector, Family pillar and more)')}
      ${topic('messages', 'Private messages', 'When a family member sends you a message (one e-mail per conversation until you read it)')}
      ${topic('celebrations', 'Birthdays & remembrance', 'A morning e-mail on days the family celebrates a birthday or remembers a loved one')}
      ${topic('admin', 'Administrator tasks', 'New registrations and payments waiting for your confirmation', true)}
      <p class="t-muted" style="font-size:11.5px;margin-top:10px">Account notices (approval, role changes) always arrive while e-mail notices are on. If e-mails land in Spam, mark them "Not spam" and add thatha.descendants@gmail.com to your contacts.</p></div>`;
  },
  preferences() {
    const p = prefs();
    const starts = [['board', 'Family Wall'], ['dashboard', 'Dashboard'], ['events', 'Events & History'], ['lineage', 'Family Tree'], ['ledger', 'Contributions'], ['banking', 'Banking Details'], ['reports', 'Reports'], ['inbox', 'Messages'], ['celebrate', 'Birthdays & Remembrance']];
    return `<div class="card pad"><div class="section-title"><span>Start-up</span></div>
      <div class="setting-row"><div><b>Open the portal on</b><small>The page you see after signing in</small></div>
        <select class="pref-select" onchange="savePrefs({start2:this.value},'Start page saved.')">${starts.map(([v, l]) => `<option value="${v}" ${p.start === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="setting-row"><div><b>Show amounts in</b><small>Your default currency (you can still switch in the side panel)</small></div>
        <div class="seg">${['ZAR', 'USD', 'GBP'].map(c => `<button class="${p.currency === c ? 'on' : ''}" onclick="savePrefs({currency:'${c}'},'Default currency: ${c}');$('#currency-switcher button[data-curr=${c}]')?.click();renderView()">${c}</button>`).join('')}</div></div></div>
    <div class="card pad"><div class="section-title"><span>Privacy</span></div>
      <div class="setting-row"><div><b>Keep my close-family connections private</b><small>Your messages are always private. This also hides how many messages you exchange with others, so you do not appear in anyone's "close family".</small></div>
        <label class="toggle" style="color:var(--text)"><input type="checkbox" ${p.private_connections ? 'checked' : ''} onchange="savePrefs({private_connections:this.checked}, this.checked ? 'Your connections are now private.' : 'Your connections are visible to the family.')"><span></span></label></div></div>
    <div class="card pad"><div class="section-title"><span>This device</span></div>
      <div class="setting-row"><div><b>Clear saved data on this device</b><small>Removes cached pictures and settings stored in this browser. Your account is not affected.</small></div>
        <button class="btn btn-ghost sm" onclick="clearDeviceCache()">Clear</button></div></div>`;
  },
  data() {
    const me = S.me;
    const mine = D().contributions.filter(c => c.submitted_by === me.id).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    const confirmed = mine.filter(c => c.status === 'confirmed').reduce((a, c) => a + (Number(c.amount) || 0) * (Number(c.fx_to_zar) || 1), 0);
    return `<div class="card pad"><div class="section-title"><span>At a glance</span></div>
      <div class="kpi-mini">
        <div><b>${mine.length}</b><small>payments recorded</small></div>
        <div><b>${mine.filter(c => c.status === 'confirmed').length}</b><small>confirmed</small></div>
        <div><b>${mine.filter(c => c.status === 'submitted').length}</b><small>waiting</small></div>
        <div><b>${fmt(confirmed)}</b><small>confirmed total</small></div>
      </div></div>
    <div class="card pad"><div class="section-title"><span>My submitted payments</span><em>${mine.length}</em></div>
      <div class="pay-list" style="margin-top:12px">${mine.map(c => payRow(c).replace('<div class="who">', `<div class="who">${esc(eventById(c.event_id)?.title || '')} · `)).join('') || '<div class="empty">You have not submitted any payments yet.</div>'}</div></div>
    <div class="card pad"><div class="section-title"><span>Download a copy</span></div>
      <p class="t-muted" style="font-size:12.5px;margin-top:6px">Your profile and the payments you recorded.</p>
      <div class="head-actions" style="margin-top:10px;justify-content:flex-start"><button class="btn btn-ghost" onclick="exportMyData('csv')">Payments (CSV)</button><button class="btn btn-ghost" onclick="exportMyData('json')">Everything (JSON)</button></div></div>`;
  }
};
async function saveProfile() { const f = formData($('#prof-form')); if (!f.full_name) return toast('Name cannot be empty.', true); act(() => S.api.updateMyProfile(f), 'Your details are saved.'); }
async function setMyNotices(on) { await act(() => S.api.updateMyProfile({ notify_email: on }), on ? 'E-mail notices are on.' : 'E-mail notices are off.'); }
async function changePw() {
  const v = $('#new-pw').value, v2 = $('#new-pw2')?.value;
  if (v.length < 8) return toast('Use at least 8 characters.', true);
  if (v2 !== undefined && v !== v2) return toast('The two passwords do not match.', true);
  act(() => S.api.changePassword(v), 'Password changed.');
}
async function changeEmail() {
  const v = ($('#new-email').value || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return toast('Enter a valid e-mail address.', true);
  if (v === (S.me.email || '').toLowerCase()) return toast('That is already your e-mail.', true);
  try { await S.api.changeEmail(v); toast(`Check ${v} for a confirmation link to finish the change.`); $('#new-email').value = ''; loadSessionInfo(); }
  catch (e) { toast(e.message || String(e), true); }
}
async function loadSessionInfo() {
  const box = $('#session-info'); if (!box) return;
  try {
    const i = await S.api.sessionInfo();
    box.innerHTML = i ? `<div><span>Signed in as</span><b>${esc(i.email)}</b></div>
      ${i.new_email ? `<div><span>Waiting to confirm</span><b>${esc(i.new_email)}</b></div>` : ''}
      <div><span>Last sign-in</span><b>${esc(i.last_sign_in_at ? new Date(i.last_sign_in_at).toLocaleString() : '-')}</b></div>
      <div><span>Account created</span><b>${esc(i.created_at ? fmtDate(i.created_at) : '-')}</b></div>
      <div><span>This device</span><b>${hasDesktop ? 'Windows desktop app' : esc(/Mobi/i.test(navigator.userAgent) ? 'Phone browser' : 'Computer browser')}</b></div>` : '<div class="t-muted">Not signed in.</div>';
  } catch (e) { box.innerHTML = `<div class="t-muted">${esc(e.message || String(e))}</div>`; }
}
async function signOutEverywhere() {
  if (!await confirmBox('Log out on all devices?', 'You will be signed out on every phone, computer and the desktop app. Sign in again with your e-mail and password.', 'Log out everywhere', true)) return;
  if (typeof clearDataCache === 'function') clearDataCache();
  try { await S.api.signOutEverywhere(); } catch (_) {}
  S.me = null; S.data = null; location.reload();
}
// Profile picture: every picture goes through the photo editor first
function avatarExtras() {
  const tp = person(S.me.person_id);
  return tp && can.editTree(tp.child_house_id) ? `<label class="toggle pe-extra" style="color:var(--text);font-size:13px"><input type="checkbox" data-extra="tree" ${!tp.photo_url ? 'checked' : ''}><span></span>Also use as my photo in the family tree</label>` : '';
}
function pickAvatar(input) {
  const f = input.files[0]; input.value = '';
  if (!f) return;
  if (!/^image\//.test(f.type)) return toast('Please choose a picture (JPG or PNG).', true);
  if (f.size > 25 * 1024 * 1024) return toast('That picture is too large (max 25 MB).', true);
  photoEditor(f, { title: 'Position your profile picture', extra: avatarExtras(), onSave: saveAvatar });
}
async function adjustAvatar() {
  const url = await resolveUrl(S.me.avatar_url); if (!url) return toast('Could not open your current photo.', true);
  photoEditor(url, { title: 'Adjust your profile picture', extra: avatarExtras(), onSave: saveAvatar });
}
async function saveAvatar(file, extras = {}) {
  try {
    const ref = await S.api.uploadFile('photos', file);
    await S.api.updateMyProfile({ avatar_url: ref });
    S.me.avatar_url = ref;
    const tp = person(S.me.person_id);
    if (extras.tree && tp) await S.api.savePerson({ ...tp, photo_url: ref });
    toast(extras.tree && tp ? 'Photo saved, also shown in the family tree.' : 'Your profile picture is updated.');
    await refresh(); return true;
  } catch (e) { toast(e.message || String(e), true); return false; }
}
async function useTreePhoto() {
  const tp = person(S.me.person_id); if (!tp?.photo_url) return;
  if (!/^photos:/.test(tp.photo_url) || !tp.photo_url.startsWith('photos:' + S.me.id + '/')) {
    // The tree photo lives in someone else's folder: copy it into yours through the editor
    const url = await resolveUrl(tp.photo_url);
    return photoEditor(url, { title: 'Use your family-tree photo', onSave: saveAvatar });
  }
  await act(() => S.api.updateMyProfile({ avatar_url: tp.photo_url }), 'Your family-tree photo is now your profile picture.');
}
async function removeAvatar() {
  if (!await confirmBox('Remove your photo?', 'Your initials will be shown instead.', 'Remove')) return;
  try { await S.api.updateMyProfile({ avatar_url: null }); S.me.avatar_url = null; toast('Photo removed.'); renderChrome(); renderView(); }
  catch (e) { toast(e.message || String(e), true); }
}
function exportMyData(kind) {
  const me = S.me, mine = D().contributions.filter(c => c.submitted_by === me.id);
  const stamp = new Date().toISOString().slice(0, 10);
  let blob, name;
  if (kind === 'csv') {
    const cols = ['created_at', 'event', 'house', 'payer_name', 'amount', 'currency', 'method', 'reference', 'paid_on', 'status', 'review_note'];
    const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = mine.map(c => [c.created_at, eventById(c.event_id)?.title, houseLabel(c.child_house_id), c.payer_name, c.amount, c.currency, c.method, c.reference, c.paid_on, c.status, c.review_note].map(q).join(','));
    blob = new Blob(['﻿' + [cols.join(','), ...rows].join('\r\n')], { type: 'text/csv' }); name = `thatha-my-payments-${stamp}.csv`;
  } else {
    const { id, full_name, email, phone, region_code, city, country, child_house_id, relationship_note, role, status, created_at, theme, notify_email, prefs: pr } = me;
    blob = new Blob([JSON.stringify({ exported_at: new Date().toISOString(), profile: { id, full_name, email, phone, region_code, city, country, child_house: houseLabel(child_house_id), relationship_note, role, status, created_at, theme, notify_email, prefs: pr }, payments: mine }, null, 2)], { type: 'application/json' });
    name = `thatha-my-data-${stamp}.json`;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  toast(`Downloaded ${name}`);
}
async function clearDeviceCache() {
  if (!await confirmBox('Clear this device?', 'Cached pictures and local settings in this browser are removed. You stay signed in.', 'Clear')) return;
  try { ['thatha_theme', 'thatha_motion', 'thatha_ev'].forEach(k => localStorage.removeItem(k)); } catch (_) {}
  try { if (window.caches) for (const k of await caches.keys()) await caches.delete(k); } catch (_) {}
  S.urlCache = {}; if (typeof clearDataCache === 'function') clearDataCache(); toast('This device is cleared.'); renderView();
}
