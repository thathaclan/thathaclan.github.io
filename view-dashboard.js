/* DASHBOARD */
'use strict';

VIEW_RENDER.dashboard = (el) => {
  const ev = currentEvent();
  // No collection running: the landing page shows the family itself
  if (!ev || (!D().events.some(e => e.status === 'open') && !S.evChosen)) return clanDashboard(el);
  const m = eventMetrics(ev.id);
  const mem = person(ev.in_memory_of);
  const approvedMembers = D().members.filter(x => x.status === 'approved').length;
  const pendingMembers = D().members.filter(x => x.status === 'pending').length;
  const myQueue = myReviewQueue().filter(c => c.event_id === ev.id);
  const exempt = D().exemptions.filter(x => x.event_id === ev.id);

  el.innerHTML = `
  <div class="view-head">
    <div>
      <div class="eyebrow">${ev.status === 'sealed' ? '🔒 Sealed event' : '<span class="live-dot"></span> Active · ' + esc(EVENT_KINDS[ev.kind] || ev.kind)} · ${fmtDate(new Date().toISOString(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
      <h1 class="h-display">${esc(ev.title)}</h1>
    </div>
    <div class="head-actions">
      ${eventPicker('Event')}
      ${can.submit(ev) ? `<button class="btn btn-gold shine" onclick="paymentForm()"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>Record my payment</button>` : ''}
      <button class="btn btn-ghost" onclick="go('reports')">Report &amp; Share</button>
    </div>
  </div>
  ${sealedBanner(ev)}
  <div class="grid-auto">
    ${eventInfographic(ev, m)}
    ${grandColumns(m)}
    ${howToPayCard(ev)}
    ${starSpotlight()}
    <div class="card spot pad c12 reveal" style="overflow:hidden">
      <div class="corner-glow"></div>
      <div class="flex items-center gap-5 flex-stack">
        <div class="logo-medallion"><img data-brand-logo src="logo.png" alt=""/></div>
        <div style="min-width:0">
          <div class="eyebrow">The Charles Thatha Ncube Clan</div>
          <p class="purpose">${esc(ev.purpose || '')}</p>
          ${mem ? `<div class="memory-line">🕯️ In loving memory of <b>${esc(mem.full_name)}</b> ${mem.birth_date || mem.death_date ? `<span class="mono">(${year(mem.birth_date) || '?'} – ${year(mem.death_date) || ''})</span>` : ''}</div>` : ''}
        </div>
      </div>
      <div class="event-meta">
        <div><span>Pledge per house</span><b class="mono t-gold">${fmt(m.pledge)}</b></div>
        <div><span>Due date</span><b>${fmtDate(ev.due_date)}</b></div>
        <div><span>Houses contributing</span><b class="mono">${m.counting}${m.exempt ? ` <small class="t-muted">(${m.exempt} exempt)</small>` : ''}</b></div>
        <div><span>Grand Houses complete</span><b class="mono">${m.grandDone}/${D().grand.length}</b></div>
      </div>
      ${exemptBanner(ev, { compact: true })}
    </div>

    <div class="c12 grid-auto kpi-row">
      ${kpi('confirm', 'Awaiting confirmation', m.pend.length, `${fmt(m.pendingAmt)} submitted`, can.countryAdmin() ? "go('confirm')" : "go('ledger')")}
      ${kpi('members', 'Registered members', approvedMembers, pendingMembers ? `${pendingMembers} awaiting approval` : 'all approved', can.rep() ? "go('members')" : '')}
      ${kpi('ok', 'Houses fully paid', `${m.full}/${m.counting}`, `${m.part} partial · ${m.await} awaiting`, "go('ledger')")}
      ${kpi('today', 'Confirmed today', fmt(m.today), 'since midnight', '')}
    </div>

    ${myHouseCard(ev, m)}
    ${announcementsCard()}

    <div class="card spot pad c12 reveal">
      <div class="section-title"><span>Contributions by Country</span><em>confirmed amounts, converted to ${S.cur} · click a country for its report</em></div>
      <div class="regions">${m.regions.map(r => regionCard(r, m)).join('')}</div>
      <div class="strip" style="margin-top:16px;height:10px">${m.regions.map((r, i) => `<div data-w="${m.collected ? (r.total / m.collected * 100).toFixed(2) : 0}" style="width:0;background:${['#F4A91E', '#60A5FA', '#34D399', '#A78BFA'][i % 4]}" title="${esc(r.name)}"></div>`).join('')}</div>
      <div class="legend" style="margin-top:8px">${m.regions.map((r, i) => `<i style="background:${['#F4A91E', '#60A5FA', '#34D399', '#A78BFA'][i % 4]}"></i>${esc(r.name)} <b>${m.collected ? Math.round(r.total / m.collected * 100) : 0}%</b>`).join('')}</div>
    </div>

    <div class="card spot pad c4 reveal">
      <div class="section-title"><span>Branch Composition</span><em>share of houses</em></div>
      <div class="comp-wrap"><svg id="comp-ring" viewBox="0 0 220 220">${compRing(m)}</svg><div class="gauge-center"><b id="comp-num">${m.totalHouses}</b><span id="comp-lbl">Houses</span></div></div>
      <div class="comp-legend">${m.grands.map(g => `<div onmouseenter="compFocus('${g.id}')" onmouseleave="compFocus(null)" onclick="jumpToLineage('${g.id}')"><span class="dot" style="background:${g.accent};color:${g.accent}"></span>${esc(g.name)}<b>${g.total}</b></div>`).join('')}</div>
    </div>
    <div class="card spot pad c8 reveal">
      <div class="section-title"><span>House Participation Mosaic</span>
        <div class="legend"><i class="lg-paid"></i>Full <b>${m.full}</b><i class="lg-part"></i>Partial <b>${m.part}</b><i class="lg-pend"></i>Outstanding <b>${m.pendingHouses}</b><i class="lg-exempt"></i>Exempt <b>${m.exempt}</b></div></div>
      <div class="mosaic">${mosaic(m)}</div>
      <div class="methods"><div class="section-title"><span style="font-size:10.5px;color:var(--gold-text)">Payment methods used</span><em>${Object.keys(m.methods).length} channels</em></div>
        <div style="margin-top:8px">${methodRows(m)}</div></div>
    </div>

    <div class="card spot pad c6 reveal"><div class="section-title"><span>Leading Grand Houses</span><em>by completion</em></div>${podium(m)}</div>
    <div class="card spot pad c6 reveal"><div class="section-title"><span>Recent Treasury Activity</span><em>live</em></div><div class="feed">${activityFeed(ev.id)}</div></div>
    ${familyDatesCard()}
    ${wallCard()}
    ${quickShareCard()}
  </div>`;
  countUpAll(el);
  $$('.tile', el).forEach(t => {
    t.onmouseenter = (e) => { const h = house(t.dataset.h); const b = m.byHouse[t.dataset.h]; showTip(`<b>${esc(h.name)}</b><br>${esc(grandOf(h.id)?.name || '')} · ${{ full: 'Paid in full', part: 'Partial', await: 'Awaiting confirmation', pending: 'Outstanding', exempt: 'Exempt' }[b.status]}<br><span class="mono">${fmt(b.confirmed)}</span>${b.pending ? ` · <span class="mono">+${fmt(b.pending)} pending</span>` : ''}`, e.clientX, e.clientY); };
    t.onmouseleave = hideTip; t.onclick = () => { hideTip(); jumpToHouse(t.dataset.h); };
  });
};

