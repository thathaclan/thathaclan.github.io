/* EVENTS & HISTORY, create, edit, seal, unseal, compare */
'use strict';

VIEW_RENDER.events = (el) => {
  const evs = D().events.slice().sort((a, b) => (b.start_date || '').localeCompare(a.start_date || ''));
  const open = evs.filter(e => e.status === 'open'), sealed = evs.filter(e => e.status === 'sealed');
  const totals = evs.map(e => ({ e, m: eventMetrics(e.id) }));
  const max = Math.max(1, ...totals.map(t => t.m.collected));
  const allTime = totals.reduce((a, t) => a + t.m.collected, 0);
  const sealLog = D().audit.filter(a => /^event\.(un)?sealed$/.test(a.action));
  el.innerHTML = `
  <div class="view-head">
    <div><div class="eyebrow">Clan record</div><h1 class="h-display">Events &amp; History</h1>
      <p class="sub">Each collection is its own event. When an event is complete, the Clan Administrator <b>seals</b> it: the final figures are frozen with a tamper-evident fingerprint and can never be altered${can.super() ? ', except by you as Super User, with a permanently logged reason' : ''}.</p></div>
    <div class="head-actions">${can.manageEvents() ? '<button class="btn btn-gold shine" onclick="eventForm()">+ Create new event</button>' : ''}</div>
  </div>
  <div class="grid-auto" style="margin-bottom:18px">
    <div class="card spot kpi c3"><div class="kpi-icon"><svg viewBox="0 0 24 24">${ICONS.events}</svg></div><div><span>Events</span><b>${evs.length}</b><small>${open.length} open · ${sealed.length} sealed</small></div></div>
    <div class="card spot kpi c3"><div class="kpi-icon"><svg viewBox="0 0 24 24"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/></svg></div><div><span>All-time confirmed</span><b>${fmt(allTime)}</b><small>across every event</small></div></div>
    <div class="card spot kpi c3"><div class="kpi-icon"><svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/></svg></div><div><span>Sealed records</span><b>${sealed.length}</b><small>permanent &amp; verifiable</small></div></div>
    <div class="card spot kpi c3"><div class="kpi-icon"><svg viewBox="0 0 24 24">${ICONS.confirm}</svg></div><div><span>Seal history</span><b>${sealLog.length}</b><small>seal / unseal actions</small></div></div>
  </div>
  ${evs.length > 1 ? `<div class="card pad" style="margin-bottom:18px"><div class="section-title"><span>Event comparison</span><em>confirmed totals · gold = sealed, green = open</em></div>
    <div class="history-chart">${totals.slice().reverse().map(({ e, m }) => `<div class="hbar" onclick="setEvent('${e.id}');go('dashboard')" title="${esc(e.title)}"><b>${fmtShort(m.collected)}</b><i class="${e.status === 'open' ? 'open' : ''}" data-h="${Math.max(6, Math.round(m.collected / max * 140))}"></i><span>${esc(e.title.length > 26 ? e.title.slice(0, 24) + '…' : e.title)}<br>${fmtDate(e.start_date, { month: 'short', year: 'numeric' })}</span></div>`).join('')}</div></div>` : ''}
  <div class="events-grid">${totals.map(({ e, m }) => eventCard(e, m)).join('') || '<div class="empty">No events yet.</div>'}</div>
  ${sealLog.length ? `<div class="card pad" style="margin-top:18px"><div class="section-title"><span>Seal register</span><em>permanent, visible to every approved member</em></div>
    <div class="feed" style="max-height:none">${sealLog.map(a => `<div class="act"><span class="act-dot ${a.action === 'event.sealed' ? 'gold' : 'bad'}"></span><div class="act-body"><b>${a.action === 'event.sealed' ? '🔒 Sealed' : '🔓 Unsealed'}</b>, ${esc(a.details?.title || '')}
      <small>${esc(a.actor_name)} · ${fmtDateTime(a.at)}${a.details?.reason ? ' · Reason: ' + esc(a.details.reason) : ''}${a.details?.note ? ' · ' + esc(a.details.note) : ''}</small>
      ${a.details?.seal_hash || a.details?.previous_seal_hash ? `<div class="hash">${esc(a.details.seal_hash || a.details.previous_seal_hash)}</div>` : ''}</div>
      ${a.details?.total_zar != null ? `<div class="act-amt">${fmt(a.details.total_zar)}</div>` : ''}</div>`).join('')}</div></div>` : ''}`;
  countUpAll(el);
};

