/* CONTRIBUTIONS LEDGER · PAYMENT FORMS · CONFIRMATIONS */
'use strict';

VIEW_RENDER.ledger = (el) => {
  const ev = currentEvent();
  if (!ev) { el.innerHTML = '<div class="empty">No events yet.</div>'; return; }
  const m = eventMetrics(ev.id);
  const q = S.ledgerSearch.toLowerCase();
  const F = S.ledgerFilter;
  const filters = [['all', 'All', m.totalHouses], ['outstanding', 'Outstanding', m.pendingHouses], ['await', 'Awaiting', m.await], ['paid', 'Paid', m.paidHouses], ['exempt', 'Exempt', m.exempt], ['mine', 'My house', null]];
  const match = (h) => {
    const b = m.byHouse[h.id];
    if (F === 'outstanding' && !['pending', 'await'].includes(b.status)) return false;
    if (F === 'await' && !(b.pending > 0)) return false;
    if (F === 'paid' && !['full', 'part'].includes(b.status)) return false;
    if (F === 'exempt' && b.status !== 'exempt') return false;
    if (F === 'mine' && h.id !== S.me.child_house_id) return false;
    if (q) {
      const g = grandOf(h.id);
      const hay = [h.name, g?.name, ...D().people.filter(p => p.child_house_id === h.id).map(p => p.full_name), ...m.contribs.filter(c => c.child_house_id === h.id).map(c => c.payer_name + ' ' + (c.reference || '') + ' ' + memberName(c.submitted_by))].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  };
  el.innerHTML = `
  <div class="view-head">
    <div><div class="eyebrow">Three-tier contribution ledger</div><h1 class="h-display">Grand Houses · Children Houses · Payments</h1></div>
    <div class="head-actions">${eventPicker('Event')}${can.submit(ev) ? '<button class="btn btn-gold shine" onclick="paymentForm()">+ Record payment</button>' : ''}</div>
  </div>
  ${sealedBanner(ev)}
  ${grandColumns(m)}
  ${exemptBanner(ev, { empty: true })}
  <div class="toolbar">
    <div class="seg">${filters.map(([k, l, n]) => `<button class="${F === k ? 'on' : ''}" onclick="S.ledgerFilter='${k}';renderView()">${l}${n != null ? `<em>${n}</em>` : ''}</button>`).join('')}</div>
    <div class="search" style="width:min(320px,100%)"><svg viewBox="0 0 24 24"><path d="M21 21l-4.35-4.35M17 11A6 6 0 115 11a6 6 0 0112 0z"/></svg><input type="search" placeholder="Search house, person, payer, reference…" value="${esc(S.ledgerSearch)}" oninput="S.ledgerSearch=this.value;clearTimeout(window._ls);window._ls=setTimeout(()=>{renderView();const i=$('#view-ledger input[type=search]');i.focus();i.setSelectionRange(i.value.length,i.value.length)},250)"></div>
    <div class="jump">${D().grand.map(g => `<button onclick="ledgerJump('${g.id}')"><span class="dot" style="background:${g.accent};color:${g.accent};width:7px;height:7px"></span>${esc(g.name)}</button>`).join('')}</div>
  </div>
  <div class="space-y-6">${m.grands.map(g => {
    const hs = g.houses.filter(match);
    if (!hs.length && (q || F !== 'all')) return '';
    return `<div id="lineage-${g.id}" class="lineage ${S.collapsed.has(g.id) ? 'collapsed' : ''}" style="--acc:${g.accent}">
      <div class="lin-head" onclick="S.collapsed.has('${g.id}')?S.collapsed.delete('${g.id}'):S.collapsed.add('${g.id}');this.parentElement.classList.toggle('collapsed')">
        <div class="flex items-center gap-4"><svg class="chev" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg><div><div class="lbl">Founding Grand House</div><h3>${esc(g.name)} HOUSE</h3></div></div>
        <div class="lin-right"><div class="lin-prog"><div><i style="width:${g.pct}%"></i></div><span>${g.paid}/${g.counting} houses paid · ${g.pct}%</span></div>
          <div class="lin-sub"><span>Branch subtotal</span><b>${fmt(g.collected)}</b></div></div>
      </div>
      <div class="lin-body">${hs.map(h => houseCard(h, m, ev)).join('') || '<div class="empty" style="grid-column:1/-1">No houses match the current filter.</div>'}${can.editHouses() ? `<button class="btn btn-ghost sm house-add" style="grid-column:1/-1" onclick="childForm(null,'${g.id}')">+ Add house to ${esc(g.name)}</button>` : ''}</div>
    </div>`;
  }).join('') || '<div class="empty">Nothing matches your search.</div>'}</div>`;
  if (S.flashHouse) { const c = document.getElementById('hcard-' + S.flashHouse); if (c) { c.classList.add('flash'); setTimeout(() => c.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60); } S.flashHouse = null; }
};

function houseCard(h, m, ev) {
  const b = m.byHouse[h.id];
  const pays = m.contribs.filter(c => c.child_house_id === h.id).sort((a, x) => new Date(x.created_at) - new Date(a.created_at));
  const pct = m.pledge ? Math.min(100, Math.round(b.confirmed / m.pledge * 100)) : 0;
  const lbl = { full: ['ok', '✓ Paid in full'], part: ['wait', '◐ Partially paid'], await: ['wait', '● Awaiting confirmation'], pending: ['', 'Outstanding'], exempt: ['exempt', '🕊️ Exempt'] }[b.status];
  const open = ev.status !== 'sealed';
  return `<div id="hcard-${h.id}" class="hcard st-${b.status} ${h.id === S.me.child_house_id ? 'mine' : ''}">
    <div class="hc-top">
      <div style="min-width:0"><div class="hc-name">${esc(h.name)}</div>
        <div class="hc-sub"><span class="chip ${lbl[0]}">${lbl[1]}</span>${h.id === S.me.child_house_id ? '<span class="chip seal">My house</span>' : ''}${b.exempt && b.reason && b.reason !== 'Exempt' ? `<span class="exempt-why">${esc(b.reason)}</span>` : ''}</div></div>
      ${b.status === 'exempt' ? `<div class="hc-amt exempt"><b>Exempt</b><small>not expected to pay</small></div>` : `<div class="hc-amt"><b>${fmt(b.confirmed)}</b><small>of ${fmt(m.pledge)}${b.exempt ? ' · exempt' : ''}</small></div>`}
    </div>
    <div class="hc-prog"><i class="${b.status === 'part' ? 'part' : ''}" style="width:${pct}%"></i></div>
    <div class="pay-list">${pays.map(payRow).join('') || '<div class="t-muted" style="font-size:12px">No payments recorded yet.</div>'}</div>
    <div class="hc-actions">
      ${open && can.submit(ev) ? `<button class="btn btn-gold sm" onclick="paymentForm({child_house_id:'${h.id}'})">+ Payment</button>` : ''}
      <button class="btn btn-ghost sm" onclick="openHouseTree('${h.id}')">Family tree</button>
      ${can.editTree(h.id) ? `<button class="btn btn-ghost sm" onclick="addPerson('${h.id}')">+ Person</button>` : ''}${can.editHouses() ? `<button class="btn btn-ghost sm" onclick="childForm('${h.id}')">Edit house</button>` : ''}
      ${open && can.manageEvents() ? `<button class="btn btn-ghost sm" onclick="toggleExempt('${ev.id}','${h.id}',${b.exempt})">${b.exempt ? 'Remove exemption' : 'Exempt'}</button>` : ''}
    </div>
  </div>`;
}
function payRow(c) {
  const r = region(c.region_code);
  return `<div class="pay ${c.status}" onclick="paymentDetail('${c.id}')">
    <span class="flag">${flag(r.code,16)}</span>
    <div style="min-width:0"><div class="who">${esc(c.payer_name)}</div><div class="meta">${esc(c.method || 'Method not set')} · ${fmtDate(c.paid_on)} · ${c.status === 'confirmed' ? '✓ confirmed' : c.status === 'rejected' ? '✕ rejected' : '● awaiting ' + esc(r.code) + ' admin'}</div></div>
    <div class="amt"><div class="${c.status === 'confirmed' ? 't-ok' : c.status === 'rejected' ? 't-bad' : 't-gold'}">${fmtIn(c.amount, c.currency)}</div>${c.currency !== 'ZAR' ? `<div class="t-muted" style="font-size:10px">≈ ${fmt(c.amount_zar, 'ZAR')}</div>` : ''}</div>
  </div>`;
}
async function toggleExempt(evId, hid, isExempt) {
  if (isExempt) return act(() => S.api.setExemption(evId, hid, null), 'Exemption removed.');
  const reason = await confirmBox(`Exempt ${house(hid).name}?`, 'Exempt houses are not expected to contribute to this event (for example the bereaved house). They are excluded from the target.', 'Exempt house', false, 'Reason');
  if (reason !== null) act(() => S.api.setExemption(evId, hid, reason || 'Exempt'), 'House exempted.');
}
function ledgerJump(gid) {
  S.collapsed.delete(gid);
  let el = document.getElementById('lineage-' + gid);
  if (!el || el.classList.contains('collapsed')) { if (!el) { S.ledgerFilter = 'all'; S.ledgerSearch = ''; } renderView(); el = document.getElementById('lineage-' + gid); }
  if (!el) return toast('Nothing to show for this lineage yet.');
  el.classList.remove('collapsed'); el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600);
}
function jumpToLineage(gid) { S.collapsed.delete(gid); S.ledgerFilter = 'all'; go('ledger', () => document.getElementById('lineage-' + gid)?.scrollIntoView({ behavior: 'smooth' })); }
function jumpToHouse(hid) { S.ledgerFilter = 'all'; S.ledgerSearch = ''; S.flashHouse = hid; const g = grandOf(hid); if (g) S.collapsed.delete(g.id); go('ledger'); }