// Totals of the Grand Houses side by side, for every member. With an event: that event; without: everything given so far
function grandColumns(m) {
  const list = m ? m.grands : D().grand.map(g => ({ ...g, collected: confirmedAll().filter(c => grandOf(c.child_house_id)?.id === g.id).reduce((a, c) => a + Number(c.amount_zar), 0) }));
  const total = list.reduce((a, g) => a + g.collected, 0);
  return `<section class="card pad c12 gt-card">
    <div class="section-title"><span>Totals of the ${list.length} Grand Houses</span><em>${m ? esc(m.ev.title) : 'all events so far'} · confirmed payments</em></div>
    <div class="gt-cols" style="--n:${list.length}">${list.map(g => `<button class="gt-col" style="--acc:${g.accent}" onclick="${m ? `S.view==='ledger'?ledgerJump('${g.id}'):jumpToLineage('${g.id}')` : `go('lineage')`}">
      <span class="gt-name">${esc(g.name)}</span><b>${fmt(g.collected)}</b>
      ${m ? `<small>of ${fmt(g.target)}</small><i class="gt-bar"><i style="width:${g.pct}%"></i></i><small>${g.pct}% · ${g.paid} of ${g.counting} houses paid</small>` : ''}</button>`).join('')}</div>
    <div class="gt-total"><span>All ${list.length} Grand Houses together</span><b>${fmt(total)}</b></div></section>`;
}

