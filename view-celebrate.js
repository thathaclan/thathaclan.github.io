/* BIRTHDAYS & REMEMBRANCE, celebrate the living, honour those who have gone before us, together */
'use strict';

const OCC = {
  birthday:          { icon: '🎂', label: 'Birthday', cls: 'joy' },
  birth_remembrance: { icon: '🤍', label: 'Remembering their birthday', cls: 'calm' },
  remembrance:       { icon: '🕯️', label: 'Day of remembrance', cls: 'calm' },
  burial:            { icon: '🌿', label: 'Laid to rest', cls: 'calm' }
};
const yrs = (n) => `${n} year${n === 1 ? '' : 's'}`;
const ordinal = (n) => n + ([, 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] || 'th');
function occLine(d) {
  return { birthday: `turns ${d.years}`, birth_remembrance: `would have turned ${d.years}`, remembrance: `${yrs(d.years)} since passing`, burial: `laid to rest ${yrs(d.years)} ago` }[d.kind];
}
const portalURL = () => D().settings?.portal_url || 'https://thathaclan.github.io/';
const dayLabel = (date) => date.toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long' });

// Every birthday / remembrance / burial anniversary within `days` (29 Feb is marked on 28 Feb in other years)
function familyDates(days = 30, from = new Date()) {
  const out = [], start = new Date(from); start.setHours(0, 0, 0, 0);
  const next = (iso) => {
    const [y, mo, da] = iso.split('-').map(Number);
    const at = (yr) => { const leap = new Date(yr, 1, 29).getMonth() === 1; return new Date(yr, mo - 1, mo === 2 && da === 29 && !leap ? 28 : da); };
    let n = at(start.getFullYear()); if (n < start) n = at(start.getFullYear() + 1);
    return { n, years: n.getFullYear() - y };
  };
  const add = (kind, p, iso) => { if (!iso) return; const { n, years } = next(iso); const inDays = Math.round((n - start) / 864e5); if (inDays <= days && years >= 1) out.push({ kind, p, date: n, inDays, years }); };
  D().people.forEach(p => {
    if (!p.is_deceased) add('birthday', p, p.birth_date);
    else { add('birth_remembrance', p, p.birth_date); add('remembrance', p, p.death_date); add('burial', p, p.burial_date); }
  });
  return out.sort((a, b) => a.inDays - b.inDays || (a.kind === 'birthday' ? -1 : 1));
}
const whenText = (n) => n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`;

const tributesFor = (pid, occ, year) => (D().tributes || []).filter(t => t.person_id === pid && t.occasion === occ && t.occ_year === year);
function tributeCounts(d) {
  const t = tributesFor(d.p.id, d.kind, d.date.getFullYear());
  return { wishes: t.filter(x => x.kind !== 'candle').length, candles: t.filter(x => x.kind === 'candle').length, all: t };
}

// ---------------- WhatsApp words ----------------
function inviteText(d) {
  const first = d.p.full_name.split(' ')[0], h = house(d.p.child_house_id)?.name, url = portalURL();
  const when = d.inDays === 0 ? 'Today' : d.inDays === 1 ? 'Tomorrow' : dayLabel(d.date);
  if (d.kind === 'birthday') return `🎂🎉 *${when} ${d.p.full_name} turns ${d.years}!*${h ? `\n_${h}_` : ''}\n\nLet's fill ${first}'s birthday wall with love 💛 Leave your wishes on the family portal:\n${url}\n\nOr reply here with your wishes for ${first} 🥳`;
  if (d.kind === 'remembrance') return `🕯️ *${when} we remember ${d.p.full_name}*\nwho passed away ${yrs(d.years)} ago.\n\nPlease light a candle and share a memory on the family portal, so the young ones know who ${first} was:\n${url}\n\n_Forever in our hearts._ 🤍`;
  if (d.kind === 'burial') return `🌿 *${when} marks ${yrs(d.years)} since ${d.p.full_name} was laid to rest*${d.p.resting_place ? ` at ${d.p.resting_place}` : ''}.\n\nLight a candle or share a memory on the family portal:\n${url}\n\n_Lala ngoxolo._ 🤍`;
  return `🤍 *${when} ${d.p.full_name} would have turned ${d.years}.*\n\nLet us remember ${first} with love, light a candle or share a favourite memory on the family portal:\n${url}`;
}
function personalWish(d) {
  const first = d.p.full_name.split(' ')[0];
  if (d.kind === 'birthday') return `🎂 Happy ${ordinal(d.years)} birthday, ${first}! Wishing you a blessed year full of joy, good health and love. From all of us in the Thatha Descendants family 💛`;
  return inviteText(d);
}
function weekText() {
  const list = familyDates(7);
  if (!list.length) return `🗓️ *This week in the family*\nNo birthdays or remembrance days this week.\n\nHelp us complete the calendar, add dates of birth for your house on the portal: ${portalURL()}`;
  return [`🗓️ *This week in the Thatha family*`, '', ...list.map(d => `${OCC[d.kind].icon} *${d.p.full_name}*, ${occLine(d)} · ${d.inDays === 0 ? '*today*' : dayLabel(d.date)}`), '', `Leave a wish or light a candle on the portal 💛`, portalURL()].join('\n');
}
function missingDatesText() {
  const miss = D().people.filter(p => !p.birth_date).length;
  return `📅 *Help complete our family calendar*\n\nWe want to celebrate every birthday and remember every loved one on their day, but ${miss} people in our family tree have no date of birth yet.\n\nPlease open your house's family tree on the portal and add the dates you know (birthdays, the day a loved one passed away, and the day they were laid to rest):\n${portalURL()}\n\nThank you, family! 🤝🏾`;
}