// ---------------- Payment form ----------------
function paymentForm(pre = {}) {
  const ev = currentEvent();
  if (!can.submit(ev)) return toast('This event is sealed, no new payments can be recorded.', true);
  const edit = !!pre.id;
  const c = { child_house_id: S.me.child_house_id || '', payer_name: S.me.full_name, region_code: S.me.region_code || 'SA', paid_on: today(), ...pre };
  c.currency = c.currency || region(c.region_code).currency || 'ZAR';
  const m = openModal(`<h3>${edit ? 'Edit payment' : 'Record a payment'}</h3>
    <p class="mdesc">For <b>${esc(ev.title)}</b>. Your payment is confirmed by the administrator for the country it was paid from. Pledge per house: <b>${fmt(ev.pledge_per_house, 'ZAR')}</b>.</p>
    <div data-payblock>${payBlock(ev, c.region_code)}</div>
    <div class="form-grid" style="margin-top:14px">
      <label class="field full"><span>Children House this payment is for</span><select name="child_house_id" required>${houseOptions(c.child_house_id, { emptyLabel: 'Select house…' })}</select></label>
      <label class="field"><span>Paid by (name)</span><input name="payer_name" value="${esc(c.payer_name)}" required></label>
      <label class="field"><span>Paid from (country)</span><select name="region_code">${regionOptions(c.region_code)}</select><small>Decides which country administrator confirms it.</small></label>
      <label class="field"><span>Currency</span><select name="currency">${CURRENCIES.map(x => `<option ${x === c.currency ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
      <label class="field"><span>Amount</span><div class="input-prefix"><b data-sym>${esc(SYM[c.currency] || c.currency)}</b><input name="amount" type="number" min="0.01" step="0.01" value="${esc(c.amount ?? '')}" placeholder="0.00" required></div><small data-zar>-</small></label>
      <label class="field full"><span>Payment method</span><select name="method">${methodOptions(c.method)}</select></label>
      <label class="field"><span>Date paid</span><input name="paid_on" type="date" value="${esc(c.paid_on)}"></label>
      <label class="field"><span>Reference</span><input name="reference" value="${esc(c.reference || '')}" placeholder="Bank / transfer reference"></label>
      <label class="field full"><span>Proof of payment</span><input type="file" name="proof" accept="image/*,application/pdf"><small>${c.proof_url ? 'Proof already attached, choose a file to replace it.' : 'Optional: screenshot or PDF of the transfer.'}</small></label>
      <label class="field full"><span>Notes</span><textarea name="notes" rows="2">${esc(c.notes || '')}</textarea></label>
    </div>
    <div class="modal-actions"><button class="btn btn-ghost" data-x>Cancel</button><button class="btn btn-gold" data-ok>${edit ? 'Save changes' : 'Submit for confirmation'}</button></div>`, { wide: true });
  const amt = m.querySelector('[name=amount]'), cur = m.querySelector('[name=currency]'), reg = m.querySelector('[name=region_code]');
  const upd = () => {
    const rate = S.fx[cur.value] || 1;
    m.querySelector('[data-sym]').textContent = SYM[cur.value] || cur.value;
    m.querySelector('[data-zar]').textContent = amt.value ? `≈ ${fmtIn(Number(amt.value) * rate, 'ZAR')} at ${rate.toFixed(4)} ZAR/${cur.value}${S.fxLive ? ' (live rate)' : ' (indicative rate)'}` : 'Amount in the currency you paid.';
  };
  reg.onchange = () => { cur.value = region(reg.value).currency || cur.value; upd(); const pb = m.querySelector('[data-payblock]'); if (pb) pb.innerHTML = payBlock(ev, reg.value); };
  cur.onchange = upd; amt.oninput = upd; upd();
  m.querySelector('[data-x]').onclick = () => closeModal(m);
  m.querySelector('[data-ok]').onclick = async () => {
    const f = formData(m);
    if (!f.child_house_id) return toast('Choose the Children House.', true);
    if (!(Number(f.amount) > 0)) return toast('Enter the amount paid.', true);
    if (!f.method) return toast('Choose how the payment was made.', true);
    const row = { ...f, event_id: ev.id, amount: Number(f.amount), fx_to_zar: Number((S.fx[f.currency] || 1).toFixed(6)) };
    const file = m.querySelector('[name=proof]').files[0];
    const btn = m.querySelector('[data-ok]'); btn.disabled = true;
    const r = await act(async () => {
      if (file) row.proof_url = await S.api.uploadFile('proofs', file);
      return edit ? S.api.updateContribution(c.id, row) : S.api.submitContribution(row);
    }, edit ? 'Payment updated.' : `Payment submitted, the ${region(f.region_code).name} administrator will confirm it.`);
    if (r) { closeModal(m); if (!edit) Burst.at(innerWidth / 2, innerHeight / 2, 40); } else btn.disabled = false;
  };
}

// ---------------- Payment detail & review ----------------
async function paymentDetail(id) {
  const c = D().contributions.find(x => x.id === id); if (!c) return;
  const r = region(c.region_code), ev = eventById(c.event_id);
  const proof = c.proof_url ? await resolveUrl(c.proof_url) : '';
  const reviewable = can.review(c) && ev.status !== 'sealed';
  const ownBlocked = can.reviewScope(c) && c.submitted_by === S.me.id && S.me.role !== 'super_user' && c.status === 'submitted';
  const m = openModal(`<h3>${flag(r.code)} Payment · ${esc(house(c.child_house_id)?.name || '')}</h3>
    <div style="margin-top:8px">${statusChip(c.status)}</div>
    <dl class="kv">
      <dt>Event</dt><dd>${esc(ev?.title || '')}</dd>
      <dt>House</dt><dd>${esc(houseLabel(c.child_house_id))}</dd>
      <dt>Paid by</dt><dd>${esc(c.payer_name)}</dd>
      <dt>Amount</dt><dd class="mono">${fmtIn(c.amount, c.currency)} ${c.currency !== 'ZAR' ? `<span class="t-muted">≈ ${fmtIn(c.amount_zar, 'ZAR')} @ ${Number(c.fx_to_zar).toFixed(4)}</span>` : ''}</dd>
      <dt>From</dt><dd>${flag(r.code)} ${esc(r.name)}</dd>
      <dt>Method</dt><dd>${esc(c.method || '-')}</dd>
      <dt>Reference</dt><dd>${esc(c.reference || '-')}</dd>
      <dt>Date paid</dt><dd>${fmtDate(c.paid_on)}</dd>
      <dt>Submitted</dt><dd class="who-cell">${memberAvatar(c.submitted_by, 'xs')} ${esc(memberName(c.submitted_by))} · ${fmtDateTime(c.created_at)}</dd>
      ${c.reviewed_by ? `<dt>${c.status === 'rejected' ? 'Rejected' : 'Confirmed'} by</dt><dd class="who-cell">${memberAvatar(c.reviewed_by, 'xs')} ${esc(memberName(c.reviewed_by))} · ${fmtDateTime(c.reviewed_at)}</dd>` : ''}
      ${c.review_note ? `<dt>Review note</dt><dd>${esc(c.review_note)}</dd>` : ''}
      ${c.notes ? `<dt>Notes</dt><dd>${esc(c.notes)}</dd>` : ''}
      <dt>Proof</dt><dd>${proof ? (proof.startsWith('data:image') || /\.(png|jpe?g|webp|gif)(\?|$)/i.test(proof) ? `<a href="${esc(proof)}" target="_blank"><img src="${esc(proof)}" style="max-height:180px;border-radius:10px;border:1px solid var(--line)"></a>` : `<a class="linkish" href="${esc(proof)}" target="_blank">Open attachment</a>`) : '-'}</dd>
    </dl>
    <div class="link-row">
      <button class="btn btn-ghost sm" data-pd-tree>Family tree</button>
      <button class="btn btn-ghost sm" data-pd-ledger>House in the ledger</button>
      ${ev ? `<button class="btn btn-ghost sm" data-pd-event>Event dashboard</button>` : ''}
      ${can.rank() >= 2 && member(c.submitted_by) ? `<button class="btn btn-ghost sm" data-pd-member>Who submitted it</button>` : ''}
    </div>
    ${reviewable && c.status === 'submitted' ? `<div class="form-grid" style="margin-top:16px;padding-top:14px;border-top:1px solid var(--line)">
      ${c.currency !== 'ZAR' ? `<label class="field"><span>Exchange rate (ZAR per ${c.currency})</span><input name="fx" type="number" step="0.0001" value="${Number(c.fx_to_zar).toFixed(4)}"><small>Adjust to the rate actually received, if needed.</small></label>` : ''}
      <label class="field ${c.currency !== 'ZAR' ? '' : 'full'}"><span>Note (required to reject)</span><input name="note" placeholder="e.g. Matches bank statement"></label></div>` : ''}
    ${ownBlocked ? '<div class="banner info" style="margin-top:14px">You submitted this payment, so another administrator must confirm it (four-eyes rule).</div>' : ''}
    <div class="modal-actions">
      ${can.withdraw(c) ? '<button class="btn btn-danger sm" data-del style="margin-right:auto">Withdraw</button>' : ''}
      ${can.editContribution(c) ? '<button class="btn btn-ghost" data-edit>Edit</button>' : ''}
      ${can.clan() && c.status !== 'submitted' && ev.status !== 'sealed' ? '<button class="btn btn-ghost" data-reopen>Reopen</button>' : ''}
      <button class="btn btn-ghost" data-x>Close</button>
      ${reviewable && c.status === 'submitted' ? '<button class="btn btn-danger" data-reject>Reject</button><button class="btn btn-ok" data-confirm>✓ Confirm payment</button>' : ''}
    </div>`, { wide: true });
  const fx = () => { const v = m.querySelector('[name=fx]')?.value; return v ? Number(v) : null; };
  const note = () => m.querySelector('[name=note]')?.value.trim() || '';
  m.querySelector('[data-x]').onclick = () => closeModal(m);
  m.querySelector('[data-pd-tree]')?.addEventListener('click', () => { closeModal(m); openHouseTree(c.child_house_id); });
  m.querySelector('[data-pd-ledger]')?.addEventListener('click', () => { closeModal(m); setEvent(c.event_id); jumpToHouse(c.child_house_id); });
  m.querySelector('[data-pd-event]')?.addEventListener('click', () => { closeModal(m); setEvent(c.event_id); go('dashboard'); });
  m.querySelector('[data-pd-member]')?.addEventListener('click', () => { closeModal(m); memberModal(c.submitted_by); });
  m.querySelector('[data-edit]')?.addEventListener('click', () => { closeModal(m); paymentForm(c); });
  m.querySelector('[data-del]')?.addEventListener('click', async () => { if (await confirmBox('Withdraw this payment?', 'It will be removed from the ledger. This is recorded in the audit trail.', 'Withdraw', true)) { closeModal(m); act(() => S.api.deleteContribution(c.id), 'Payment withdrawn.'); } });
  m.querySelector('[data-reopen]')?.addEventListener('click', async () => { const why = await confirmBox('Reopen this payment?', 'It returns to "awaiting confirmation" so it can be corrected and reviewed again.', 'Reopen', false, 'Reason'); if (why) { closeModal(m); act(() => S.api.reviewContribution(c.id, 'submitted', why), 'Payment reopened.'); } });
  m.querySelector('[data-reject]')?.addEventListener('click', async () => { if (!note()) return toast('Add a note explaining why it is rejected.', true); closeModal(m); act(() => S.api.reviewContribution(c.id, 'rejected', note(), fx()), 'Payment rejected.'); });
  m.querySelector('[data-confirm]')?.addEventListener('click', async (e) => { closeModal(m); await confirmPayment(c.id, note(), fx(), e); });
}
async function confirmPayment(id, note, fx, e) {
  const c = D().contributions.find(x => x.id === id);
  const before = eventMetrics(c.event_id);
  const ok = await act(() => S.api.reviewContribution(id, 'confirmed', note || null, fx || null), 'Payment confirmed ✓');
  if (!ok) return;
  if (e) Burst.at(e.clientX || innerWidth / 2, e.clientY || innerHeight / 2, 36);
  const after = eventMetrics(c.event_id);
  const gb = before.grands.find(g => g.houses.some(h => h.id === c.child_house_id)), ga = after.grands.find(g => g.id === gb?.id);
  if (ga?.complete && !gb.complete) { Burst.big(); toast(`🎉 ${ga.name} Grand House is fully settled!`); }
  if (after.pct >= 100 && before.pct < 100) { Burst.big(10); toast('🏆 Clan target reached, 100% collected!'); }
}

// ---------------- Confirmations view ----------------
VIEW_RENDER.confirm = (el) => {
  const scopeLabel = S.me.role === 'country_admin' ? `${flag(S.me.admin_region)} ${esc(region(S.me.admin_region).name)}` : 'All countries';
  const inScope = D().contributions.filter(c => can.reviewScope(c));
  const tab = S.confirmTab;
  const rf = S.confirmRegion || 'ALL';
  let rows = tab === 'queue' ? inScope.filter(c => c.status === 'submitted' && eventById(c.event_id)?.status !== 'sealed')
    : tab === 'reviewed' ? inScope.filter(c => c.status !== 'submitted').sort((a, b) => new Date(b.reviewed_at || 0) - new Date(a.reviewed_at || 0)).slice(0, 200)
      : inScope;
  if (rf !== 'ALL') rows = rows.filter(c => c.region_code === rf);
  if (tab === 'queue') rows.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  const queueN = inScope.filter(c => c.status === 'submitted' && eventById(c.event_id)?.status !== 'sealed').length;
  el.innerHTML = `
  <div class="view-head">
    <div><div class="eyebrow">Your scope · ${scopeLabel}</div><h1 class="h-display">Confirm Payments</h1>
      <p class="sub">Check each payment against your bank, mobile-money or remittance statement before confirming. Only confirmed payments count towards totals. You cannot confirm a payment you submitted yourself${S.me.role === 'super_user' ? ' (the Super User is exempt)' : ''}.</p></div>
  </div>
  <div class="toolbar">
    <div class="seg"><button class="${tab === 'queue' ? 'on' : ''}" onclick="S.confirmTab='queue';renderView()">Awaiting<em>${queueN}</em></button><button class="${tab === 'reviewed' ? 'on' : ''}" onclick="S.confirmTab='reviewed';renderView()">Recently reviewed</button><button class="${tab === 'all' ? 'on' : ''}" onclick="S.confirmTab='all';renderView()">All in scope</button></div>
    ${S.me.role !== 'country_admin' ? `<div class="seg"><button class="${rf === 'ALL' ? 'on' : ''}" onclick="S.confirmRegion='ALL';renderView()">All</button>${D().regions.map(r => `<button class="${rf === r.code ? 'on' : ''}" onclick="S.confirmRegion='${r.code}';renderView()">${flag(r.code)} ${esc(r.code)}</button>`).join('')}</div>` : ''}
  </div>
  ${rows.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Payer</th><th>House</th><th>Event</th><th>From</th><th>Method / Ref</th><th style="text-align:right">Amount</th><th>Status</th><th></th></tr></thead><tbody>
    ${rows.map(c => { const r = region(c.region_code); const mine = c.submitted_by === S.me.id && S.me.role !== 'super_user'; return `<tr class="click" onclick="if(!event.target.closest('button'))paymentDetail('${c.id}')">
      <td><div class="person-cell">${memberAvatar(c.submitted_by, 'sm')}<div><b>${esc(c.payer_name)}</b><div class="t-muted" style="font-size:11px">by ${esc(memberName(c.submitted_by))} · ${timeAgo(c.created_at)}</div></div></div></td>
      <td>${esc(house(c.child_house_id)?.name || '')}<div class="t-muted" style="font-size:11px">${esc(grandOf(c.child_house_id)?.name || '')}</div></td>
      <td style="max-width:180px"><span style="font-size:12px">${esc(eventById(c.event_id)?.title || '')}</span></td>
      <td>${flag(r.code)} ${esc(r.code)}</td>
      <td>${esc(c.method || '-')}<div class="t-muted mono" style="font-size:10.5px">${esc(c.reference || '')} · ${fmtDate(c.paid_on)}</div></td>
      <td style="text-align:right" class="mono"><b>${fmtIn(c.amount, c.currency)}</b>${c.currency !== 'ZAR' ? `<div class="t-muted" style="font-size:10.5px">≈ ${fmtIn(c.amount_zar, 'ZAR')}</div>` : ''}</td>
      <td>${statusChip(c.status)}${c.proof_url ? ' <span class="chip ghost">📎 proof</span>' : ''}</td>
      <td style="white-space:nowrap">${c.status === 'submitted' && eventById(c.event_id)?.status !== 'sealed' ? (mine ? '<span class="t-muted" style="font-size:11px">needs another admin</span>' : `<button class="btn btn-ok xs" onclick="confirmPayment('${c.id}',null,null,event)">✓ Confirm</button> <button class="btn btn-ghost xs" onclick="paymentDetail('${c.id}')">Review</button>`) : ''}</td>
    </tr>`; }).join('')}</tbody></table></div>`
    : `<div class="card pad"><div class="empty">${tab === 'queue' ? '✓ Nothing awaiting your confirmation. Well done!' : 'No payments here yet.'}</div></div>`}`;
};
