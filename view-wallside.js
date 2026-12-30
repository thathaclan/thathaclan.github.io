/* FAR RIGHT OF THE FAMILY WALL: dates, star, family you may know, recent activity, family members, events, most talked about, new members */
'use strict';

const SIDE_MAX = 5;
const DAY_MS = 864e5;
const within = (t, days) => !!t && Date.now() - new Date(t).getTime() < days * DAY_MS;
const joinedAt = (m) => m.approved_at || m.created_at;

// ---------------- Recent activity, summed up ----------------
const clip = (t, n) => { const s = String(t || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n).trimEnd() + '…' : s; };
const sideName = (id) => id === meId() ? 'You' : firstOf(id);
function sideNames(ids) {
  const u = [...new Set(ids)].sort((a, b) => (b === meId()) - (a === meId()));
  return u.length < 3 ? u.map(sideName).join(' and ') : `${sideName(u[0])}, ${sideName(u[1])} and ${plural(u.length - 2, 'other')}`;
}
const LEAD_EMOJI = /^(?:\p{Extended_Pictographic}|\uFE0F|\u200D|[\u{1F3FB}-\u{1F3FF}])+\s*/u;
// The first sentence of an automatic post, without its emoji or the author's name
function activitySentence(p) {
  const s = String(p.body || '').replace(LEAD_EMOJI, '').split(/\.(?=\s|$)|[:\n“]/)[0].trim(), name = memberName(p.author_id);
  return s.startsWith(name + ' ') ? s.slice(name.length + 1) : s;
}
const starOfPost = (p) => { const id = /^star:(.+)$/.exec(p.activity_ref || '')?.[1]; return id && (D().stars || []).find(s => s.id === id); };
const ACT_ICON = (p) => (LEAD_EMOJI.exec(p.body || '')?.[0] || '⚡').trim();
// One line for one post: [icon, words after the name, true when the words already say who]
function postLine(p) {
  if (p.kind === 'activity' || p.kind === 'achievement') {
    const star = starOfPost(p);
    if (star) return ['⭐', `gave ${plural(star.stars, 'star')} to ${star.receiver_id === meId() ? 'you' : memberName(star.receiver_id)}${star.about ? ' for ' + (star.receiver_id === meId() ? star.about.replace(/\btheir\b/g, 'your') : star.about) : ''}`];
    const s = activitySentence(p);
    return [p.kind === 'achievement' ? '🏆' : ACT_ICON(p).startsWith('⭐') ? '⭐' : ACT_ICON(p), s, /^\p{Lu}/u.test(s)];
  }
  if (p.kind === 'notice') return ['📣', `shared a family notice: “${clip(p.body, 60)}”`];
  if (p.poll) return ['📊', `asked the family: “${clip(p.body, 60)}”`];
  if (p.media_ref) return isAudio(p.media_ref) ? ['🎙️', 'shared a recording'] : isVideo(p.media_ref) ? ['🎬', 'shared a video'] : ['📷', 'shared a photo'];
  return ['✍🏾', `posted “${clip(p.body, 60)}”`];
}
// Things one person does many times in a day become one line
const MANY = { person: ['🌳', n => `added ${n} people to the family tree`], media: ['📸', n => `shared ${n} family memories`], gallery: ['📷', () => 'added to their gallery'], star: ['⭐', n => `appreciated ${n} family members`], tribute: ['🤍', n => `left ${n} wishes, candles and memories`] };
// Every line: { at, who: [ids], icon, text, whole, post }
const recentActivity = memoD(() => {
  const out = [], groups = {}, posts = new Map((D().posts || []).map(p => [p.id, p]));
  const put = (key, at, who, data) => { const g = groups[key] = groups[key] || { at, who: [], n: 0, ...data }; if (!out.includes(g)) out.push(g); g.n++; if (!g.who.includes(who)) g.who.push(who); if (String(at) > String(g.at)) { g.at = at; g.post = data.post; } return g; };
  const newest = (a, b) => String(b.created_at).localeCompare(String(a.created_at));
  [...posts.values()].filter(p => member(p.author_id)).sort(newest).forEach(p => {
    const [icon, text, whole] = postLine(p), kind = /^(\w+):/.exec(p.activity_ref || '')?.[1];
    const g = put(MANY[kind] ? `${kind}|${p.author_id}|${new Date(p.created_at).toDateString()}` : p.id, p.created_at, p.author_id, { icon, text, whole, post: p.id });
    if (g.n > 1) { g.icon = MANY[kind][0]; g.text = MANY[kind][1](g.n); g.whole = false; }
  });
  const onPost = (p, ids) => { const a = p.author_id; return a === meId() ? 'your post' : ids.length === 1 && ids[0] === a ? 'their own post' : `${firstOf(a)}'s post`; };
  [...(D().comments || [])].sort(newest).forEach(c => { const p = posts.get(c.post_id); if (p && member(c.author_id)) put('c|' + p.id, c.created_at, c.author_id, { icon: '💬', post: p.id, say: (g) => `commented on ${onPost(p, g.who)}` }); });
  [...(D().reactions || [])].filter(r => r.created_at).sort(newest).forEach(r => { const p = posts.get(r.post_id); if (p && member(r.member_id)) put('r|' + p.id, r.created_at, r.member_id, { icon: r.emoji, post: p.id, say: (g) => `reacted to ${onPost(p, g.who)}` }); });
  out.forEach(g => { if (g.say) g.text = g.say(g); });
  return out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
});
function activityRow(a) {
  return `<button class="fb-row act" onclick="openWallPost('${a.post}')"><span class="act-av">${memberAvatar(a.who.includes(meId()) ? meId() : a.who[0], 'sm')}<i>${a.icon}</i></span><span>${a.whole ? '' : `<b>${esc(sideNames(a.who))}</b> `}${esc(a.text)}<small>${timeAgo(a.at)}</small></span></button>`;
}
// The past 7 days in numbers: [icon, count, words, what a tap does]
function weekNumbers() {
  const n = (list, at = x => x.created_at, ok = () => true) => (list || []).filter(x => within(at(x), 7) && ok(x)).length;
  return [
    ['✍🏾', n(D().posts, undefined, p => p.kind === 'post' || p.kind === 'notice'), 'post', 'posts', "wallShow('posts')"],
    ['💬', n(D().comments), 'comment', 'comments', 'allActivity()'],
    ['📷', n(D().media), 'photo or video', 'photos and videos', "wallShow('photos')"],
    ['💛', n(D().tributes), 'wish or candle', 'wishes and candles', "go('celebrate')"],
    ['🌳', n(D().people, undefined, p => p.created_by), 'person added to the tree', 'people added to the tree', "go('lineage')"],
    ['👋🏾', n(D().members, joinedAt, m => m.status === 'approved'), 'new member', 'new members', "allMembers('new')"]
  ].filter(x => x[1]);
}
const shareNames = (ids) => { const n = ids.map(firstOf); return n.length < 3 ? n.join(' and ') : `${n[0]}, ${n[1]} and ${plural(n.length - 2, 'other')}`; };
function activityWeekText() {
  const top = recentActivity().filter(a => within(a.at, 7)).slice(0, 5);
  return [`*⚡ This week in the family*`, '', ...weekNumbers().map(([i, n, one, many]) => `${i} ${plural(n, one, many)}`), ...(top.length ? ['', '*Latest*', ...top.map(a => `• ${a.whole ? '' : shareNames(a.who) + ' '}${a.text.replace(/\byour post\b/, `${firstOf(meId())}'s post`).replace(/ to you(?= for |$)/, ` to ${S.me.full_name}`)}`)] : []), '', `Join in: ${portalURL()}`].join('\n');
}
const shareWeek = () => shareWallText('Share this week', activityWeekText(), 'Summary copied.');
// Show one kind of post on the wall
function wallShow(filter) { S.wallFilter = filter; S.wallFeed = 'foryou'; if (S.view === 'board') renderView(); else go('board'); document.querySelector('.fb-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
// Go to one post on the wall, whatever is being shown now
function openWallPost(id) {
  const find = () => { const el = document.querySelector(`#view-board [data-post="${id}"]`); return el?.offsetParent ? el : null; };
  if (S.view !== 'board') go('board');
  if (!find()) { S.wallFeed = 'foryou'; S.wallFilter = 'all'; S.wallMore = Math.max(S.wallMore || 30, (D().posts || []).length); renderView(); }
  const el = find(); if (!el) return toast('That post is no longer on the wall.', true);
  el.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
  el.classList.remove('found'); void el.offsetWidth; el.classList.add('found');
}
function allActivity() {
  const m = openModal(`<div class="modal-head"><h3>⚡ Recent family activity</h3><button class="x" data-x>✕</button></div><div class="side-list" data-list></div>`);
  m.querySelector('[data-x]').onclick = () => closeModal(m);
  m._redraw = () => {
    let day = '';
    const label = (t) => { const d = new Date(t).toDateString(); return d === new Date().toDateString() ? 'Today' : d === new Date(Date.now() - DAY_MS).toDateString() ? 'Yesterday' : fmtDate(t, { weekday: 'long', day: 'numeric', month: 'long' }); };
    const box = m.querySelector('[data-list]');
    box.innerHTML = recentActivity().slice(0, 150).map(a => { const l = label(a.at), h = l === day ? '' : `<div class="side-day">${esc(l)}</div>`; day = l; return h + activityRow(a); }).join('') || '<div class="empty">Nothing yet. Be the first to post!</div>';
    hydrateImages(box);
  };
  m.querySelector('[data-list]').addEventListener('click', (e) => { if (e.target.closest('.fb-row')) closeModal(m); });
  m._redraw();
}

// ---------------- Family members: who is here, and what each one did last ----------------
const lastDid = memoD(() => {
  const out = {}, put = (id, at, text) => { if (id && at && (!out[id] || String(at) > String(out[id].at))) out[id] = { at, text }; };
  (D().posts || []).forEach(p => { const [icon, text, whole] = postLine(p); put(p.author_id, p.created_at, `${icon} ${whole ? text : text[0].toUpperCase() + text.slice(1)}`); });
  (D().comments || []).forEach(c => put(c.author_id, c.created_at, '💬 Commented on the wall'));
  (D().reactions || []).forEach(r => put(r.member_id, r.created_at, `${r.emoji} Reacted to a post`));
  return out;
});
function membersByPresence() {
  return D().members.filter(m => m.status === 'approved' && m.id !== meId())
    .sort((a, b) => isOnline(b.id) - isOnline(a.id) || String(lastSeenOf(b.id) || '').localeCompare(String(lastSeenOf(a.id) || '')) || a.full_name.localeCompare(b.full_name));
}
function allMembers(show = 'all') {
  const m = openModal(`<div class="modal-head"><h3>Family members</h3><button class="x" data-x>✕</button></div>
    <div class="seg side-seg"></div><label class="field"><input type="search" data-q placeholder="Search by name or house…" aria-label="Search family members"></label><div class="side-list" data-list></div>`);
  m.querySelector('[data-x]').onclick = () => closeModal(m);
  const q = m.querySelector('[data-q]'), box = m.querySelector('[data-list]'), seg = m.querySelector('.side-seg');
  const draw = () => {
    const all = membersByPresence(), t = q.value.trim().toLowerCase(), on = all.filter(x => isOnline(x.id)), fresh = all.filter(x => within(joinedAt(x), 7));
    seg.innerHTML = [['all', 'Everyone', all], ['on', 'Online', on], ['new', 'New this week', fresh]].map(([k, l, a]) => `<button class="${show === k ? 'on' : ''}" data-k="${k}">${l}<em>${a.length}</em></button>`).join('');
    seg.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { show = b.dataset.k; draw(); });
    const list = { all, on, new: fresh }[show].filter(x => !t || `${x.full_name} ${houseLabel(x.child_house_id)}`.toLowerCase().includes(t));
    box.innerHTML = list.map(x => { const d = lastDid()[x.id]; return `<div class="side-person"><button class="fb-row" data-p="${x.id}">${avatarP(x.id, 'sm')}<span><b>${esc(x.full_name)}</b><small>${esc(lastSeenText(x.id))}${x.child_house_id ? ' · ' + esc(houseLabel(x.child_house_id)) : ''}</small>${d ? `<small class="did">${esc(d.text)} · ${timeAgo(d.at)}</small>` : ''}</span></button><button class="btn btn-ghost xs" data-m="${x.id}" aria-label="Message ${esc(x.full_name)}">💬</button></div>`; }).join('') || '<div class="empty">No one found.</div>';
    box.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { closeModal(m); openProfile(b.dataset.p); });
    box.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { closeModal(m); openChat(b.dataset.m); });
    hydrateImages(box);
  };
  q.oninput = draw; m._redraw = draw; draw();
}
function knowRow(c) {
  return `<div class="side-person"><button class="fb-row" onclick="closeModal();openProfile('${c.x.id}')">${avatarP(c.x.id, 'sm')}<span><b>${esc(c.x.full_name)}</b><small>${esc([c.why, house(c.x.child_house_id)?.name].filter(Boolean).join(' · '))}</small></span></button><button class="btn btn-ghost xs" onclick="closeModal();openChat('${c.x.id}')" aria-label="Message ${esc(c.x.full_name)}">💬 Hello</button></div>`;
}
function allPeopleYouMayKnow() {
  const m = openModal(`<div class="modal-head"><h3>Family you may know</h3><button class="x" data-x>✕</button></div><p class="mdesc">Family members you have not written to yet, closest first.</p><div class="side-list">${peopleYouMayKnow(100).map(knowRow).join('')}</div>`);
  m.querySelector('[data-x]').onclick = () => closeModal(m);
}

// ---------------- The column itself ----------------
function talkedAbout() {
  const n = {}; [...(D().comments || []), ...(D().reactions || [])].forEach(x => { if (within(x.created_at, 14)) n[x.post_id] = (n[x.post_id] || 0) + 1; });
  // the super administrator is never ranked against the family
  return (D().posts || []).filter(p => n[p.id] > 1 && rankable(p.author_id)).sort((a, b) => n[b.id] - n[a.id]).slice(0, 3).map(p => ({ p, n: n[p.id] }));
}
function wallSideHTML() {
  const box = (title, body, right = '') => `<div class="fb-box"><h4><span>${title}</span>${right}</h4>${body}</div>`;
  const more = (fn, label) => `<button class="side-more" onclick="${fn}">${label}</button>`;
  const today = familyDates(0), soon = familyDates(7).filter(d => d.inDays > 0), dates = [...today, ...soon].slice(0, 4), star = familyStar();
  const know = peopleYouMayKnow(4), acts = recentActivity(), week = weekNumbers(), people = membersByPresence(), online = people.filter(m => isOnline(m.id)).length;
  const events = D().events.filter(e => e.status === 'open').slice(0, 2), talk = talkedAbout();
  const fresh = people.filter(m => within(joinedAt(m), 30)).sort((a, b) => String(joinedAt(b)).localeCompare(String(joinedAt(a)))).slice(0, 3);
  return `
    ${dates.length ? box(`🎁 ${today.length ? soon.length ? 'Today and coming up' : 'Today' : 'Coming up'}`, dates.map(d => `<button class="fb-row" onclick="tributeWall('${d.p.id}','${d.kind}',${d.date.getFullYear()})"><i>${OCC[d.kind].icon}</i><span><b>${esc(d.p.full_name)}</b> ${esc(occLine(d))}<small>${whenText(d.inDays)}</small></span></button>`).join('')) : ''}
    ${star ? box('👑 Star of the Family', `<button class="fb-row" onclick="openProfile('${star.member_id}')">${memberAvatar(star.member_id, 'sm')}<span><b>${esc(memberName(star.member_id))}</b><small>${star.points.toLocaleString('en-ZA')} points</small></span></button>`) : ''}
    ${know.length ? box('Family you may know', know.slice(0, 3).map(knowRow).join('') + (know.length > 3 ? more('allPeopleYouMayKnow()', 'See all') : '')) : ''}
    ${box('⚡ Recent activity', `${week.length ? `<div class="side-week"><small>This week</small>${week.map(([i, n, one, many, fn]) => `<button class="chip ghost" onclick="${fn}">${i} ${plural(n, one, many)}</button>`).join('')}</div>` : ''}
      ${acts.slice(0, SIDE_MAX).map(activityRow).join('') || '<div class="side-none">What the family does will show here.</div>'}
      ${acts.length > SIDE_MAX ? more('allActivity()', 'Expand all') : ''}`, week.length ? '<button class="link-btn" onclick="shareWeek()">↗ Share</button>' : '')}
    ${box('Family members', `${people.slice(0, SIDE_MAX).map(m => `<button class="fb-row contact" onclick="openChat('${m.id}')">${avatarP(m.id, 'sm')}<span><b>${esc(m.full_name)}</b><small>${esc(lastSeenText(m.id))}</small></span></button>`).join('') || '<div class="side-none">Family members will appear here.</div>'}
      ${people.length > SIDE_MAX ? more('allMembers()', `Expand all (${people.length})`) : ''}
      <div class="side-links"><button class="link-btn" onclick="openInbox()">All messages →</button><button class="link-btn" onclick="messageAdmins()">✉️ Message the administrators</button></div>`, online ? `<em>${online} online</em>` : '')}
    ${events.length ? box('📅 Open family events', events.map(e => { const x = eventMetrics(e.id); return `<button class="side-ev" onclick="setEvent('${e.id}');go('events')"><b>${esc(e.title)}</b><span class="bond-bar"><i style="width:${x.pct}%"></i></span><small>${x.pct}% of the target · ${x.paidHouses} of ${plural(x.counting, 'house')}${e.due_date ? ` · due ${fmtDate(e.due_date, { day: 'numeric', month: 'short' })}` : ''}</small></button>`; }).join('')) : ''}
    ${talk.length ? box('🔥 Most talked about', talk.map(({ p, n }) => `<button class="fb-row" onclick="openWallPost('${p.id}')">${memberAvatar(p.author_id, 'sm')}<span><b>${esc(memberName(p.author_id))}</b><small class="snip">${esc(clip(p.kind === 'activity' || p.kind === 'achievement' ? postLine(p)[1] : p.body, 70))}</small><small>${plural(n, 'comment or reaction', 'comments and reactions')}</small></span></button>`).join('')) : ''}
    ${fresh.length ? box('👋🏾 New in the family portal', fresh.map(m => `<div class="side-person"><button class="fb-row" onclick="openProfile('${m.id}')">${avatarP(m.id, 'sm')}<span><b>${esc(m.full_name)}</b><small>${esc([house(m.child_house_id)?.name, 'joined ' + timeAgo(joinedAt(m))].filter(Boolean).join(' · '))}</small></span></button><button class="btn btn-ghost xs" onclick="openChat('${m.id}')">Welcome</button></div>`).join('')) : ''}`;
}