// ---------------- Page ----------------
VIEW_RENDER.celebrate = (el) => {
  const tab = S.celTab || 'upcoming';
  const today = familyDates(0), upcoming = familyDates(60).filter(d => d.inDays > 0);
  const missing = D().people.filter(p => !p.birth_date || (p.is_deceased && !p.death_date));
  const tabBtn = (id, label, n) => `<button class="${tab === id ? 'on' : ''}" onclick="S.celTab='${id}';renderView()">${label}${n != null ? `<em>${n}</em>` : ''}</button>`;
  el.innerHTML = `
  <div class="view-head">
    <div><div class="eyebrow">Celebrate · remember · together</div><h1 class="h-display">Birthdays &amp; Remembrance</h1>
      <p class="sub">Celebrate the living and honour those who have gone before us. Leave wishes, light a candle, share a memory, and bring the whole family in on WhatsApp.</p></div>
    <div class="head-actions">
      <button class="btn btn-gold shine" onclick="openWhatsApp(weekText())">Share this week</button>
      <button class="btn btn-ghost" onclick="openWhatsApp(missingDatesText())">Ask family to add dates</button>
    </div>
  </div>
  ${today.length ? `<div class="cel-today">${today.map(d => todayCard(d)).join('')}</div>`
    : `<div class="card pad cel-quiet"><span>🌤️</span><div><b>No birthdays or remembrance days today.</b><small>${upcoming[0] ? `Next: ${OCC[upcoming[0].kind].icon} ${esc(upcoming[0].p.full_name)}, ${occLine(upcoming[0])}, ${whenText(upcoming[0].inDays)}.` : 'Add dates of birth in the family tree to start the calendar.'}</small></div></div>`}
  <div class="toolbar" style="margin-top:20px">
    <div class="seg">${tabBtn('upcoming', 'Coming up', upcoming.length)}${tabBtn('calendar', 'Family calendar')}${tabBtn('memory', 'In loving memory', D().people.filter(p => p.is_deceased).length)}${tabBtn('missing', 'Missing dates', missing.length)}</div>
  </div>
  <div id="cel-body">${{ upcoming: () => upcomingHTML(upcoming), calendar: calendarHTML, memory: memoryHTML, missing: () => missingHTML(missing) }[tab]()}</div>`;
  hydrateImages(el);
  if (today.some(d => d.kind === 'birthday') && !S._celBurst && typeof Burst !== 'undefined') { S._celBurst = true; setTimeout(() => Burst.at(innerWidth / 2, 220, 46), 350); }
};