function eventCard(e, m) {
  const mem = person(e.in_memory_of);
  return `<div class="ev ${e.status} ${e.id === S.ev ? 'current' : ''}">
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">${statusChip(e.status)}<span class="chip ghost">${esc(EVENT_KINDS[e.kind] || e.kind)}</span>${e.id === S.ev ? '<span class="chip">Viewing</span>' : ''}</div>
    <h3>${esc(e.title)}</h3>
    <p>${esc(e.purpose || '')}</p>
    ${mem ? `<div class="memory-line">🕯️ In memory of <b>${esc(mem.full_name)}</b></div>` : ''}
    ${exemptList(e.id).length ? `<div class="exempt-line">🕊️ Exempt: ${exemptList(e.id).map(x => `<b>${esc(x.h.name)}</b>${x.reason ? ' (' + esc(x.reason) + ')' : ''}`).join(', ')}</div>` : ''}
    <div class="ev-stats"><div><b>${fmtShort(m.collected)}</b><span>Confirmed</span></div><div><b>${m.paidHouses}/${m.counting}</b><span>Houses</span></div><div><b>${m.pct}%</b><span>of target</span></div></div>
    <div class="ev-bar"><i style="width:${m.pct}%"></i></div>
    <div class="t-muted" style="font-size:11.5px;margin-top:10px">${fmtDate(e.start_date)}${e.due_date ? ' → due ' + fmtDate(e.due_date) : ''} · pledge ${fmt(e.pledge_per_house)}${m.pend.length ? ` · <b class="t-gold">${m.pend.length} awaiting confirmation</b>` : ''}</div>
    ${e.status === 'sealed' ? `<div class="hash" style="margin-top:8px">🔒 ${fmtDateTime(e.sealed_at)} · ${esc((e.seal_hash || '').slice(0, 24))}…</div>` : ''}
    <div class="ev-actions">
      <button class="btn btn-gold sm" onclick="setEvent('${e.id}');go('dashboard')">Open</button>
      <button class="btn btn-ghost sm" onclick="setEvent('${e.id}');go('reports')">Report</button>
      <button class="btn btn-ghost sm" onclick="setEvent('${e.id}');S.ledgerFilter='all';S.ledgerSearch='';go('ledger')">Ledger</button>
      ${e.status === 'open' && can.manageEvents() ? `<button class="btn btn-ghost sm" onclick="eventForm(eventById('${e.id}'))">Edit</button><button class="btn btn-teal sm" onclick="sealEventFlow('${e.id}')">🔒 Seal</button>` : ''}
      ${e.status === 'sealed' ? `<button class="btn btn-ghost sm" onclick="verifySeal('${e.id}')">Verify</button>` : ''}
      ${e.status === 'sealed' && can.super() ? `<button class="btn btn-danger sm" onclick="unsealEventFlow('${e.id}')">Unseal</button>` : ''}
      ${e.status === 'open' && can.super() && !m.contribs.length ? `<button class="btn btn-ghost sm" onclick="deleteEventFlow('${e.id}')">Delete</button>` : ''}
    </div>
  </div>`;
}