function kpi(icon, label, value, sub, onclick) {
  const ic = { confirm: ICONS.confirm, members: ICONS.members, ok: '<path d="M20 6L9 17l-5-5"/>', today: '<path d="M12 8v4l3 2"/><circle cx="12" cy="12" r="9"/>' }[icon];
  return `<div class="card spot kpi c3 reveal ${onclick ? 'clickable' : ''}" ${onclick ? `onclick="${onclick}"` : ''}><div class="kpi-icon"><svg viewBox="0 0 24 24">${ic}</svg></div><div style="min-width:0"><span>${label}</span><b>${value}</b><small>${sub}</small></div></div>`;
}
function regionCard(r, m) {
  const share = m.collected ? Math.round(r.total / m.collected * 100) : 0;
  const C = 2 * Math.PI * 22;
  const native = Object.entries(r.native).map(([c, v]) => fmtIn(v, c)).join(' + ');
  return `<div class="region ${r.pending ? 'pending-mark' : ''}" data-pending="${r.pending} to confirm" onclick="S.reportRegion='${r.code}';go('reports')">
    <div class="rring"><svg viewBox="0 0 54 54"><circle cx="27" cy="27" r="22" fill="none" stroke="var(--track)" stroke-width="5"/><circle class="fg" cx="27" cy="27" r="22" fill="none" stroke="#F4A91E" stroke-width="5" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${C.toFixed(1)}" data-off="${(C - share / 100 * C).toFixed(1)}"/></svg><b>${share}%</b></div>
    <div class="flag">${flag(r.code,26)}</div><div class="rname">${esc(r.name)}</div>
    <div class="ramt" data-count="${r.total}" data-kind="money">${fmt(0)}</div>
    <div class="rmeta">${r.n} payment${r.n === 1 ? '' : 's'} · ${r.payers} payer${r.payers === 1 ? '' : 's'}</div>
    <div class="rmeta mono" style="font-size:10.5px">${native || '-'}</div>
    <div class="rbar"><i data-w="${share}"></i></div>
  </div>`;
}
function gauge(pct, label) {
  const C = 2 * Math.PI * 84;
  const ticks = Array.from({ length: 40 }, (_, i) => { const a = i / 40 * Math.PI * 2; const r1 = 100, r2 = i % 5 === 0 ? 93 : 96; return `<line x1="${110 + r1 * Math.cos(a)}" y1="${110 + r1 * Math.sin(a)}" x2="${110 + r2 * Math.cos(a)}" y2="${110 + r2 * Math.sin(a)}" stroke="rgba(244,169,30,${i % 5 === 0 ? .7 : .3})" stroke-width="1.2"/>`; }).join('');
  return `<div class="gauge-wrap"><svg viewBox="0 0 220 220"><defs><linearGradient id="gaugeGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE7A3"/><stop offset=".45" stop-color="#F4A91E"/><stop offset="1" stop-color="#B8730A"/></linearGradient><filter id="glow"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    ${ticks}<circle cx="110" cy="110" r="84" fill="none" stroke="var(--track)" stroke-width="14"/>
    <circle class="gauge-prog" cx="110" cy="110" r="84" fill="none" stroke="url(#gaugeGrad)" stroke-width="14" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${C.toFixed(1)}" data-off="${(C - pct / 100 * C).toFixed(1)}" transform="rotate(-90 110 110)" filter="url(#glow)"/>
    <circle cx="110" cy="110" r="66" fill="none" stroke="rgba(244,169,30,.4)" stroke-width="1" stroke-dasharray="3 5" class="spin-slow"/></svg>
    <div class="gauge-center"><b data-count="${pct}" data-kind="pct">0%</b><span>${label}</span></div></div>`;
}
function arcPath(cx, cy, r, a0, a1) {
  const p = (a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const [x0, y0] = p(a0), [x1, y1] = p(a1);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}
function compRing(m) {
  const total = Math.max(1, m.totalHouses), gap = .035; let a = -Math.PI / 2;
  let svg = `<circle cx="110" cy="110" r="88" fill="none" stroke="var(--track)" stroke-width="22"/>`;
  m.grands.forEach(g => {
    const span = g.total / total * Math.PI * 2; if (span <= gap) { a += span; return; }
    const s = a + gap / 2, e = a + span - gap / 2;
    svg += `<path d="${arcPath(110, 110, 88, s, e)}" fill="none" stroke="${g.accent}" stroke-opacity=".35" stroke-width="22" data-ls="${g.id}"/>`;
    if (g.pct > 0) svg += `<path d="${arcPath(110, 110, 88, s, Math.max(s + .001, s + (e - s) * g.pct / 100))}" fill="none" stroke="${g.accent}" stroke-width="22" data-ls="${g.id}" style="filter:drop-shadow(0 0 6px ${g.accent})"/>`;
    svg += `<path d="${arcPath(110, 110, 70, s, e)}" fill="none" stroke="#F4A91E" stroke-opacity=".5" stroke-width="2" data-ls="${g.id}"/>`;
    a += span;
  });
  return svg;
}
function compFocus(id) {
  const m = eventMetrics(S.ev); const g = m.grands.find(x => x.id === id);
  $$('#comp-ring path').forEach(p => { p.classList.toggle('hot', p.dataset.ls === id); p.style.opacity = !id || p.dataset.ls === id ? 1 : .3; });
  $('#comp-num').textContent = g ? g.pct + '%' : m.totalHouses;
  $('#comp-lbl').textContent = g ? `${g.name} · ${g.total} houses` : 'Houses';
}
function mosaic(m) {
  let i = 0;
  return D().grand.map(g => housesOf(g.id).map(h => {
    const b = m.byHouse[h.id];
    return `<div class="tile ${b.status === 'pending' ? '' : b.status}" style="--acc:${g.accent};animation-delay:${(i++) * 14}ms" data-h="${h.id}">${esc(h.name.replace(/\s*House$/i, '').slice(0, 2).toUpperCase())}</div>`;
  }).join('')).join('');
}
function methodRows(m) {
  const rows = Object.entries(m.methods).sort((a, b) => b[1].amt - a[1].amt).slice(0, 6);
  if (!rows.length) return '<div class="empty" style="padding:10px">Methods appear once payments are confirmed.</div>';
  const max = Math.max(...rows.map(r => r[1].amt));
  return rows.map(([k, v]) => `<div class="mrow"><span>${esc(k)}</span><div class="mt"><i data-w="${(v.amt / max * 100).toFixed(1)}"></i></div><b>${fmt(v.amt)}</b><small>×${v.n}</small></div>`).join('');
}
function podium(m) {
  const ranked = [...m.grands].sort((a, b) => b.pct - a.pct || b.collected - a.collected).slice(0, 3);
  if (!ranked.length) return '';
  const order = [ranked[1], ranked[0], ranked[2]].filter(Boolean);
  const top = Math.max(8, ranked[0].pct);
  return `<div class="podium">${order.map(g => {
    const rank = ranked.indexOf(g) + 1;
    const hgt = rank === 1 ? 150 : Math.max(56, Math.round(140 * Math.max(g.pct, 8) / top * (rank === 2 ? .82 : .66)));
    return `<div class="pod p${rank}" onclick="jumpToLineage('${g.id}')">${rank === 1 ? '<svg class="crown" viewBox="0 0 24 24" fill="currentColor"><path d="M3 18h18l-1.5-10-4.5 4-3-7-3 7-4.5-4z"/></svg>' : ''}
      <div class="pod-name" style="color:${g.accent}">${esc(g.name)}</div><div class="pod-pct">${g.pct}% · ${fmt(g.collected)}</div><div class="pod-block" data-h="${hgt}">${rank}</div></div>`;
  }).join('')}</div>`;
}
function activityFeed(eventId, limit = 30) {
  const items = [];
  D().contributions.filter(c => c.event_id === eventId).forEach(c => {
    items.push({ ts: c.created_at, dot: 'gold', text: `<b>${esc(c.payer_name)}</b> submitted for ${esc(house(c.child_house_id)?.name || '')}`, sub: `${flag(c.region_code)} ${esc(c.method || '')} · ${fmtIn(c.amount, c.currency)}`, amt: null });
    if (c.status === 'confirmed' && c.reviewed_at) items.push({ ts: c.reviewed_at, dot: 'ok', text: `Confirmed: ${esc(house(c.child_house_id)?.name || '')}`, sub: `by ${esc(memberName(c.reviewed_by))} · ${flag(c.region_code)} ${esc(region(c.region_code).name)}`, amt: c.amount_zar });
    if (c.status === 'rejected' && c.reviewed_at) items.push({ ts: c.reviewed_at, dot: 'bad', text: `Rejected: ${esc(c.payer_name)}`, sub: esc(c.review_note || ''), amt: null });
  });
  D().audit.filter(a => /^event\.(un)?sealed$/.test(a.action) && a.entity_id === eventId).forEach(a => items.push({ ts: a.at, dot: 'gold', text: a.action === 'event.sealed' ? '🔒 Event sealed' : '🔓 Event unsealed', sub: `${esc(a.actor_name)}${a.details?.reason ? ' · ' + esc(a.details.reason) : ''}`, amt: null }));
  items.sort((a, b) => new Date(b.ts) - new Date(a.ts));
  if (!items.length) return '<div class="empty">No contributions yet for this event.</div>';
  return items.slice(0, limit).map((a, i) => `<div class="act" style="animation-delay:${i * 25}ms"><span class="act-dot ${a.dot}"></span><div class="act-body">${a.text}<small>${a.sub} · ${timeAgo(a.ts)}</small></div>${a.amt != null ? `<div class="act-amt">+${fmt(a.amt)}</div>` : ''}</div>`).join('');
}
function myHouseCard(ev, m) {
  const h = house(S.me.child_house_id);
  if (!h) return `<div class="card pad c6 reveal"><div class="section-title"><span>My House</span></div><div class="empty">You are not linked to a Children House yet. Ask an administrator to set it.</div></div>`;
  const b = m.byHouse[h.id]; const g = grandOf(h.id);
  const mine = D().contributions.filter(c => c.event_id === ev.id && c.child_house_id === h.id);
  const pct = m.pledge ? Math.min(100, Math.round(b.confirmed / m.pledge * 100)) : 0;
  return `<div class="card spot pad c6 reveal">
    <div class="section-title"><span>My House · ${esc(h.name)}</span><em>${esc(g?.name || '')} Grand House</em></div>
    <div class="flex items-center gap-5" style="margin-top:14px">
      ${gaugeMini(pct, g?.accent)}
      <div style="flex:1;min-width:0">
        <div class="mono" style="font-size:22px;font-weight:800;color:var(--gold-text)">${fmt(b.confirmed)}</div>
        <div class="t-muted" style="font-size:12px">of ${fmt(m.pledge)} pledge ${b.exempt ? '· <b>exempt</b>' : ''}${b.pending ? ` · ${fmt(b.pending)} awaiting confirmation` : ''}</div>
        <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">
          ${can.submit(ev) ? `<button class="btn btn-gold sm" onclick="paymentForm({child_house_id:'${h.id}'})">Record payment</button>` : ''}
          <button class="btn btn-ghost sm" onclick="openHouseTree('${h.id}')">Our family tree</button>
        </div>
      </div>
    </div>
    <div class="pay-list" style="margin-top:12px">${mine.slice(0, 4).map(payRow).join('') || '<div class="t-muted" style="font-size:12px">No payments recorded for this event yet.</div>'}</div>
  </div>`;
}
function gaugeMini(pct, color = '#F4A91E') {
  const C = 2 * Math.PI * 34;
  return `<div style="position:relative;width:86px;height:86px;flex-shrink:0"><svg viewBox="0 0 80 80" style="width:100%;height:100%;transform:rotate(-90deg)"><circle cx="40" cy="40" r="34" fill="none" stroke="var(--track)" stroke-width="7"/><circle class="gauge-prog" cx="40" cy="40" r="34" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${C.toFixed(1)}" data-off="${(C - pct / 100 * C).toFixed(1)}" style="filter:drop-shadow(0 0 5px ${color})"/></svg><b class="mono" style="position:absolute;inset:0;display:grid;place-items:center;font-size:15px">${pct}%</b></div>`;
}
function announcementsCard() {
  const list = D().announcements.slice().sort((a, b) => (b.pinned - a.pinned) || new Date(b.created_at) - new Date(a.created_at)).slice(0, 4);
  return `<div class="card spot pad c6 reveal">
    <div class="section-title"><span>Family Notices</span>${can.announce() ? '<button class="btn btn-ghost xs" onclick="announcementForm()">+ Post notice</button>' : '<em>from administrators</em>'}</div>
    ${list.map(a => `<div class="ann ${a.pinned ? 'pinned' : ''}"><h4>${a.pinned ? '📌 ' : ''}${esc(a.title)}${can.announce() ? `<button class="linkish" style="margin-left:auto;font-size:11px" onclick="deleteAnnouncement('${a.id}')">remove</button>` : ''}</h4><p>${esc(a.body || '')}</p><small class="who-cell">${memberAvatar(a.created_by, 'xs')} ${esc(memberName(a.created_by))} · ${timeAgo(a.created_at)}</small></div>`).join('') || '<div class="empty">No notices yet.</div>'}
  </div>`;
}
function announcementForm() {
  const m = openModal(`<h3>Post a family notice</h3>
    <div class="space-y-3" style="margin-top:14px"><label class="field"><span>Title</span><input name="title" required></label>
    <label class="field"><span>Message</span><textarea name="body" rows="5"></textarea></label>
    <label class="toggle"><input type="checkbox" name="pinned"><span></span> Pin to the top</label></div>
    <div class="modal-actions"><button class="btn btn-ghost" data-x>Cancel</button><button class="btn btn-gold" data-ok>Post notice</button></div>`);
  m.querySelector('[data-x]').onclick = () => closeModal(m);
  m.querySelector('[data-ok]').onclick = async () => { const f = formData(m); if (!f.title) return toast('Add a title.', true); if (await act(() => S.api.saveAnnouncement(f), 'Notice posted.')) closeModal(m); };
}
async function deleteAnnouncement(id) { if (await confirmBox('Remove this notice?', 'It will no longer be shown to the family.', 'Remove', true)) act(() => S.api.deleteAnnouncement(id), 'Notice removed.'); }

// Birthdays and days of remembrance coming up, a doorway to the celebrations page
function familyDatesCard() {
  const list = familyDates(30).slice(0, 5);
  return `<div class="card spot pad c6 reveal"><div class="section-title"><span>Birthdays &amp; Remembrance</span><em>next 30 days</em></div>
    ${list.length ? `<div class="ov-dates">${list.map(d => { const c = tributeCounts(d), key = `'${d.p.id}','${d.kind}',${d.date.getFullYear()}`; return `<div class="ov-date ${OCC[d.kind].cls} ${d.inDays === 0 ? 'today' : ''}" onclick="if(!event.target.closest('button'))tributeWall(${key})"><i>${OCC[d.kind].icon}</i><span><b>${esc(d.p.full_name)}</b><small>${occLine(d)} · ${d.inDays === 0 ? '<b class="t-gold">today</b>' : whenText(d.inDays)}${d.kind === 'birthday' ? (c.wishes ? ` · 💛 ${c.wishes}` : '') : (c.candles ? ` · 🕯️ ${c.candles}` : '')}</small></span>
      <button class="btn ${d.inDays === 0 ? 'btn-gold' : 'btn-ghost'} xs" onclick="tributeWall(${key})">${d.kind === 'birthday' ? 'Wish' : 'Candle'}</button></div>`; }).join('')}</div>`
      : `<div class="empty" style="padding:18px 6px">No birthdays or remembrance days in the next 30 days.<br><small class="muted">Add dates of birth in the Family Tree to see them here.</small></div>`}
    <button class="btn btn-ghost sm" style="margin-top:12px" onclick="go('celebrate')">Open Birthdays &amp; Remembrance →</button>
  </div>`;
}
// One-tap WhatsApp updates from the dashboard
function quickShareCard() {
  const items = [['quick', '⚡', 'Quick status'], ['owing', '🔔', 'Reminder'], ['thanks', '🙏', 'Thank-you'], ['league', '🏆', 'Grand Houses']];
  return `<div class="card spot pad c6 reveal"><div class="section-title"><span>Share an Update</span><em>WhatsApp</em></div>
    <div class="qs-grid">${items.map(([id, ic, t]) => `<button class="qs" onclick="openWhatsApp(summaryText('${id}'))"><i>${ic}</i><b>${t}</b><small>Send on WhatsApp</small></button>`).join('')}</div>
    <button class="btn btn-ghost sm" style="margin-top:12px" onclick="S.reportTab='summaries';go('reports')">All summaries &amp; previews →</button>
  </div>`;
}

// Landing infographic: the current event at a glance
function eventInfographic(ev, m) {
  const dl = ev.due_date ? Math.ceil((new Date(ev.due_date + 'T23:59:59') - new Date()) / 864e5) : null;
  const span = ev.due_date && ev.start_date ? Math.max(1, Math.ceil((new Date(ev.due_date) - new Date(ev.start_date)) / 864e5)) : null;
  const timePct = span && dl != null ? Math.max(0, Math.min(100, Math.round((1 - Math.max(0, dl) / span) * 100))) : 0;
  const segs = [['full', 'Paid in full', m.full, '#34D399'], ['part', 'Partly paid', m.part, '#F4A91E'], ['await', 'Being confirmed', m.await, '#60A5FA'], ['pending', 'Not yet', m.pendingHouses - m.await, 'rgba(255,255,255,.18)'], ['exempt', 'Exempt', m.exempt, '#A78BFA']].filter(x => x[2] > 0);
  const tot = Math.max(1, segs.reduce((a, x) => a + x[2], 0));
  const rcol = ['#F4A91E', '#60A5FA', '#34D399', '#A78BFA', '#F472B6'];
  let acc = 0; const regStops = m.regions.filter(r => r.total > 0).map((r, i) => { const a = acc; acc += m.collected ? r.total / m.collected * 100 : 0; return `${rcol[i % 5]} ${a}% ${acc}%`; });
  return `<div class="card spot c12 reveal ig">
    <div class="ig-main">
      <div class="ig-ring" style="--p:${m.pct}"><div><b data-count="${m.pct}">0</b><i>%</i><small>of target</small></div></div>
      <div class="ig-money">
        <small>Confirmed so far</small>
        <b class="mono" data-count="${m.collected}" data-kind="money">${fmt(0)}</b>
        <span>of <b class="mono">${fmt(m.target)}</b> · ${m.counting} houses × ${fmt(m.pledge)}</span>
        ${m.pendingAmt ? `<span class="ig-pend">⏳ ${fmt(m.pendingAmt)} waiting to be confirmed</span>` : ''}
        <span class="ig-short">${m.shortfall > 0 ? `Still needed: <b class="mono">${fmt(m.shortfall)}</b>` : '🎉 Target reached, thank you, family!'}</span>
      </div>
    </div>
    <div class="ig-side">
      <div class="ig-tile ig-clock ${dl != null && dl < 0 ? 'late' : ''}">
        <small>${ev.status === 'sealed' ? 'Event closed' : 'Time left'}</small>
        <b>${ev.status === 'sealed' ? '🔒' : dl == null ? '-' : dl < 0 ? `${-dl}` : dl}</b>
        <span>${ev.status === 'sealed' ? 'Sealed ' + fmtDate(ev.sealed_at) : dl == null ? 'No due date set' : dl < 0 ? 'days overdue' : dl === 1 ? 'day to go' : 'days to go'}</span>
        ${span && ev.status !== 'sealed' ? `<div class="ig-time"><i style="width:${timePct}%"></i></div><em>Due ${fmtDate(ev.due_date)}</em>` : ''}
      </div>
      <div class="ig-tile ig-houses">
        <small>Houses · ${m.paidHouses} of ${m.counting} have given</small>
        <div class="ig-stack">${segs.map(x => `<i style="flex:${x[2]};background:${x[3]}" title="${x[1]}: ${x[2]}"></i>`).join('')}</div>
        <div class="ig-keys">${segs.map(x => `<span><i style="background:${x[3]}"></i>${x[1]} <b>${x[2]}</b></span>`).join('')}</div>
      </div>
      <div class="ig-tile ig-countries">
        <small>Where it came from</small>
        <div class="ig-cdonut" style="background:${regStops.length ? `conic-gradient(${regStops.join(',')})` : 'rgba(255,255,255,.08)'}"><span></span></div>
        <div class="ig-keys">${m.regions.filter(r => r.total > 0).map((r, i) => `<span><i style="background:${rcol[i % 5]}"></i>${esc(r.name)} <b>${pctOf(r.total, m.collected)}%</b></span>`).join('') || '<span class="t-muted">No confirmed payments yet</span>'}</div>
      </div>
    </div>
    <div class="ig-grands">${m.grands.map(g => `<div class="ig-g" onclick="jumpToLineage('${g.id}')" title="${esc(g.name)}: ${g.paid} of ${g.counting} houses">
      <div class="ig-gring" style="--p:${g.pct};--c:${g.accent || '#F4A91E'}"><b>${g.pct}%</b></div><span>${esc(g.name)}</span><small>${g.paid}/${g.counting}${g.complete ? ' ✓' : ''}</small></div>`).join('')}</div>
  </div>`;
}

// ---------------- Landing page when no event is open ----------------
function clanDashboard(el) {
  const mem = D().members.filter(x => x.status === 'approved'), waiting = D().members.filter(x => x.status === 'pending');
  const ppl = D().people, dec = ppl.filter(p => p.is_deceased), withDob = ppl.filter(p => p.birth_date).length;
  const hs = activeHouses(), houseMem = new Set(mem.map(x => x.child_house_id).filter(Boolean)), houseTree = new Set(ppl.map(p => p.child_house_id));
  const treePct = pctOf(withDob, ppl.length), reachPct = pctOf(houseMem.size, hs.length);
  const rcol = ['#F4A91E', '#60A5FA', '#34D399', '#A78BFA', '#F472B6'];
  const byReg = D().regions.map(r => ({ r, n: mem.filter(x => x.region_code === r.code).length })).filter(x => x.n);
  let acc = 0; const stops = byReg.map((x, i) => { const a0 = acc; acc += x.n / Math.max(1, mem.length) * 100; return `${rcol[i % 5]} ${a0}% ${acc}%`; });
  const evs = [...D().events].sort((a, b) => String(b.start_date).localeCompare(String(a.start_date)));
  const given = confirmedAll().reduce((a, c) => a + Number(c.amount_zar), 0);
  const today = familyDates(0), soon = familyDates(30);
  const recentPeople = [...ppl].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, 5);
  const recentMem = [...mem].sort((a, b) => String(b.approved_at || b.created_at).localeCompare(String(a.approved_at || a.created_at))).slice(0, 5);
  const myH = house(S.me.child_house_id);
  el.innerHTML = `
  <div class="view-head">
    <div><div class="eyebrow">Welcome, ${esc((S.me.full_name || '').split(' ')[0])} · ${fmtDate(today_iso(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
      <h1 class="h-display">The Thatha Family</h1>
      <p class="sub">${evs.length ? 'There is no open collection right now, here is how the family is doing.' : 'No collections have been opened yet, here is how the family is doing.'}</p></div>
    <div class="head-actions">
      ${can.manageEvents() ? '<button class="btn btn-gold shine" onclick="eventForm()">+ Open an event</button>' : ''}
      ${evs.length ? eventPicker('View an event') : ''}
    </div>
  </div>
  <div class="grid-auto">
    <div class="card spot c12 reveal ig">
      <div class="ig-main">
        <div class="ig-ring" style="--p:${reachPct}"><div><b data-count="${reachPct}">0</b><i>%</i><small>houses joined</small></div></div>
        <div class="ig-money">
          <small>Registered family members</small>
          <b data-count="${mem.length}">0</b>
          <span>from <b>${houseMem.size}</b> of ${hs.length} houses · ${byReg.length} ${byReg.length === 1 ? 'country' : 'countries'}</span>
          ${waiting.length ? `<span class="ig-pend">✋ ${waiting.length} waiting for approval${can.rep() ? `, <a onclick="S.membersTab='pending';go('members')" style="cursor:pointer;text-decoration:underline">review</a>` : ''}</span>` : ''}
          <span class="ig-short">${given ? `Given together so far: <b class="mono">${fmt(given)}</b> across ${evs.length} ${evs.length === 1 ? 'event' : 'events'}` : 'Together we stand, ready for whatever the family needs.'}</span>
        </div>
      </div>
      <div class="ig-side">
        <div class="ig-tile ig-clock"><small>Family tree</small><b>${ppl.length}</b><span>people recorded</span>
          <div class="ig-time"><i style="width:${treePct}%"></i></div><em>${treePct}% have a date of birth · ${houseTree.size}/${hs.length} houses started</em></div>
        <div class="ig-tile ig-houses"><small>Living &amp; in loving memory</small>
          <div class="ig-stack"><i style="flex:${ppl.length - dec.length || 0.001};background:#34D399"></i><i style="flex:${dec.length || 0.001};background:rgba(255,236,190,.5)"></i></div>
          <div class="ig-keys"><span><i style="background:#34D399"></i>Living <b>${ppl.length - dec.length}</b></span><span><i style="background:rgba(255,236,190,.5)"></i>In loving memory <b>${dec.length}</b></span><span><i style="background:#F4A91E"></i>Birthdays this month <b>${soon.filter(d => d.kind === 'birthday').length}</b></span></div></div>
        <div class="ig-tile ig-countries"><small>Where the family lives</small>
          <div class="ig-cdonut" style="background:${stops.length ? `conic-gradient(${stops.join(',')})` : 'rgba(255,255,255,.08)'}"><span></span></div>
          <div class="ig-keys">${byReg.map((x, i) => `<span><i style="background:${rcol[i % 5]}"></i>${esc(x.r.name)} <b>${x.n}</b></span>`).join('') || '<span class="t-muted">No members yet</span>'}</div></div>
      </div>
      <div class="ig-grands">${D().grand.map(g => { const gh = housesOf(g.id), n = gh.filter(h => houseMem.has(h.id)).length, pct = pctOf(n, gh.length);
        return `<div class="ig-g" onclick="grandHouseModal('${g.id}')" title="${esc(g.name)}: ${n} of ${gh.length} houses have registered members"><div class="ig-gring" style="--p:${pct};--c:${g.accent || '#F4A91E'}"><b>${pct}%</b></div><span>${esc(g.name)}</span><small>${n}/${gh.length} houses</small></div>`; }).join('')}</div>
    </div>

    ${grandColumns(null)}
    ${starSpotlight()}
    ${today.length ? `<div class="c12 cel-today reveal">${today.map(d => todayCard(d)).join('')}</div>` : ''}
    ${familyDatesCard()}
    ${wallCard()}
    ${announcementsCard()}

    <div class="card spot pad c6 reveal"><div class="section-title"><span>Past events</span><em>${evs.length}</em></div>
      ${evs.length ? `<div class="ov-rows">${evs.slice(0, 5).map(e => { const m = eventMetrics(e.id); return `<div class="ov-row" onclick="setEvent('${e.id}')"><div class="ov-row-h"><b>${e.status === 'sealed' ? '🔒 ' : ''}${esc(e.title)}</b><span class="mono">${m.pct}%</span></div><div class="ov-bar"><i style="width:${m.pct}%"></i></div><small>${fmtDate(e.start_date)} · ${fmt(m.collected)} of ${fmt(m.target)} · ${m.paidHouses}/${m.counting} houses</small></div>`; }).join('')}</div>
        <button class="btn btn-ghost sm" style="margin-top:12px" onclick="S.reportTab='overview';go('reports')">All events overview →</button>` : '<div class="empty">No events yet.</div>'}</div>

    <div class="card spot pad c6 reveal"><div class="section-title"><span>${myH ? esc(myH.name) : 'My house'}</span><em>${myH ? esc(grandOf(myH.id)?.name || '') : ''}</em></div>
      ${myH ? `<div class="ov-kpis" style="margin:12px 0 0;grid-template-columns:repeat(3,1fr)">
          <div class="ov-kpi"><small>Members</small><b>${mem.filter(x => x.child_house_id === myH.id).length}</b></div>
          <div class="ov-kpi"><small>In the tree</small><b>${ppl.filter(p => p.child_house_id === myH.id).length}</b></div>
          <div class="ov-kpi"><small>Given</small><b style="font-size:16px">${fmt(confirmedAll().filter(c => c.child_house_id === myH.id).reduce((a, c) => a + Number(c.amount_zar), 0))}</b></div></div>
        <div class="flex gap-2" style="margin-top:12px;flex-wrap:wrap"><button class="btn btn-ghost sm" onclick="openHouseTree('${myH.id}')">Open our family tree</button><button class="btn btn-ghost sm" onclick="openWhatsApp(summaryText('house',{house:'${myH.id}'}))">Share our statement</button></div>`
        : '<div class="empty">You are not linked to a Children House yet. Ask an administrator to set it.</div>'}</div>

    <div class="card spot pad c6 reveal"><div class="section-title"><span>Newest members</span><em>welcome!</em></div>
      <div class="ov-dates">${recentMem.map(x => `<div class="ov-date" onclick="${can.rep() ? `memberModal('${x.id}')` : ''}">${memberAvatar(x, 'sm')}<span><b>${esc(x.full_name)}</b><small>${esc(houseLabel(x.child_house_id))} · ${timeAgo(x.approved_at || x.created_at)}</small></span></div>`).join('') || '<div class="empty">No members yet.</div>'}</div></div>
    <div class="card spot pad c6 reveal"><div class="section-title"><span>Recently added to the tree</span><em>${houseTree.size} houses</em></div>
      <div class="ov-dates">${recentPeople.map(p => `<div class="ov-date" onclick="openHouseTree('${p.child_house_id}')"><div class="pava cel-mini" ${p.photo_url ? `data-img="${esc(p.photo_url)}"` : ''}>${esc(initials(p.full_name))}</div><span><b>${p.is_deceased ? '🕯️ ' : ''}${esc(p.full_name)}</b><small>${esc(house(p.child_house_id)?.name || '')}${p.created_at ? ' · ' + timeAgo(p.created_at) : ''}</small></span></div>`).join('') || '<div class="empty">No one recorded yet.</div>'}</div>
      <button class="btn btn-ghost sm" style="margin-top:12px" onclick="go('lineage')">Open the family tree →</button></div>
    ${quickShareCardClan()}
  </div>`;
  countUpAll(el); hydrateImages(el);
}
const today_iso = () => new Date().toISOString();
function quickShareCardClan() {
  const items = [['tree', '🌳', 'Family tree'], ['dates', '🎂', 'Birthdays'], ['events', '📚', 'All events'], ['mine', '🧾', 'My payments']];
  return `<div class="card spot pad c12 reveal"><div class="section-title"><span>Share with the family</span><em>WhatsApp</em></div>
    <div class="qs-grid" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr))">${items.map(([id, ic, t]) => `<button class="qs" onclick="openWhatsApp(summaryText('${id}'))"><i>${ic}</i><b>${t}</b><small>Send on WhatsApp</small></button>`).join('')}</div></div>`;
}
