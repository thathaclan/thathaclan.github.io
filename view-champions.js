/* STARS · RATINGS · ACTIVITY POINTS · GOALS · FAMILY CHAMPIONS · LIVE NOTIFICATIONS */
'use strict';

// Reasons on stars given before 2.10. New stars say what they are for (context, about) or carry the giver's own words (note).
const STAR_REASONS = {
  helpful: ['🙌🏾', 'Helpful'], generous: ['🎁', 'Generous'], kind: ['💛', 'Kind words'], organiser: ['📋', 'Great organiser'],
  in_touch: ['📞', 'Keeps in touch'], great_post: ['✍🏾', 'Great post'], faithful: ['🤝🏾', 'Always contributes'], wisdom: ['🦉', 'Wise counsel']
};
// Mirrors supabase/gamification.sql
const GOAL_LIST = [
  ['first_post', '✍🏾', 'First post', 'Share something on the family wall'], ['first_message', '💬', 'First hello', 'Send a private message'],
  ['close_5', '🤝🏾', 'Close to 5', 'Message 5 different family members'], ['close_15', '🫶🏾', 'Close to 15', 'Message 15 different family members'],
  ['stars_10', '⭐', '10 stars', 'Receive 10 stars of appreciation'], ['stars_50', '🌟', '50 stars', 'Receive 50 stars of appreciation'],
  ['rated_high', '🏅', 'Highly rated', 'Rated 4.5+ by 5 family members'], ['storyteller', '📖', 'Storyteller', 'Share 10 posts'],
  ['photographer', '📸', 'Photographer', 'Add 10 photos or videos'], ['remembrancer', '🕯️', 'Remembrancer', 'Leave 10 wishes, candles or memories'],
  ['giver', '🎁', 'Faithful giver', 'Contribute to 3 family events'], ['appreciator', '💛', 'Appreciator', 'Give stars of appreciation 10 times'],
  ['points_100', '🌱', 'Growing roots', 'Reach 100 points'], ['points_300', '🌿', 'Connector', 'Reach 300 points'], ['points_1000', '🌳', 'Family pillar', 'Reach 1,000 points']
];
const POINT_RULES = [['✍🏾', 'Post on the family wall', 5], ['💬', 'Comment on a post', 2], ['✉️', 'Send a private message (up to 50 a day)', 1], ['🎂', 'Birthday wish, candle or memory', 3], ['📸', 'Add a photo or video', 2], ['⭐', 'Each star you receive', 1], ['💛', 'Appreciate someone with stars', 1], ['🤝🏾', 'Each close family member (you have messaged)', 10], ['🎁', 'Contribute to a family event', 20]];

function scoreOf(id) {
  return (D().scores || []).find(s => s.member_id === id) || { member_id: id, points: 0, posts: 0, comments: 0, messages: 0, tributes: 0, media: 0, stars_received: 0, star_givers: 0, rating: null, stars_sent: 0, close_family: 0, events: 0 };
}
function levelOf(points) {
  return points >= 1000 ? { icon: '🌳', name: 'Family pillar', next: null, from: 1000 } : points >= 300 ? { icon: '🌿', name: 'Connector', next: 1000, from: 300 } : points >= 100 ? { icon: '🌱', name: 'Growing roots', next: 300, from: 100 } : { icon: '🌰', name: 'New seed', next: 100, from: 0 };
}
const starsText = (r) => r == null ? 'Not rated yet' : `${Number(r).toFixed(1)}`;
function ratingHTML(id, big) {
  const s = scoreOf(id), r = s.rating == null ? 0 : Number(s.rating);
  return `<span class="rating ${big ? 'big' : ''}" title="${s.star_givers} ${s.star_givers === 1 ? 'person has' : 'people have'} rated ${esc(memberName(id))}"><span class="rating-stars" style="--r:${r}"></span><b>${s.rating == null ? '–' : r.toFixed(1)}</b><small>(${s.star_givers})</small></span>`;
}
const goalsOf = (id) => new Set((D().achievements || []).filter(a => a.member_id === id).map(a => a.code));