function todayCard(d) {
  const o = OCC[d.kind], c = tributeCounts(d), joy = d.kind === 'birthday';
  const mineCandle = c.all.some(t => t.kind === 'candle' && t.author_id === S.me.id);
  const key = `'${d.p.id}','${d.kind}',${d.date.getFullYear()}`;
  return `<div class="cel-card ${o.cls}">
    <div class="cel-glow"></div>
    <div class="cel-photo">${personAvatar(d.p)}<i>${o.icon}</i></div>
    <div class="cel-info">
      <div class="eyebrow">${joy ? 'Today is a birthday' : 'Today we remember'}</div>
      <h2>${esc(d.p.full_name)}</h2>
      <p>${joy ? `Turns <b>${d.years}</b> today` : esc(occLine(d)).replace(/^./, m => m.toUpperCase())}${house(d.p.child_house_id) ? ` · ${esc(house(d.p.child_house_id).name)}` : ''}</p>
      <div class="cel-counts">${joy ? `<span>💛 ${c.wishes} ${c.wishes === 1 ? 'wish' : 'wishes'}</span>` : `<span>🕯️ ${c.candles} ${c.candles === 1 ? 'candle' : 'candles'}</span><span>💬 ${c.wishes} ${c.wishes === 1 ? 'memory' : 'memories'}</span>`}</div>
      <div class="cel-actions">
        ${joy ? `<button class="btn btn-gold shine" onclick="tributeWall(${key})">🎉 Leave your wishes</button>`
              : `<button class="btn btn-gold" onclick="lightCandle(${key})" ${mineCandle ? 'disabled' : ''}>${mineCandle ? '🕯️ Your candle is lit' : '🕯️ Light a candle'}</button><button class="btn btn-ghost" onclick="tributeWall(${key})">Share a memory</button>`}
        <button class="btn btn-ok" onclick="openWhatsApp(inviteText(findOcc(${key})))">Invite family on WhatsApp</button>
        <button class="btn btn-ghost" onclick="memoriesModal('${d.p.id}')">📸 Memories${memoriesOf(d.p.id).length ? ` (${memoriesOf(d.p.id).length})` : ''}</button>
        ${joy ? `<button class="btn btn-ghost" onclick="celebrationCard(${key})">Birthday card</button>` : `<button class="btn btn-ghost" onclick="celebrationCard(${key})">Remembrance card</button>`}
      </div>
    </div>
  </div>`;
}
function personAvatar(p, cls = '') {
  return `<div class="pava ${cls}" ${p.photo_url ? `data-img="${esc(p.photo_url)}"` : ''}>${esc(initials(p.full_name || '?'))}</div>`;
}
function findOcc(pid, kind, year) {
  const p = person(pid); if (!p) return null;
  return familyDates(366).find(d => d.p.id === pid && d.kind === kind) || { kind, p, date: new Date(), inDays: 0, years: year - Number(String(kind === 'birthday' || kind === 'birth_remembrance' ? p.birth_date : kind === 'burial' ? p.burial_date : p.death_date).slice(0, 4)) };
}
function occRow(d) {
  const o = OCC[d.kind], c = tributeCounts(d), key = `'${d.p.id}','${d.kind}',${d.date.getFullYear()}`;
  return `<div class="cel-row ${o.cls}" onclick="if(!event.target.closest('button'))tributeWall(${key})">
    <div class="cel-date"><b>${d.date.getDate()}</b><span>${d.date.toLocaleDateString('en-ZA', { month: 'short' })}</span></div>
    ${personAvatar(d.p)}
    <div class="cel-row-txt"><b>${o.icon} ${esc(d.p.full_name)}</b><small>${esc(occLine(d))} · ${esc(house(d.p.child_house_id)?.name || '')} · <em>${whenText(d.inDays)}</em></small></div>
    <span class="cel-row-n">${d.kind === 'birthday' ? (c.wishes ? `💛 ${c.wishes}` : '') : (c.candles ? `🕯️ ${c.candles}` : '')}</span>
    <button class="btn btn-ghost xs" onclick="openWhatsApp(inviteText(findOcc(${key})))" title="Remind the family on WhatsApp">WhatsApp</button>
  </div>`;
}
function upcomingHTML(list) {
  if (!list.length) return `<div class="card pad"><div class="empty">Nothing in the next 60 days yet. Add dates of birth, passing and burial in the family tree.</div></div>`;
  const groups = [['This week', d => d.inDays <= 7], ['Later this month', d => d.inDays > 7 && d.inDays <= 30], ['Next 60 days', d => d.inDays > 30]];
  return groups.map(([t, f]) => { const g = list.filter(f); return g.length ? `<div class="section-title" style="margin:18px 0 10px"><span>${t}</span><em>${g.length}</em></div><div class="cel-list">${g.map(occRow).join('')}</div>` : ''; }).join('');
}
function calendarHTML() {
  const all = familyDates(366), now = new Date();
  const months = Array.from({ length: 12 }, (_, i) => new Date(now.getFullYear(), now.getMonth() + i, 1));
  return `<div class="cel-cal">${months.map(m => {
    const items = all.filter(d => d.date.getMonth() === m.getMonth() && d.date.getFullYear() === m.getFullYear());
    return `<div class="cel-month card pad"><div class="cel-month-h"><b>${m.toLocaleDateString('en-ZA', { month: 'long' })}</b><span>${m.getFullYear()}</span></div>
      ${items.length ? items.map(d => `<div class="cel-mi ${OCC[d.kind].cls}" onclick="tributeWall('${d.p.id}','${d.kind}',${d.date.getFullYear()})"><i>${d.date.getDate()}</i>${OCC[d.kind].icon} <span>${esc(d.p.full_name)}</span></div>`).join('') : '<div class="t-muted" style="font-size:12px">-</div>'}
    </div>`; }).join('')}</div>`;
}
function memoryHTML() {
  const dec = D().people.filter(p => p.is_deceased).sort((a, b) => String(b.death_date || '').localeCompare(String(a.death_date || '')));
  if (!dec.length) return `<div class="card pad"><div class="empty">No one has been recorded as passed away.</div></div>`;
  const yr = new Date().getFullYear();
  return `<div class="cel-memory">${dec.map(p => {
    const candles = (D().tributes || []).filter(t => t.person_id === p.id && t.kind === 'candle').length;
    const mems = (D().tributes || []).filter(t => t.person_id === p.id && t.kind !== 'candle').length;
    const age = p.birth_date && p.death_date ? Math.floor((new Date(p.death_date) - new Date(p.birth_date)) / 31557600000) : null;
    return `<div class="mem-card" onclick="tributeWall('${p.id}','remembrance',${yr})">
      ${personAvatar(p, 'lg')}
      <b>${esc(p.full_name)}</b>
      <span class="mem-years">${year(p.birth_date) || '?'} – ${year(p.death_date) || '?'}${age != null ? ` · ${age} years` : ''}</span>
      <div class="mem-dates">
        ${p.birth_date ? `<span><i>Born</i>${fmtDate(p.birth_date)}</span>` : ''}
        ${p.death_date ? `<span><i>Passed away</i>${fmtDate(p.death_date)}</span>` : ''}
        ${p.burial_date ? `<span><i>Laid to rest</i>${fmtDate(p.burial_date)}${p.resting_place ? ` · ${esc(p.resting_place)}` : ''}</span>` : p.resting_place ? `<span><i>Resting place</i>${esc(p.resting_place)}</span>` : ''}
      </div>
      <small>${esc(house(p.child_house_id)?.name || '')} · 🕯️ ${candles} · 💬 ${mems} · 📸 ${memoriesOf(p.id).length}</small>
      <button class="btn btn-ghost xs" onclick="event.stopPropagation();memoriesModal('${p.id}')">📸 Photos, videos &amp; voices</button>
    </div>`; }).join('')}</div>`;
}
function missingHTML(list) {
  if (!list.length) return `<div class="card pad"><div class="empty">🎉 Every person in the tree has their dates. Thank you, family!</div></div>`;
  const byH = {}; list.forEach(p => (byH[p.child_house_id] = byH[p.child_house_id] || []).push(p));
  return `<div class="card pad" style="margin-bottom:14px"><p style="margin:0;font-size:13.5px">These people have no date of birth${list.some(p => p.is_deceased) ? ' (or, for loved ones who have passed away, no date of passing)' : ''}. Tap a name to add it, or ask the family on WhatsApp.</p>
    <button class="btn btn-ok sm" style="margin-top:10px" onclick="openWhatsApp(missingDatesText())">Ask the family on WhatsApp</button></div>
    <div class="cel-missing">${Object.entries(byH).sort((a, b) => b[1].length - a[1].length).map(([hid, ps]) => `<div class="card pad"><div class="section-title"><span>${esc(house(hid)?.name || hid)}</span><em>${ps.length}</em></div>
      <div class="cel-chips">${ps.map(p => `<button class="chip ${can.editTree(hid) ? '' : 'ghost'}" onclick="${can.editTree(hid) ? `personForm(person('${p.id}'))` : `toast('Only members of this house and administrators can add dates.')`}">${p.is_deceased ? '🕯️ ' : ''}${esc(p.full_name)}</button>`).join('')}</div></div>`).join('')}</div>`;
}

