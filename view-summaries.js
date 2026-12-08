/* REPORTS — Overview (all events, grand houses, monthly inflow, family tree) and WhatsApp summaries */
'use strict';

// ---------------- shared helpers ----------------
const WA_BAR = '━━━━━━━━━━━━━━━━━━';
const waBar = (pct, n = 10) => { const f = Math.max(0, Math.min(n, Math.round(pct / 100 * n))); return '▰'.repeat(f) + '▱'.repeat(n - f); };
const pctOf = (a, b) => b > 0 ? Math.min(100, Math.round(a / b * 100)) : 0;
const plural = (n, w, ws) => `${n} ${n === 1 ? w : (ws || w + 's')}`;
function copyOut(text, msg = 'Copied — paste it into WhatsApp.') {
  return (hasDesktop ? desktop.copyText(text) : navigator.clipboard.writeText(text)).then(() => toast(msg)).catch(() => toast('Could not copy to clipboard.', true));
}
function openWhatsApp(text) { window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener'); }
function downloadCSV(name, cols, rows) {
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [cols.map(q).join(','), ...rows.map(r => r.map(q).join(','))].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = name + '.csv'; a.click();
  toast('CSV downloaded — opens in Excel or Google Sheets.');
}
const confirmedAll = () => D().contributions.filter(c => c.status === 'confirmed');
const monthKey = (d) => String(d || '').slice(0, 7);
const localISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const monthLabel = (k) => new Date(k + '-01T00:00:00').toLocaleDateString('en-ZA', { month: 'short', year: '2-digit' });
const daysLeft = (d) => d ? Math.ceil((new Date(d + 'T23:59:59') - new Date()) / 864e5) : null;

// Upcoming birthdays and remembrance days (anniversaries of passing) within `days`
function familyDates(days = 30, from = new Date()) {
  const out = [], start = new Date(from); start.setHours(0, 0, 0, 0);
  const next = (iso) => { const d = new Date(iso + 'T00:00:00'); let n = new Date(start.getFullYear(), d.getMonth(), d.getDate()); if (n < start) n = new Date(start.getFullYear() + 1, d.getMonth(), d.getDate()); return n; };
  D().people.forEach(p => {
    if (p.birth_date && !p.is_deceased) { const n = next(p.birth_date); const inDays = Math.round((n - start) / 864e5); if (inDays <= days) out.push({ kind: 'birthday', p, date: n, inDays, years: n.getFullYear() - Number(p.birth_date.slice(0, 4)) }); }
    if (p.is_deceased && p.death_date) { const n = next(p.death_date); const inDays = Math.round((n - start) / 864e5); if (inDays <= days) out.push({ kind: 'memorial', p, date: n, inDays, years: n.getFullYear() - Number(p.death_date.slice(0, 4)) }); }
    if (p.is_deceased && p.birth_date) { const n = next(p.birth_date); const inDays = Math.round((n - start) / 864e5); if (inDays <= days) out.push({ kind: 'remember-birth', p, date: n, inDays, years: n.getFullYear() - Number(p.birth_date.slice(0, 4)) }); }
  });
  return out.sort((a, b) => a.inDays - b.inDays);
}
const whenText = (n) => n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`;

// ---------------- WhatsApp summaries ----------------
const SUMMARIES = [
  { id: 'quick', icon: '⚡', title: 'Quick status', desc: 'Three lines for the family group — where the current event stands.', need: 'event' },
  { id: 'owing', icon: '🔔', title: 'Friendly reminder', desc: 'Houses still to contribute, grouped by Grand House, with a warm nudge.', need: 'event' },
  { id: 'thanks', icon: '🙏', title: 'Thank-you roll', desc: 'Houses confirmed in the last 7 days — a public thank-you.', need: 'event' },
  { id: 'league', icon: '🏆', title: 'Grand House progress', desc: 'Every Grand House with a progress bar, best first.', need: 'event' },
  { id: 'country', icon: '🌍', title: 'By country', desc: 'Totals and number of payments per country.', need: 'event' },
  { id: 'events', icon: '📚', title: 'All events overview', desc: 'Every event: collected, target and status — the treasury at a glance.' },
  { id: 'month', icon: '🗓️', title: 'This month in review', desc: 'Money confirmed, new members and new names in the tree this month.' },
  { id: 'tree', icon: '🌳', title: 'Family tree summary', desc: 'People recorded, living, in loving memory and the largest houses.' },
  { id: 'dates', icon: '🎂', title: 'Birthdays & remembrance', desc: 'Birthdays and days of remembrance in the next 30 days.' },
  { id: 'house', icon: '🏠', title: 'House statement', desc: 'One house: what it has given for every event.', pick: 'house' },
  { id: 'mine', icon: '🧾', title: 'My contributions', desc: 'Your own payments across all events, with their status.' }
];

function summaryText(id, opt = {}) {
  const ev = currentEvent(), m = ev ? eventMetrics(ev.id) : null;
  const head = (t) => [`*${t}*`, `_Thatha Descendants · ${fmtDate(today())}_`, WA_BAR];
  const foot = ['', WA_BAR, '_Sent from the Thatha Descendants portal_'];
  if (SUMMARIES.find(s => s.id === id)?.need === 'event' && !ev) return 'No event selected yet.';
  switch (id) {
    case 'quick': {
      const dl = daysLeft(ev.due_date);
      return [`*${ev.title}* ${ev.status === 'sealed' ? '🔒' : ''}`.trim(),
        `💰 *${fmt(m.collected)}* of ${fmt(m.target)} · ${waBar(m.pct)} ${m.pct}%`,
        `🏠 ${m.paidHouses} of ${m.counting} houses have contributed${m.pend.length ? ` · ⏳ ${plural(m.pend.length, 'payment')} awaiting confirmation` : ''}`,
        dl != null && ev.status !== 'sealed' ? (dl >= 0 ? `📅 Due ${fmtDate(ev.due_date)} — ${plural(dl, 'day')} left` : `📅 Was due ${fmtDate(ev.due_date)}`) : ''].filter(Boolean).join('\n');
    }
    case 'owing': {
      const L = head(`🔔 Gentle reminder · ${ev.title}`);
      L.push(`Dear family, thank you to every house that has already contributed 🙏🏾`, `The houses below are still to send their *${fmt(m.pledge)}* contribution:`, '');
      let n = 0;
      m.grands.forEach(g => {
        const left = g.houses.filter(h => ['pending', 'await', 'part'].includes(m.byHouse[h.id].status));
        if (!left.length) return; n += left.length;
        L.push(`*${g.name}* (${g.paid}/${g.counting} done)`);
        left.forEach(h => { const b = m.byHouse[h.id]; L.push(`  ${b.status === 'part' ? '🟡' : b.status === 'await' ? '⏳' : '▫️'} ${h.name}${b.status === 'part' ? ` — ${fmt(Math.max(0, m.pledge - b.confirmed))} to go` : b.status === 'await' ? ' — payment being confirmed' : ''}`); });
        L.push('');
      });
      if (!n) L.push('🎉 Every house has contributed — thank you all!');
      if (ev.due_date) L.push(`📅 Please contribute by *${fmtDate(ev.due_date)}*.`);
      L.push('Record your payment in the portal or send proof to your house representative. Together we stand. 🤝🏾');
      return [...L, ...foot].join('\n');
    }
    case 'thanks': {
      const since = Date.now() - 7 * 864e5;
      const recent = m.conf.filter(c => new Date(c.reviewed_at || c.created_at).getTime() >= since);
      const L = head(`🙏🏾 Thank you · ${ev.title}`);
      if (!recent.length) L.push('No new contributions were confirmed in the last 7 days.');
      else {
        L.push('With gratitude to these houses for their contributions this week:', '');
        const byH = {}; recent.forEach(c => { byH[c.child_house_id] = (byH[c.child_house_id] || 0) + Number(c.amount_zar); });
        Object.entries(byH).sort((a, b) => b[1] - a[1]).forEach(([hid, amt]) => L.push(`✅ *${house(hid)?.name || hid}* (${grandOf(hid)?.name || ''}) — ${fmt(amt)}`));
        L.push('', `This week: *${fmt(recent.reduce((a, c) => a + Number(c.amount_zar), 0))}* · Total so far: *${fmt(m.collected)}* (${m.pct}%)`);
      }
      return [...L, ...foot].join('\n');
    }
    case 'league': {
      const L = head(`🏆 Grand House progress · ${ev.title}`);
      [...m.grands].sort((a, b) => b.pct - a.pct || b.collected - a.collected).forEach((g, i) => {
        L.push(`${['🥇', '🥈', '🥉'][i] || '▪️'} *${g.name}*${g.complete ? ' ✅' : ''}`, `   ${waBar(g.pct)} ${g.pct}% · ${g.paid}/${g.counting} houses · ${fmt(g.collected)}`);
      });
      L.push('', `*Clan total:* ${fmt(m.collected)} of ${fmt(m.target)} (${m.pct}%)`);
      return [...L, ...foot].join('\n');
    }
    case 'country': {
      const L = head(`🌍 By country · ${ev.title}`);
      [...m.regions].sort((a, b) => b.total - a.total).forEach(r => L.push(`${r.flag} *${r.name}*: ${fmt(r.total)} · ${plural(r.n, 'payment')}${r.payers ? ` · ${plural(r.payers, 'payer')}` : ''}`));
      L.push('', `*Total confirmed:* ${fmt(m.collected)} (${m.pct}% of target)`);
      return [...L, ...foot].join('\n');
    }
    case 'events': {
      const L = head('📚 All events overview');
      let all = 0;
      [...D().events].sort((a, b) => String(b.start_date).localeCompare(String(a.start_date))).forEach(e => {
        const em = eventMetrics(e.id); all += em.collected;
        L.push(`${e.status === 'sealed' ? '🔒' : e.status === 'open' ? '🟢' : '⚪'} *${e.title}* (${fmtDate(e.start_date, { month: 'short', year: 'numeric' })})`, `   ${fmt(em.collected)} of ${fmt(em.target)} · ${waBar(em.pct, 8)} ${em.pct}% · ${em.paidHouses}/${em.counting} houses`);
      });
      L.push('', `*Given across all events:* ${fmt(all)}`);
      return [...L, ...foot].join('\n');
    }
    case 'month': {
      const k = monthKey(today()), mName = new Date().toLocaleDateString('en-ZA', { month: 'long', year: 'numeric' });
      const conf = confirmedAll().filter(c => monthKey(c.reviewed_at || c.paid_on) === k);
      const newMem = D().members.filter(x => monthKey(x.created_at) === k && x.status === 'approved');
      const newPeople = D().people.filter(p => monthKey(p.created_at) === k);
      const L = head(`🗓️ ${mName} in review`);
      L.push(`💰 Confirmed this month: *${fmt(conf.reduce((a, c) => a + Number(c.amount_zar), 0))}* (${plural(conf.length, 'payment')})`);
      const byEv = {}; conf.forEach(c => { byEv[c.event_id] = (byEv[c.event_id] || 0) + Number(c.amount_zar); });
      Object.entries(byEv).forEach(([id, amt]) => L.push(`   • ${eventById(id)?.title || 'Event'}: ${fmt(amt)}`));
      L.push(`👥 New members welcomed: *${newMem.length}*${newMem.length ? ' — ' + newMem.slice(0, 8).map(x => x.full_name.split(' ')[0]).join(', ') + (newMem.length > 8 ? '…' : '') : ''}`);
      L.push(`🌳 Names added to the family tree: *${newPeople.length}*`);
      const dates = familyDates(30).filter(d => d.kind === 'birthday').length;
      if (dates) L.push(`🎂 Birthdays coming up in the next 30 days: *${dates}*`);
      return [...L, ...foot].join('\n');
    }
    case 'tree': {
      const ppl = D().people, dec = ppl.filter(p => p.is_deceased).length;
      const byH = {}; ppl.forEach(p => byH[p.child_house_id] = (byH[p.child_house_id] || 0) + 1);
      const L = head('🌳 Family tree summary');
      L.push(`👨‍👩‍👧‍👦 People recorded: *${ppl.length}*`, `💚 Living: *${ppl.length - dec}*`, `🕯️ In loving memory: *${dec}*`,
        `🏠 Houses with a tree started: *${Object.keys(byH).length}* of ${activeHouses().length}`, '', '*Largest family trees*');
      Object.entries(byH).sort((a, b) => b[1] - a[1]).slice(0, 5).forEach(([hid, n], i) => L.push(`${i + 1}. ${house(hid)?.name || hid} House — ${plural(n, 'person', 'people')}`));
      const empty = activeHouses().filter(h => !byH[h.id]);
      if (empty.length) L.push('', `_${plural(empty.length, 'house')} still to add their family — open Family Tree in the portal to start yours._`);
      return [...L, ...foot].join('\n');
    }
    case 'dates': {
      const list = familyDates(30);
      const L = head('🎂 Birthdays & remembrance · next 30 days');
      if (!list.length) L.push('No birthdays or remembrance days recorded for the next 30 days.');
      list.forEach(d => {
        const hn = house(d.p.child_house_id)?.name;
        if (d.kind === 'birthday') L.push(`🎂 *${d.p.full_name}* turns ${d.years} — ${fmtDate(localISO(d.date), { day: 'numeric', month: 'short' })} (${whenText(d.inDays)})${hn ? ` · ${hn} House` : ''}`);
        else if (d.kind === 'memorial') L.push(`🕯️ Remembering *${d.p.full_name}* — passed away ${plural(d.years, 'year')} ago on ${fmtDate(localISO(d.date), { day: 'numeric', month: 'short' })} (${whenText(d.inDays)})`);
        else L.push(`🤍 *${d.p.full_name}* would have turned ${d.years} — ${fmtDate(localISO(d.date), { day: 'numeric', month: 'short' })} (${whenText(d.inDays)})`);
      });
      return [...L, ...foot].join('\n');
    }
    case 'house': {
      const hid = opt.house || S.me?.child_house_id || activeHouses()[0]?.id, h = house(hid);
      if (!h) return 'Choose a house first.';
      const L = head(`🏠 ${h.name} House statement`);
      L.push(`_${grandOf(hid)?.name || ''}_`, '');
      let tot = 0;
      [...D().events].sort((a, b) => String(b.start_date).localeCompare(String(a.start_date))).forEach(e => {
        const em = eventMetrics(e.id), b = em.byHouse[hid]; if (!b) return; tot += b.confirmed;
        const icon = { full: '✅', part: '🟡', exempt: '➖', await: '⏳', pending: '▫️' }[b.status];
        L.push(`${icon} *${e.title}*: ${fmt(b.confirmed)} of ${fmt(em.pledge)}${b.exempt ? ' (exempt)' : ''}${b.pending ? ` · ${fmt(b.pending)} awaiting confirmation` : ''}`);
      });
      L.push('', `*Total given by the house:* ${fmt(tot)}`);
      return [...L, ...foot].join('\n');
    }
    case 'mine': {
      const mine = D().contributions.filter(c => c.submitted_by === S.me?.id).sort((a, b) => String(b.paid_on).localeCompare(String(a.paid_on)));
      const L = head(`🧾 Contributions by ${S.me?.full_name || 'me'}`);
      if (!mine.length) L.push('No payments recorded yet.');
      mine.forEach(c => L.push(`${{ confirmed: '✅', submitted: '⏳', rejected: '❌' }[c.status] || '▫️'} ${fmtDate(c.paid_on)} · *${fmt(c.amount_zar)}* · ${eventById(c.event_id)?.title || ''} · ${house(c.child_house_id)?.name || ''}${c.reference ? ` · ref ${c.reference}` : ''}`));
      const conf = mine.filter(c => c.status === 'confirmed').reduce((a, c) => a + Number(c.amount_zar), 0);
      if (mine.length) L.push('', `*Confirmed total:* ${fmt(conf)}`);
      return [...L, ...foot].join('\n');
    }
  }
  return '';
}

function renderSummariesView(el) {
  const sel = S.sumSel || 'quick', meta = SUMMARIES.find(s => s.id === sel) || SUMMARIES[0];
  const hOpt = S.sumHouse || S.me?.child_house_id || activeHouses()[0]?.id;
  el.innerHTML = `
  <div class="view-head">
    <div><div class="eyebrow">Ready-to-send messages</div><h1 class="h-display">WhatsApp Summaries</h1>
      <p class="sub">Short, tidy reports written for WhatsApp. Pick one, check the preview, then copy it or send it straight to a chat.</p></div>
    <div class="head-actions">${reportTabs()}${eventPicker('Event')}</div>
  </div>
  <div class="sum-layout">
    <div class="sum-list">${SUMMARIES.map(s => `<button class="sum-item ${s.id === sel ? 'on' : ''}" onclick="S.sumSel='${s.id}';renderView()"><i>${s.icon}</i><span><b>${esc(s.title)}</b><small>${esc(s.desc)}</small></span></button>`).join('')}</div>
    <div class="card pad sum-preview">
      <div class="sum-top"><div><div class="eyebrow">${meta.icon} ${esc(meta.title)}</div><p class="muted" style="font-size:12.5px;margin-top:4px">${esc(meta.desc)}</p></div>
        ${meta.pick === 'house' ? `<label class="field" style="min-width:200px;margin:0"><span>House</span><select onchange="S.sumHouse=this.value;renderView()">${D().grand.map(g => `<optgroup label="${esc(g.name)}">${housesOf(g.id).map(h => `<option value="${h.id}" ${h.id === hOpt ? 'selected' : ''}>${esc(h.name)}</option>`).join('')}</optgroup>`).join('')}</select></label>` : ''}</div>
      <div class="wa-phone"><div class="wa-bubble" id="sum-text"></div></div>
      <div class="sum-actions">
        <button class="btn btn-gold shine" onclick="openWhatsApp(document.getElementById('sum-text').dataset.raw)">Send on WhatsApp</button>
        <button class="btn btn-ok" onclick="copyOut(document.getElementById('sum-text').dataset.raw)">Copy text</button>
      </div>
    </div>
  </div>`;
  const raw = summaryText(sel, { house: hOpt });
  const box = $('#sum-text'); box.dataset.raw = raw; box.innerHTML = waFormat(raw);
}
// Shows WhatsApp *bold* and _italic_ the way the chat will
function waFormat(t) { return esc(t).replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/(^|[\s(])_([^_\n]+)_/g, '$1<i>$2</i>').replace(/\n/g, '<br>'); }

// ---------------- Overview (infographics across events) ----------------
function renderOverviewView(el) {
  const evs = [...D().events].sort((a, b) => String(a.start_date).localeCompare(String(b.start_date)));
  const metr = evs.map(e => ({ e, m: eventMetrics(e.id) }));
  const all = confirmedAll(), allTotal = all.reduce((a, c) => a + Number(c.amount_zar), 0);
  const target = metr.reduce((a, x) => a + x.m.target, 0);
  // monthly inflow, last 12 months
  const months = []; const d0 = new Date(); d0.setDate(1);
  for (let i = 11; i >= 0; i--) { const d = new Date(d0.getFullYear(), d0.getMonth() - i, 1); months.push(localISO(d).slice(0, 7)); }
  const byMonth = Object.fromEntries(months.map(k => [k, 0])); all.forEach(c => { const k = c.reviewed_at ? localISO(new Date(c.reviewed_at)).slice(0, 7) : monthKey(c.paid_on); if (k in byMonth) byMonth[k] += Number(c.amount_zar); });
  const maxM = Math.max(1, ...Object.values(byMonth));
  // grand houses across all events
  const gAll = D().grand.map(g => { let col = 0, tgt = 0; metr.forEach(({ m }) => { const gg = m.grands.find(x => x.id === g.id); if (gg) { col += gg.collected; tgt += gg.target; } }); return { g, col, tgt, pct: pctOf(col, tgt) }; }).sort((a, b) => b.pct - a.pct);
  // houses: most reliable (events contributed)
  const hs = activeHouses().map(h => { let n = 0, c = 0, tot = 0; metr.forEach(({ m }) => { const b = m.byHouse[h.id]; if (b && !b.exempt) { c++; if (['full', 'part'].includes(b.status)) n++; tot += b.confirmed; } }); return { h, n, c, tot, rate: pctOf(n, c) }; });
  const reliable = [...hs].sort((a, b) => b.rate - a.rate || b.tot - a.tot).slice(0, 8);
  const ppl = D().people, dec = ppl.filter(p => p.is_deceased).length;
  const mem = D().members, approved = mem.filter(x => x.status === 'approved').length;
  const methods = {}; all.forEach(c => { const k = c.method || 'Not specified'; methods[k] = (methods[k] || 0) + Number(c.amount_zar); });
  const regions = D().regions.map(r => ({ r, t: all.filter(c => c.region_code === r.code).reduce((a, c) => a + Number(c.amount_zar), 0) })).sort((a, b) => b.t - a.t);
  const maxR = Math.max(1, ...regions.map(x => x.t));
  const dates = familyDates(30).slice(0, 8);
  el.innerHTML = `
  <div class="view-head">
    <div><div class="eyebrow">The whole clan at a glance</div><h1 class="h-display">Overview</h1>
      <p class="sub">Every event, Grand House, country and month together. Confirmed payments only.</p></div>
    <div class="head-actions">${reportTabs()}<button class="btn btn-ghost sm" onclick="overviewCSV()">Events CSV</button><button class="btn btn-ghost sm" onclick="housesCSV()">Houses CSV</button><button class="btn btn-ok sm" onclick="S.reportTab='summaries';S.sumSel='events';renderView()">WhatsApp summary</button></div>
  </div>
  <div class="ov-kpis">
    <div class="ov-kpi"><small>Given across all events</small><b class="mono">${fmt(allTotal)}</b><span>${pctOf(allTotal, target)}% of all targets</span></div>
    <div class="ov-kpi"><small>Events</small><b>${evs.length}</b><span>${evs.filter(e => e.status === 'open').length} open · ${evs.filter(e => e.status === 'sealed').length} sealed</span></div>
    <div class="ov-kpi"><small>Payments confirmed</small><b>${all.length}</b><span>${new Set(all.map(c => c.payer_name)).size} different payers</span></div>
    <div class="ov-kpi"><small>Members</small><b>${approved}</b><span>${mem.length - approved} waiting or other</span></div>
    <div class="ov-kpi"><small>Family tree</small><b>${ppl.length}</b><span>${ppl.length - dec} living · ${dec} in memory</span></div>
  </div>
  <div class="ov-grid">
    <div class="card pad ov-wide"><div class="eyebrow">Money confirmed per month · last 12 months</div>
      <div class="ov-cols">${months.map(k => `<div class="ov-col" title="${monthLabel(k)}: ${fmt(byMonth[k])}"><em>${byMonth[k] ? fmt(byMonth[k]).replace(/\.\d\d$/, '') : ''}</em><i style="height:${Math.max(2, Math.round(byMonth[k] / maxM * 100))}%"></i><span>${monthLabel(k)}</span></div>`).join('')}</div></div>
    <div class="card pad"><div class="eyebrow">Events</div>
      <div class="ov-rows">${[...metr].reverse().map(({ e, m }) => `<div class="ov-row" onclick="pickEventGo('${e.id}')"><div class="ov-row-h"><b>${e.status === 'sealed' ? '🔒 ' : ''}${esc(e.title)}</b><span class="mono">${fmt(m.collected)} / ${fmt(m.target)}</span></div><div class="ov-bar"><i style="width:${m.pct}%"></i></div><small>${fmtDate(e.start_date)} · ${m.paidHouses}/${m.counting} houses · ${m.pct}%</small></div>`).join('') || '<div class="empty">No events yet.</div>'}</div></div>
    <div class="card pad"><div class="eyebrow">Grand Houses · all events</div>
      <div class="ov-rows">${gAll.map(x => `<div class="ov-row"><div class="ov-row-h"><b><i class="dot" style="background:${x.g.accent || 'var(--gold)'}"></i>${esc(x.g.name)}</b><span class="mono">${x.pct}%</span></div><div class="ov-bar"><i style="width:${x.pct}%;background:${x.g.accent || ''}"></i></div><small>${fmt(x.col)} of ${fmt(x.tgt)}</small></div>`).join('')}</div></div>
    <div class="card pad"><div class="eyebrow">By country · all events</div>
      <div class="ov-rows">${regions.map(x => `<div class="ov-row"><div class="ov-row-h"><b>${x.r.flag} ${esc(x.r.name)}</b><span class="mono">${fmt(x.t)}</span></div><div class="ov-bar"><i style="width:${Math.round(x.t / maxR * 100)}%"></i></div></div>`).join('')}</div>
      <div class="eyebrow" style="margin-top:18px">How families pay</div>
      <div class="ov-chips">${Object.entries(methods).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<span class="chip ghost">${esc(k)} · <b>${pctOf(v, allTotal)}%</b></span>`).join('') || '<span class="muted">No payments yet.</span>'}</div></div>
    <div class="card pad"><div class="eyebrow">Most faithful houses</div>
      <div class="ov-rows">${reliable.map((x, i) => `<div class="ov-row" onclick="openHouseTree('${x.h.id}')"><div class="ov-row-h"><b>${['🥇', '🥈', '🥉'][i] || '▪️'} ${esc(x.h.name)}</b><span class="mono">${x.n}/${x.c} events</span></div><div class="ov-bar"><i style="width:${x.rate}%"></i></div><small>${esc(grandOf(x.h.id)?.name || '')} · ${fmt(x.tot)} given</small></div>`).join('')}</div></div>
    <div class="card pad"><div class="eyebrow">🎂 Birthdays &amp; remembrance · next 30 days</div>
      <div class="ov-dates">${dates.map(d => `<div class="ov-date ${d.kind}"><i>${d.kind === 'birthday' ? '🎂' : d.kind === 'memorial' ? '🕯️' : '🤍'}</i><span><b>${esc(d.p.full_name)}</b><small>${d.kind === 'birthday' ? `turns ${d.years}` : d.kind === 'memorial' ? `${plural(d.years, 'year')} since passing` : `would have turned ${d.years}`} · ${fmtDate(localISO(d.date), { day: 'numeric', month: 'short' })} · ${whenText(d.inDays)}</small></span></div>`).join('') || '<div class="muted" style="font-size:13px">No dates recorded for the next 30 days. Add birth dates in the family tree to see them here.</div>'}</div>
      ${dates.length ? `<button class="btn btn-ghost sm" style="margin-top:12px" onclick="S.reportTab='summaries';S.sumSel='dates';renderView()">Share on WhatsApp</button>` : ''}</div>
  </div>`;
}
function pickEventGo(id) { S.ev = id; S.reportTab = 'money'; renderView(); }
function overviewCSV() {
  downloadCSV(`Thatha-Events-Overview-${today()}`, ['Event', 'Type', 'Start', 'Due', 'Status', 'Pledge per house', 'Target', 'Confirmed', '% of target', 'Houses contributed', 'Houses counting', 'Awaiting confirmation'],
    D().events.map(e => { const m = eventMetrics(e.id); return [e.title, e.kind, e.start_date, e.due_date, e.status, m.pledge, m.target, m.collected, m.pct, m.paidHouses, m.counting, m.pendingAmt]; }));
}
function housesCSV() {
  const evs = [...D().events].sort((a, b) => String(a.start_date).localeCompare(String(b.start_date)));
  const ms = evs.map(e => eventMetrics(e.id));
  downloadCSV(`Thatha-Houses-${today()}`, ['Grand House', 'Children House', 'People in tree', ...evs.map(e => e.title), 'Total given'],
    activeHouses().map(h => { const per = ms.map(m => m.byHouse[h.id]?.exempt ? 'exempt' : (m.byHouse[h.id]?.confirmed || 0)); return [grandOf(h.id)?.name, h.name, D().people.filter(p => p.child_house_id === h.id).length, ...per, ms.reduce((a, m) => a + (m.byHouse[h.id]?.confirmed || 0), 0)]; }));
}
function treeCSV() {
  downloadCSV(`Thatha-Family-Tree-${today()}`, ['Grand House', 'Children House', 'Full name', 'Gender', 'Parent', 'Date of birth', 'Place of birth', 'Passed away', 'Date of death', 'Resting place', 'House founder'],
    D().people.map(p => [grandOf(p.child_house_id)?.name, house(p.child_house_id)?.name, p.full_name, p.gender, person(p.parent_id)?.full_name, p.birth_date, p.birth_place, p.is_deceased ? 'yes' : '', p.death_date, p.resting_place, p.is_house_founder ? 'yes' : '']));
}