// ---------------- What a star is for ----------------
// "Helpful" was already chosen whenever the old star window opened, so on its own it says nothing and is not shown.
// "Great post" and "Always contributes" are shown only when the person has posted or contributed. The rest the giver picked.
function oldReason(s) {
  const sc = scoreOf(s.receiver_id);
  if (s.about || s.context || !STAR_REASONS[s.reason] || s.reason === 'helpful') return null;
  if (s.reason === 'great_post' && !sc.posts) return null;
  if (s.reason === 'faithful' && !sc.events) return null;
  return STAR_REASONS[s.reason];
}
const oneLine = (t, n = 110) => { const x = String(t || '').replace(/\s+/g, ' ').trim(); return x.length > n ? x.slice(0, n - 1).trimEnd() + '…' : x; };
// The words of the post or comment a star is for, while they can still be read by the whole family
function starQuote(s) {
  const [k, id] = String(s.context || '').split(':');
  const c = k === 'comment' ? (D().comments || []).find(x => x.id === id) : null, p = (D().posts || []).find(x => x.id === (c ? c.post_id : k === 'post' ? id : ''));
  if (!p || (p.audience && p.audience !== 'ALL') || (!c && !['post', 'notice'].includes(p.kind))) return '';
  return oneLine((c || p).body);
}
const starFor = (s) => s.about ? 'For ' + (s.receiver_id === meId() ? s.about.replace(/\btheir\b/g, 'your') : s.about) : oldReason(s)?.[1] || '';
const starWhy = (s) => [starFor(s), s.note ? `“${s.note}”` : ''].filter(Boolean).join(' · ') || 'With appreciation';
// Wall posts about stars are worded from the star itself, so older ones no longer claim what nobody said.
// Only what is shown changes: the saved posts stay as they were, and a post its author edited keeps their words.
const OLD_STAR_RE = /^(⭐+ appreciated [^\n]+?) for being (?:helpful|generous|kind|a great organiser|someone who keeps in touch|a great storyteller|someone who always contributes|wise)(?=\n|$)/u;
function wordStarPosts() {
  const stars = new Map((D()?.stars || []).map(s => [s.id, s]));
  (D()?.posts || []).forEach(p => {
    if (p.kind !== 'activity' || !p.activity_ref?.startsWith('star:') || p.edited_at) return;
    const s = stars.get(p.activity_ref.slice(5));
    if (!s) { p.body = p.body.replace(OLD_STAR_RE, '$1'); return; }
    const q = s.about ? starQuote(s) : '', old = oldReason(s);
    p.body = `${'⭐'.repeat(s.stars)} appreciated ${memberName(s.receiver_id)}${s.about ? ' for ' + s.about : ''}${q ? `\n“${q}”` : ''}${old ? `\n${old[0]} ${old[1]}` : ''}${s.note ? `\n${q ? firstOf(s.giver_id) + ' says: ' : ''}“${s.note}”` : ''}`;
  });
}