// ---------------- Tribute wall ----------------
function tributeWall(pid, kind, yr) {
  const p = person(pid); if (!p) return;
  const d = findOcc(pid, kind, yr), o = OCC[kind];
  const joy = kind === 'birthday';
  const render = () => {
    const t = tributesFor(pid, kind, yr), candles = t.filter(x => x.kind === 'candle'), words = t.filter(x => x.kind !== 'candle');
    const mine = candles.some(x => x.author_id === S.me.id);
    return `<div class="modal-head"><h3>${o.icon} ${joy ? 'Birthday wall' : 'Remembrance wall'}</h3><button class="x" data-x>✕</button></div>
      <div class="tw-hero ${o.cls}">${personAvatar(p, 'lg')}<div><b>${esc(p.full_name)}</b><span>${esc(occLine(d))} · ${dayLabel(d.date)} ${yr}</span>
        ${!joy && (p.birth_date || p.death_date) ? `<small>${year(p.birth_date) || '?'} – ${year(p.death_date) || '?'}${p.resting_place ? ' · ' + esc(p.resting_place) : ''}</small>` : ''}</div></div>
      ${!joy ? `<div class="tw-candles">${candles.length ? candles.map(c => `<span class="tw-candle" title="${esc(member(c.author_id)?.full_name || 'Family')}"><i></i>${esc(firstNameOf(c.author_id))}</span>`).join('') : '<span class="t-muted" style="font-size:12.5px">No candles yet, be the first to light one.</span>'}</div>
        <button class="btn ${mine ? 'btn-ghost' : 'btn-gold'}" data-candle ${mine ? 'disabled' : ''} style="width:100%;margin-bottom:14px">${mine ? '🕯️ Your candle is lit, thank you' : `🕯️ Light a candle for ${esc(p.full_name.split(' ')[0])}`}</button>` : ''}
      <div class="tw-list">${words.length ? words.map(w => `<div class="tw-msg">${memberAvatar(w.author_id, 'sm')}<div><b>${esc(member(w.author_id)?.full_name || 'Family member')}</b><small>${timeAgo(w.created_at)}</small><p>${esc(w.message)}</p></div>
          ${w.author_id === S.me.id || can.rank() >= 4 ? `<button class="tw-del" data-del="${w.id}" title="Remove">✕</button>` : ''}</div>`).join('')
        : `<div class="t-muted" style="text-align:center;padding:14px 0;font-size:13px">${joy ? 'No wishes yet, start the celebration! 🎉' : 'No memories shared yet.'}</div>`}</div>
      <label class="field"><span>${joy ? 'Your birthday wish' : 'Share a memory or a prayer'}</span><textarea data-msg rows="3" maxlength="1200" placeholder="${joy ? `Happy birthday ${esc(p.full_name.split(' ')[0])}! …` : `I remember when ${esc(p.full_name.split(' ')[0])}…`}"></textarea></label>
      <div class="modal-actions">
        <button class="btn btn-ghost" onclick="memoriesModal('${pid}')">📸 Memories</button>
        <button class="btn btn-ok" data-wa>Invite family on WhatsApp</button>
        ${joy && d.inDays === 0 ? `<button class="btn btn-ghost" data-send>Send my wish on WhatsApp</button>` : ''}
        <button class="btn btn-gold" data-post>${joy ? 'Post my wish' : 'Share memory'}</button>
      </div>`;
  };
  const m = openModal(render(), { wide: true });
  const wire = () => {
    hydrateImages(m);
    m.querySelector('[data-x]').onclick = () => closeModal(m);
    m.querySelector('[data-wa]').onclick = () => openWhatsApp(inviteText(d));
    m.querySelector('[data-send]')?.addEventListener('click', () => openWhatsApp(personalWish(d)));
    m.querySelector('[data-candle]')?.addEventListener('click', async () => { if (await lightCandle(pid, kind, yr)) redraw(); });
    m.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (await act(() => S.api.deleteTribute(b.dataset.del), 'Removed.')) redraw(); });
    m.querySelector('[data-post]').onclick = async () => {
      const msg = m.querySelector('[data-msg]').value.trim(); if (!msg) return toast('Write a few words first.', true);
      const ok = await act(() => S.api.addTribute({ person_id: pid, occasion: kind, occ_year: yr, kind: joy ? 'wish' : 'memory', message: msg }), joy ? 'Your wish is on the wall 💛' : 'Thank you for sharing 🤍');
      if (ok) { if (joy) Burst.at(innerWidth / 2, innerHeight / 2, 24); redraw(); }
    };
  };
  const redraw = () => { const card = m.querySelector('.modal-card'); if (!card) return; card.innerHTML = render(); wire(); };
  wire();
}
const firstNameOf = (id) => (member(id)?.full_name || 'Family').split(' ')[0];
async function lightCandle(pid, kind, yr) {
  const ok = await act(() => S.api.addTribute({ person_id: pid, occasion: kind, occ_year: yr, kind: 'candle' }), '🕯️ Your candle is lit.');
  if (ok && S.view === 'celebrate' && !$('.modal')) renderView();
  return ok;
}