function eventForm(e = null) {
  const isNew = !e;
  e = e || { kind: 'bereavement', pledge_per_house: D().events[0]?.pledge_per_house || 500, start_date: today() };
  const deceased = D().people.filter(p => p.is_deceased).sort((a, b) => (b.death_date || '').localeCompare(a.death_date || ''));
  const exempt = new Set(D().exemptions.filter(x => x.event_id === e.id).map(x => x.child_house_id));
  const m = openModal(`<h3>${isNew ? 'Create a new event' : 'Edit event'}</h3>
    <p class="mdesc">${isNew ? 'A new event starts with a clean ledger. Previous events keep their records, seal them when complete.' : 'Changes are recorded in the audit trail.'}</p>
    <div class="form-grid" style="margin-top:14px">
      <label class="field full"><span>Title</span><input name="title" value="${esc(e.title || '')}" placeholder="e.g. Funeral support for …" required></label>
      <label class="field"><span>Type</span><select name="kind">${Object.entries(EVENT_KINDS).map(([k, v]) => `<option value="${k}" ${e.kind === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label class="field"><span>Pledge per Children House (ZAR)</span><input name="pledge_per_house" type="number" min="0" step="10" value="${esc(e.pledge_per_house)}"></label>
      <label class="field"><span>Start date</span><input name="start_date" type="date" value="${esc(e.start_date || today())}"></label>
      <label class="field"><span>Due date</span><input name="due_date" type="date" value="${esc(e.due_date || '')}"></label>
      <label class="field full"><span>Purpose / appeal message</span><textarea name="purpose" rows="3">${esc(e.purpose || '')}</textarea></label>
      <label class="field full"><span>In loving memory of (optional)</span><select name="in_memory_of"><option value="">- None -</option>${deceased.map(p => `<option value="${p.id}" ${p.id === e.in_memory_of ? 'selected' : ''}>🕯️ ${esc(p.full_name)} · ${esc(house(p.child_house_id)?.name || '')}${p.death_date ? ' · ' + fmtDate(p.death_date) : ''}</option>`).join('')}</select><small>Mark the person as deceased in the Family Tree first for them to appear here.</small></label>
      ${isNew ? `<label class="field full"><span>Exempt houses (e.g. the bereaved house)</span><select name="exempt" multiple size="6" style="height:auto;padding:6px">${houseOptions('', { includeEmpty: false })}</select><small>Hold Ctrl / Cmd to choose more than one. You can change exemptions later from the Contributions page.</small></label>` : ''}
    </div>
    <div class="modal-actions"><button class="btn btn-ghost" data-x>Cancel</button><button class="btn btn-gold" data-ok>${isNew ? 'Create event' : 'Save changes'}</button></div>`, { wide: true });
  m.querySelector('[data-x]').onclick = () => closeModal(m);
  m.querySelector('[data-ok]').onclick = async () => {
    const f = formData(m);
    if (!f.title) return toast('Give the event a title.', true);
    const ex = isNew ? [...m.querySelector('[name=exempt]').selectedOptions].map(o => o.value) : [];
    const row = { ...(isNew ? {} : { id: e.id }), title: f.title, kind: f.kind, pledge_per_house: Number(f.pledge_per_house) || 0, start_date: f.start_date || today(), due_date: f.due_date || null, purpose: f.purpose, in_memory_of: f.in_memory_of || null };
    const saved = await act(async () => { const r = await S.api.saveEvent(row); for (const h of ex) await S.api.setExemption(r.id, h, 'Exempt'); return r; }, isNew ? 'Event created.' : 'Event updated.');
    if (saved) { closeModal(m); if (isNew) { setEvent(saved.id); Burst.at(innerWidth / 2, innerHeight / 3, 50); } }
  };
}

async function sealEventFlow(id) {
  const e = eventById(id), m = eventMetrics(id);
  if (m.pend.length) return toast(`${m.pend.length} payment(s) still await confirmation. Confirm or reject them before sealing.`, true);
  const note = await confirmBox(`Seal "${e.title}"?`,
    `Final confirmed total: <b>${fmt(m.collected, 'ZAR')}</b> from <b>${m.conf.length}</b> payments (${m.paidHouses}/${m.counting} houses).<br><br>Once sealed, nobody, including administrators, can change this event or its payments. A SHA-256 fingerprint of the final record is stored for verification.`,
    '🔒 Seal permanently', false, 'Closing note (optional)');
  if (note === null) return;
  const r = await act(() => S.api.sealEvent(id, note), 'Event sealed. The record is now permanent.');
  if (r) Burst.big(5);
}
async function unsealEventFlow(id) {
  const e = eventById(id);
  const reason = await confirmBox(`Unseal "${e.title}"?`, 'As Super User you can reopen a sealed event to correct a genuine error. Your reason, the old fingerprint and the full previous snapshot are written permanently to the audit trail and shown to every member in the Seal register.', 'Unseal with this reason', true, 'Reason (at least 10 characters)');
  if (reason === null) return;
  if (reason.length < 10) return toast('Give a clear reason (at least 10 characters).', true);
  act(() => S.api.unsealEvent(id, reason), 'Event unsealed. The reason has been recorded.');
}
async function deleteEventFlow(id) {
  if (await confirmBox('Delete this empty event?', 'Only events with no payments can be deleted.', 'Delete', true)) act(() => S.api.deleteEvent(id), 'Event deleted.');
}