// ---------------- Give stars ----------------
// Real things this person has done that a star can be for, newest first
function starMoments(id) {
  const out = [];
  (D().posts || []).filter(p => p.author_id === id && p.kind !== 'achievement' && !p.activity_ref?.startsWith('star:')).forEach(p => out.push(postMoment(p)));
  (D().comments || []).filter(c => c.author_id === id).forEach(c => out.push({ ctx: 'comment:' + c.id, i: '💬', t: 'Their comment', q: oneLine(c.body), at: c.created_at }));
  (D().achievements || []).filter(a => a.member_id === id).forEach(a => { const g = GOAL_LIST.find(x => x[0] === a.code); if (g) out.push({ ctx: 'goal:' + a.code, i: g[1], t: 'Family milestone: ' + g[2], q: '', at: a.achieved_at }); });
  return out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
}
function postMoment(p) {
  const x = p.kind === 'activity' ? activitySplit(p) : null, m = { ctx: 'post:' + p.id, at: p.created_at };
  if (p.kind === 'achievement') return { ...m, i: '🏆', t: 'Their family milestone', q: oneLine(p.body.split('!')[0]) };
  if (p.kind === 'activity') return { ...m, i: x?.icon || '⚡', t: x ? x.verb[0].toUpperCase() + x.verb.slice(1) : 'On the Family Wall', q: x ? '' : oneLine(p.body) };
  return { ...m, i: p.kind === 'notice' ? '📣' : p.media_ref ? '📷' : '✍🏾', t: p.kind === 'notice' ? 'Their family notice' : p.body ? 'Their post' : 'What they shared', q: oneLine(p.body) };
}
function giveStars(to, context) {
  if (!to || to === meId()) return toast('Choose someone else to appreciate.', true);
  const name = memberName(to), first = name.split(' ')[0], all = starMoments(to);
  const post = context?.startsWith('post:') ? (D().posts || []).find(p => p.id === context.slice(5) && p.author_id === to) : null;
  const given = post ? postMoment(post) : all.find(x => x.ctx === context), list = given ? [given] : all.slice(0, 5);
  let n = 5, ctx = given?.ctx || null;
  const m = openModal(`<div class="modal-head"><h3>⭐ Appreciate ${esc(first)}</h3><button class="x" data-x>✕</button></div>
    <div class="gs-who">${memberAvatar(to, 'lg')}<div><b>${esc(name)}</b><small>${esc(houseLabel(member(to)?.child_house_id))}</small>${ratingHTML(to)}</div></div>
    <div class="gs-stars" role="radiogroup" aria-label="How many stars">${[1, 2, 3, 4, 5].map(i => `<button data-n="${i}" aria-label="${i} stars">★</button>`).join('')}</div>
    <div class="gs-label" data-lbl></div>
    ${list.length ? `<div class="field"><span>What are you thanking ${esc(first)} for?</span><div class="gs-moments">${list.map((x, i) => `<button type="button" class="gs-moment" data-m="${i}" aria-pressed="false"><i>${x.i}</i><span><b>${esc(x.t)}</b><small>${x.q ? `“${esc(x.q)}” · ` : ''}${timeAgo(x.at)}</small></span><em>✓</em></button>`).join('')}</div></div>` : ''}
    <label class="field"><span data-nlbl></span><textarea data-note rows="2" maxlength="300" placeholder="Thank you for…"></textarea></label>
    <p class="t-muted" style="font-size:11.5px;margin:0">You can appreciate each person once a day. The family sees what you are thanking ${esc(first)} for, and ${esc(first)} gets a notification.</p>
    <div class="modal-actions"><button class="btn btn-ghost" data-x>Cancel</button><button class="btn btn-gold shine" data-send>Send stars</button></div>`);
  const note = m.querySelector('[data-note]');
  const paint = () => {
    m.querySelectorAll('[data-n]').forEach(b => b.classList.toggle('on', Number(b.dataset.n) <= n));
    m.querySelector('[data-lbl]').textContent = ['', 'Thank you', 'Good', 'Great', 'Wonderful', 'Outstanding!'][n];
    m.querySelectorAll('[data-m]').forEach(b => { const on = list[b.dataset.m].ctx === ctx; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    m.querySelector('[data-nlbl]').textContent = ctx ? 'Add a few words (optional)' : list.length ? 'Or say it in your own words' : `What did ${first} do? Say it in your own words`;
  };
  m.querySelectorAll('[data-x]').forEach(b => b.onclick = () => closeModal(m));
  m.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { n = Number(b.dataset.n); paint(); });
  m.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { const c = list[b.dataset.m].ctx; ctx = ctx === c ? null : c; paint(); });
  m.querySelector('[data-send]').onclick = async () => {
    const words = note.value.trim();
    if (!ctx && words.length < 3) return nudgeEmpty(note, list.length ? `Choose what you are thanking ${first} for, or say it in a few words.` : `Say in a few words what you are thanking ${first} for.`);
    if (await act(() => S.api.giveStars({ to, stars: n, reason: ctx ? 'moment' : 'words', note: words, context: ctx }), `${'⭐'.repeat(n)} sent to ${first}!`)) { closeModal(m); Burst.at(innerWidth / 2, innerHeight / 2, 36); }
  };
  paint();
}