// ---------------- Shareable card (PNG) ----------------
async function celebrationCard(pid, kind, yr) {
  const d = findOcc(pid, kind, yr), p = d.p, joy = kind === 'birthday';
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, joy ? '#0E4F49' : '#0B1F1D'); bg.addColorStop(1, joy ? '#072826' : '#050F0E'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W / 2, 470, 40, W / 2, 470, 520); glow.addColorStop(0, joy ? 'rgba(244,169,30,.38)' : 'rgba(255,236,190,.18)'); glow.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = glow; g.fillRect(0, 0, W, H);
  if (joy) { for (let i = 0; i < 140; i++) { g.fillStyle = ['#F4A91E', '#FBC558', '#34D399', '#60A5FA', '#F472B6', '#fff'][i % 6]; g.globalAlpha = .55 + Math.random() * .4; g.save(); g.translate(Math.random() * W, Math.random() * H * .55); g.rotate(Math.random() * 3); g.fillRect(-7, -3, 14, 6); g.restore(); } g.globalAlpha = 1; }
  g.strokeStyle = 'rgba(244,169,30,.7)'; g.lineWidth = 4; g.strokeRect(40, 40, W - 80, H - 80);
  // photo or initials
  const cx = W / 2, cy = 470, r = 210;
  let drew = false;
  if (p.photo_url) try {
    const url = await resolveUrl(p.photo_url);
    const blob = await (await fetch(url)).blob(); const img = await createImageBitmap(blob);
    g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.clip(); const s = Math.max(2 * r / img.width, 2 * r / img.height); g.drawImage(img, cx - img.width * s / 2, cy - img.height * s / 2, img.width * s, img.height * s); g.restore(); drew = true;
  } catch (_) {}
  if (!drew) { g.fillStyle = '#F4A91E'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.fillStyle = '#072826'; g.font = 'bold 150px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(initials(p.full_name), cx, cy + 6); }
  g.lineWidth = 10; g.strokeStyle = '#FBC558'; g.beginPath(); g.arc(cx, cy, r + 8, 0, 7); g.stroke();
  if (!joy) g.filter = 'none';
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.fillStyle = '#FBC558'; g.font = '600 34px Georgia, serif'; g.fillText(joy ? 'HAPPY BIRTHDAY' : kind === 'burial' ? 'LAID TO REST, NEVER FORGOTTEN' : 'IN LOVING MEMORY', cx, 150);
  g.fillStyle = '#FFFFFF'; let fs = 78; g.font = `bold ${fs}px Georgia, serif`; while (g.measureText(p.full_name).width > W - 160 && fs > 40) { fs -= 4; g.font = `bold ${fs}px Georgia, serif`; } g.fillText(p.full_name, cx, 800);
  g.fillStyle = '#E8DDBF'; g.font = '40px Georgia, serif';
  g.fillText(joy ? `${ordinal(d.years)} birthday · ${dayLabel(d.date)}` : (p.birth_date || p.death_date) ? `${year(p.birth_date) || '?'} – ${year(p.death_date) || '?'}` : occLine(d), cx, 870);
  g.fillStyle = 'rgba(255,255,255,.85)'; g.font = 'italic 38px Georgia, serif';
  const line = joy ? 'Wishing you love, joy and many blessings.' : kind === 'remembrance' ? `${yrs(d.years)} since you left us, forever in our hearts.` : kind === 'burial' ? `${yrs(d.years)} since you were laid to rest. Lala ngoxolo.` : `You would have turned ${d.years} today. We remember you with love.`;
  wrapText(g, line, cx, 960, W - 220, 50);
  const t = tributeCounts(d);
  g.fillStyle = '#FBC558'; g.font = '600 30px Segoe UI, Arial, sans-serif';
  g.fillText(joy ? `💛 ${t.wishes} ${t.wishes === 1 ? 'wish' : 'wishes'} from the family` : `🕯️ ${t.candles} ${t.candles === 1 ? 'candle' : 'candles'} lit by the family`, cx, 1110);
  g.fillStyle = 'rgba(255,255,255,.6)'; g.font = '26px Segoe UI, Arial, sans-serif'; g.fillText('With love from the Thatha Descendants family · ' + portalURL().replace(/^https?:\/\//, '').replace(/\/$/, ''), cx, 1240);
  const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = `${p.full_name.replace(/\s+/g, '-')}-${joy ? 'birthday' : 'remembrance'}-${yr}.png`; a.click();
  toast('Card saved, share it in your WhatsApp groups.');
}
function wrapText(g, text, x, y, max, lh) {
  const words = text.split(' '); let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > max && line) { g.fillText(line, x, y); line = w; y += lh; } else line = t; }
  if (line) g.fillText(line, x, y);
}