// ---------------- Profile pieces ----------------
function starsReceivedHTML(id) {
  const got = (D().stars || []).filter(s => s.receiver_id === id), list = got.slice(0, 12);
  if (!list.length) return `<div class="t-muted" style="font-size:12.5px">No stars yet${id !== meId() ? `, be the first to appreciate ${esc(firstOf(id))}!` : '. Be active and kind; the family will notice.'}</div>`;
  return `<div class="ov-dates" style="margin-top:10px">${list.map(s => `<div class="ov-date" onclick="openProfile('${s.giver_id}')">${memberAvatar(s.giver_id, 'sm')}<span><b>${esc(memberName(s.giver_id))} <span class="t-gold">${'★'.repeat(s.stars)}</span></b><small>${esc(starWhy(s))} · ${timeAgo(s.created_at)}</small></span></div>`).join('')}</div>`;
}
function goalsHTML(id) {
  const got = goalsOf(id);
  return `<div class="goals">${GOAL_LIST.map(([c, i, t, how]) => `<div class="goal ${got.has(c) ? 'got' : ''}" title="${esc(how)}"><i>${i}</i><b>${esc(t)}</b><small>${got.has(c) ? 'Achieved' : esc(how)}</small></div>`).join('')}</div>`;
}
function pointsCard(id) {
  const s = scoreOf(id), lv = levelOf(s.points), pct = lv.next ? Math.round((s.points - lv.from) / (lv.next - lv.from) * 100) : 100;
  return `<div class="pts-card"><div class="pts-num"><b>${s.points.toLocaleString('en-ZA')}</b><span>activity points</span></div>
    <div class="pts-level"><span>${lv.icon} ${lv.name}</span>${lv.next ? `<small>${(lv.next - s.points).toLocaleString('en-ZA')} to ${levelOf(lv.next).icon} ${levelOf(lv.next).name}</small>` : '<small>The highest level. Thank you!</small>'}</div>
    <div class="bond-bar"><i style="width:${pct}%"></i></div></div>`;
}

// ---------------- Family Champions page ----------------
VIEW_RENDER.champions = (el) => {
  const scores = (D().scores || []).filter(s => rankable(s.member_id));
  const by = (f, n = 10) => [...scores].sort(f).slice(0, n);
  const top = by((a, b) => b.points - a.points), rated = by((a, b) => (b.star_givers >= 3) - (a.star_givers >= 3) || (Number(b.rating) || 0) - (Number(a.rating) || 0) || b.star_givers - a.star_givers, 8).filter(s => s.rating != null);
  const monthAgo = Date.now() - 30 * 864e5, recentStars = {};
  (D().stars || []).filter(s => new Date(s.created_at) > monthAgo && rankable(s.receiver_id)).forEach(s => recentStars[s.receiver_id] = (recentStars[s.receiver_id] || 0) + s.stars);
  const starsMonth = Object.entries(recentStars).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const connected = by((a, b) => b.close_family - a.close_family, 8).filter(s => s.close_family);
  const recentGoals = (D().achievements || []).filter(a => rankable(a.member_id)).slice(0, 12);
  const me = scoreOf(meId()), rank = [...scores].sort((a, b) => b.points - a.points).findIndex(s => s.member_id === meId()) + 1;
  const row = (s, i, val) => `<div class="ch-row" onclick="openProfile('${s.member_id}')"><i>${['🥇', '🥈', '🥉'][i] || i + 1}</i>${memberAvatar(s.member_id, 'sm')}<span><b>${esc(memberName(s.member_id))}</b><small>${levelOf(s.points).icon} ${levelOf(s.points).name} · ${ratingHTML(s.member_id)}</small></span><em>${val}</em>${s.member_id !== meId() ? `<button class="btn btn-ghost xs" onclick="event.stopPropagation();giveStars('${s.member_id}')">⭐</button>` : ''}</div>`;
  el.innerHTML = `
  <div class="view-head"><div><div class="eyebrow">Stronger together</div><h1 class="h-display">Family Champions</h1>
    <p class="sub">Points for every message, post, wish, photo and contribution. Appreciate one another with stars, and celebrate the goals the family reaches.</p></div>
    <div class="head-actions"><button class="btn btn-gold shine" onclick="pickSomeoneToStar()">⭐ Appreciate someone</button></div></div>
  <div class="grid-auto">
    <div class="card spot pad c12 ch-me">
      <div class="ch-me-who">${memberAvatar(meId(), 'lg')}<div><div class="eyebrow">Your standing</div><h3>${esc(S.me.full_name)}</h3>${ratingHTML(meId(), true)}<small>${!rankable(meId()) ? 'Not ranked: the super administrator stays out of family rankings' : rank ? `#${rank} of ${scores.length} in the family` : ''}</small></div></div>
      ${pointsCard(meId())}
      <div class="ch-me-stats"><span><b>${me.stars_received}</b>stars received</span><span><b>${me.close_family}</b>close family</span><span><b>${goalsOf(meId()).size}</b>of ${GOAL_LIST.length} goals</span></div>
    </div>
    <div class="card spot pad c6"><div class="section-title"><span>🏆 Most active</span><em>all-time points</em></div><div class="ch-list">${top.map((s, i) => row(s, i, `${s.points.toLocaleString('en-ZA')} pts`)).join('') || '<div class="empty">No activity yet.</div>'}</div></div>
    <div class="card spot pad c6"><div class="section-title"><span>⭐ Highest rated</span><em>average stars</em></div><div class="ch-list">${rated.map((s, i) => row(s, i, `★ ${Number(s.rating).toFixed(1)}`)).join('') || '<div class="empty">No ratings yet. Be the first to appreciate someone!</div>'}</div></div>
    <div class="card spot pad c6"><div class="section-title"><span>🌟 Most appreciated</span><em>stars in the last 30 days</em></div><div class="ch-list">${starsMonth.map(([id, n], i) => row(scoreOf(id), i, `${n} ★`)).join('') || '<div class="empty">No stars this month yet.</div>'}</div></div>
    <div class="card spot pad c6"><div class="section-title"><span>🤝🏾 Most connected</span><em>close family members</em></div><div class="ch-list">${connected.map((s, i) => row(s, i, `${s.close_family} close`)).join('') || '<div class="empty">Send a message to start.</div>'}</div></div>
    <div class="card spot pad c6"><div class="section-title"><span>🎉 Goals reached</span><em>latest</em></div>
      <div class="ov-dates">${recentGoals.map(a => { const g = GOAL_LIST.find(x => x[0] === a.code); return `<div class="ov-date" onclick="openProfile('${a.member_id}')"><i>${g?.[1] || '🏆'}</i><span><b>${esc(memberName(a.member_id))}</b><small>${esc(g?.[2] || a.code)} · ${timeAgo(a.achieved_at)}</small></span>${a.member_id !== meId() ? `<button class="btn btn-ghost xs" onclick="event.stopPropagation();giveStars('${a.member_id}','goal:${a.code}')">Congratulate</button>` : ''}</div>`; }).join('') || '<div class="empty">No goals reached yet.</div>'}</div></div>
    <div class="card spot pad c6"><div class="section-title"><span>How to earn points</span></div>
      <div class="ch-rules">${POINT_RULES.map(([i, t, p]) => `<div><i>${i}</i><span>${t}</span><b>+${p}</b></div>`).join('')}</div>
      <div class="section-title" style="margin-top:16px"><span>Levels</span></div>
      <div class="ch-levels"><span>🌰 New seed</span><span>🌱 Growing roots · 100</span><span>🌿 Connector · 300</span><span>🌳 Family pillar · 1,000</span></div></div>
    <div class="card spot pad c12"><div class="section-title"><span>Your goals</span><em>${goalsOf(meId()).size} of ${GOAL_LIST.length}</em></div>${goalsHTML(meId())}</div>
  </div>`;
  hydrateImages(el);
};
function pickSomeoneToStar() {
  const m = openModal(`<div class="modal-head"><h3>⭐ Appreciate someone</h3><button class="x" data-x>✕</button></div>
    <label class="field"><span>Who would you like to thank?</span><select data-who><option value="">Choose a family member…</option>${D().members.filter(x => x.status === 'approved' && x.id !== meId()).sort((a, b) => a.full_name.localeCompare(b.full_name)).map(x => `<option value="${x.id}">${esc(x.full_name)} · ${esc(house(x.child_house_id)?.name || '')}</option>`).join('')}</select></label>
    <div class="modal-actions"><button class="btn btn-ghost" data-x>Cancel</button><button class="btn btn-gold" data-ok>Next</button></div>`);
  m.querySelectorAll('[data-x]').forEach(b => b.onclick = () => closeModal(m));
  m.querySelector('[data-ok]').onclick = () => { const v = m.querySelector('[data-who]').value; if (!v) return toast('Choose someone first.', true); closeModal(m); giveStars(v); };
}

// ---------------- Live notifications (pop-ups while the app is open) ----------------
const LIVE = { seen: null };
function liveNotify(prev) {
  if (!prev || !S.me) return;
  const was = (k) => new Set((prev[k] || []).map(x => x.id || (x.member_id + x.code)));
  const pm = was('messages'), pp = was('posts'), ps = was('stars');
  const fresh = [], recent = (t) => Date.now() - new Date(t).getTime() < 15 * 60e3;
  (D().messages || []).filter(x => x.recipient_id === meId() && !pm.has(x.id) && recent(x.created_at)).forEach(x => fresh.push({ t: `💬 ${memberName(x.sender_id)}`, b: x.body.slice(0, 120), run: () => openInbox(x.sender_id), who: x.sender_id }));
  (D().stars || []).filter(x => x.receiver_id === meId() && !ps.has(x.id) && recent(x.created_at)).forEach(x => fresh.push({ t: `${'⭐'.repeat(x.stars)} from ${memberName(x.giver_id)}`, b: starWhy(x), run: () => openProfile(), who: x.giver_id }));
  (D().posts || []).filter(p => !pp.has(p.id) && recent(p.created_at) && p.author_id !== meId() && (p.kind === 'notice' || p.kind === 'achievement')).forEach(p => fresh.push({ t: p.kind === 'notice' ? `📣 Family notice from ${memberName(p.author_id)}` : '🏆 A family milestone', b: p.body.slice(0, 140), run: () => go('board'), who: p.author_id }));
  (D().posts || []).filter(p => !pp.has(p.id) && recent(p.created_at) && p.author_id === meId() && p.kind === 'achievement').forEach(p => fresh.push({ t: '🎉 You reached a new goal!', b: p.body.slice(0, 140), run: () => go('champions'), who: meId() }));
  fresh.slice(0, 3).forEach((n, i) => setTimeout(() => popNotice(n), i * 900));
}
function popNotice(n) {
  const wrap = document.getElementById('live-pops') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'live-pops' }));
  const el = document.createElement('button'); el.className = 'live-pop';
  el.innerHTML = `${n.who ? memberAvatar(n.who, 'sm') : ''}<span><b>${esc(n.t)}</b><small>${esc(n.b || '')}</small></span><i>✕</i>`;
  el.onclick = (e) => { el.remove(); if (!e.target.closest('i')) n.run?.(); };
  wrap.appendChild(el); hydrateImages(el); setTimeout(() => el.classList.add('in'), 20); setTimeout(() => { el.classList.remove('in'); setTimeout(() => el.remove(), 400); }, 9000);
  // A system notification when the app is in the background (desktop app, or a browser tab with permission)
  try {
    if ((document.hidden || !document.hasFocus()) && 'Notification' in window && Notification.permission === 'granted' && prefs().popups !== false) {
      const sys = new Notification(n.t, { body: n.b || '', icon: 'phone-icon-192.png', tag: n.t });
      sys.onclick = () => { window.focus(); n.run?.(); sys.close(); };
    }
  } catch (_) {}
}
async function enablePopups() {
  if (!('Notification' in window)) return toast('This browser cannot show notifications.', true);
  const p = await Notification.requestPermission();
  if (p === 'granted') { savePrefs({ popups: true }, 'Notifications are on for this device.'); new Notification('Thatha Descendants', { body: 'You will be notified about new messages, stars and family notices.', icon: 'phone-icon-192.png' }); }
  else toast('Notifications were not allowed. You can change this in your browser settings.', true);
  if (S.view === 'settings') renderView();
}
