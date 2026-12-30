/* PRESENCE · MESSAGING DOCK · BADGES · STAR OF THE FAMILY · SKILLS · PROFILE VIEWS · POLLS · MEMORIES · MESSAGE THE ADMINISTRATORS */
'use strict';

// ---------------- Presence ----------------
const ONLINE_MS = 5 * 60e3;
const lastSeenOf = (id) => id === meId() ? new Date().toISOString() : member(id)?.last_seen;
const isOnline = (id) => { const t = lastSeenOf(id); return !!t && Date.now() - new Date(t).getTime() < ONLINE_MS; };
const lastSeenText = (id) => isOnline(id) ? 'Online now' : lastSeenOf(id) ? 'Active ' + timeAgo(lastSeenOf(id)) : 'Not seen yet';
const avatarP = (id, size = 'sm') => `<span class="av-wrap">${memberAvatar(id, size)}${isOnline(id) ? '<i class="online-dot" title="Online now"></i>' : ''}</span>`;
// Called for live profile updates: true when nothing but the online time changed
function presenceOnly(row) {
  const m = (S.data?.members || []).find(x => x.id === row.id); if (!m) return false;
  const skip = new Set(['last_seen', 'updated_at', 'prefs', 'notify_email']);
  const changed = Object.keys(row).filter(k => !skip.has(k) && k in m && JSON.stringify(row[k]) !== JSON.stringify(m[k]));
  if (changed.length) return false;
  m.last_seen = row.last_seen; if (S.me && row.id === S.me.id) S.me.last_seen = row.last_seen;
  clearTimeout(presenceOnly.t); presenceOnly.t = setTimeout(() => { if (typeof renderDock === 'function') renderDock(); }, 800);
  return true;
}
(function presenceLoop() {
  const tick = () => { if (S.me?.status === 'approved' && !document.hidden && S.api?.touchPresence) S.api.touchPresence().catch(() => {}); };
  setInterval(tick, 90e3); document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); }); setTimeout(tick, 4000);
})();

// ---------------- Badges & the Star of the Family ----------------
// The super administrator runs the platform and is never ranked against the family
const rankable = (id) => { const m = member(id); return !!m && m.role !== 'super_user'; };
const memoD = (fn) => { let k = null, v; return () => { if (k !== S.data) { k = S.data; v = fn(); } return v; }; };
const familyStar = memoD(() => {
  const sc = (D().scores || []).filter(s => rankable(s.member_id) && s.points > 0);
  if (!sc.length) return null;
  return [...sc].sort((a, b) => b.points - a.points || (Number(b.rating) || 0) - (Number(a.rating) || 0))[0];
});
const foundingIds = memoD(() => new Set([...D().members].filter(x => x.status === 'approved').sort((a, b) => String(a.approved_at || a.created_at).localeCompare(String(b.approved_at || b.created_at))).slice(0, 25).map(x => x.id)));
const topRated = memoD(() => {
  const sc = (D().scores || []).filter(s => rankable(s.member_id) && s.star_givers >= 3 && s.rating != null);
  return sc.sort((a, b) => Number(b.rating) - Number(a.rating) || b.star_givers - a.star_givers)[0] || null;
});
function badgesOf(id) {
  const out = [], m = member(id), sc = scoreOf(id), got = goalsOf(id);
  if (familyStar()?.member_id === id) out.push(['👑', 'Star of the Family', 'crown']);
  if (topRated()?.member_id === id) out.push(['🏅', 'Highest rated', 'gold']);
  if (m && ['super_user', 'clan_admin'].includes(m.role)) out.push(['🛡️', 'Family leadership', '']);
  else if (m?.role === 'country_admin') out.push(['🌍', 'Country administrator', '']);
  else if (m?.role === 'house_rep') out.push(['🏠', 'House representative', '']);
  if (sc.events >= 1) out.push(['🎁', `Contributed to ${sc.events} event${sc.events === 1 ? '' : 's'}`, '']);
  if (m?.person_id) out.push(['🌳', 'In the family tree', '']);
  if (foundingIds().has(id)) out.push(['🌟', 'Founding member of the portal', '']);
  GOAL_LIST.filter(g => got.has(g[0])).forEach(g => out.push([g[1], g[2], '']));
  return out;
}
function badgesHTML(id, max = 99) {
  const b = badgesOf(id); if (!b.length) return '';
  return `<span class="badges">${b.slice(0, max).map(([i, t, c]) => `<span class="badge ${c}" title="${esc(t)}">${i}</span>`).join('')}${b.length > max ? `<span class="badge more" title="${b.length - max} more">+${b.length - max}</span>` : ''}</span>`;
}
function starSpotlight(compact) {
  const s = familyStar(); if (!s) return '';
  const id = s.member_id, m = member(id), lv = levelOf(s.points);
  if (compact) return `<button class="star-pill" onclick="openProfile('${id}')" title="Star of the Family">👑 <span>${esc(m.full_name.split(' ')[0])}</span><small>Star of the Family</small></button>`;
  return `<div class="card spot c12 reveal spotlight" onclick="if(!event.target.closest('button'))openProfile('${id}')">
    <div class="spot-rays"></div>
    <div class="spot-av"><i class="spot-crown">👑</i>${memberAvatar(id, 'xl')}</div>
    <div class="spot-txt"><div class="eyebrow">Star of the Family</div><h2>${esc(m.full_name)}</h2>
      <div class="spot-meta">${ratingHTML(id, true)}<span class="prof-pts">${s.points.toLocaleString('en-ZA')} points</span><span class="chip ghost">${lv.icon} ${lv.name}</span></div>
      <p>Thank you for keeping the family connected. ${badgesHTML(id, 8)}</p></div>
    <div class="spot-act">${id !== meId() ? `<button class="btn btn-gold shine" onclick="giveStars('${id}')">⭐ Congratulate</button><button class="btn btn-ghost" onclick="openChat('${id}')">💬 Message</button>` : `<span class="spot-you">That's you! 🎉</span>`}<button class="btn btn-ghost" onclick="go('champions')">All champions</button></div>
  </div>`;
}

// ---------------- Skills & endorsements ----------------
function skillsHTML(id) {
  const m = member(id), mine = id === meId(), sk = m?.skills || [];
  const en = (D().endorsements || []).filter(e => e.member_id === id);
  if (!sk.length) return mine ? `<div class="t-muted" style="font-size:12.5px">Add what you are good at, so family knows who to ask. <a class="t-gold" style="cursor:pointer" onclick="editSkills()">Add skills</a></div>` : `<div class="t-muted" style="font-size:12.5px">No skills listed yet.</div>`;
  return `<div class="skills">${sk.map(k => { const by = en.filter(e => e.skill === k), me = by.some(e => e.endorser_id === meId());
    return `<div class="skill"><b>${esc(k)}</b><span class="skill-by">${by.slice(0, 4).map(e => memberAvatar(e.endorser_id, 'xs')).join('')}${by.length ? `<small>${by.length} endorsement${by.length === 1 ? '' : 's'}</small>` : ''}</span>
      ${!mine ? `<button class="btn ${me ? 'btn-ok' : 'btn-ghost'} xs" onclick="endorseSkill('${id}', ${esc(JSON.stringify(k))}, ${!me})">${me ? '✓ Endorsed' : '＋ Endorse'}</button>` : ''}</div>`; }).join('')}</div>
    ${mine ? '<button class="btn btn-ghost sm" style="margin-top:10px" onclick="editSkills()">Edit skills</button>' : ''}`;
}
async function endorseSkill(id, skill, on) { await act(() => S.api.endorse(id, skill, on), on ? `You endorsed ${firstOf(id)} for ${skill}.` : 'Endorsement removed.'); }
function editSkills() {
  const cur = (S.me.skills || []).join(', ');
  const m = openModal(`<div class="modal-head"><h3>Your skills</h3><button class="x" data-x>✕</button></div>
    <p class="t-muted" style="margin:0 0 10px;font-size:13px">Up to 12, separated by commas. For example: nursing, plumbing, accounting, cooking, driving, IT, law, farming, music.</p>
    <label class="field"><input data-v value="${esc(cur)}" maxlength="400"></label>
    <div class="modal-actions"><button class="btn btn-ghost" data-x>Cancel</button><button class="btn btn-gold" data-ok>Save</button></div>`);
  m.querySelectorAll('[data-x]').forEach(b => b.onclick = () => closeModal(m));
  m.querySelector('[data-ok]').onclick = async () => {
    const list = [...new Set(m.querySelector('[data-v]').value.split(',').map(x => x.trim().replace(/\s+/g, ' ')).filter(Boolean).map(x => x.slice(0, 40)))].slice(0, 12);
    if (await act(() => S.api.updateMyProfile({ skills: list }), 'Skills saved.')) closeModal(m);
  };
}

// ---------------- Profile completeness & who viewed ----------------
function completeness(id) {
  const m = member(id) || S.me, my = id === meId() ? { ...m, ...S.me } : m;
  const steps = [['Profile picture', !!my.avatar_url, "openSettings('profile')"], ['Banner photo', !!my.banner_url, "document.querySelector('.prof-banner-btn input')?.click()"], ['About me', !!my.bio, 'editProfileInfo()'],
    ['Work', !!my.occupation, 'editProfileInfo()'], ['City', !!my.city, 'editProfileInfo()'], ['Skills', (my.skills || []).length > 0, 'editSkills()'],
    ['Found in the family tree', !!my.person_id, `openHouseTree('${my.child_house_id || ''}')`], ['A photo in your gallery', (D().media || []).some(x => x.owner_id === id), "S.profTab='gallery';renderView()"]];
  return { steps, pct: Math.round(steps.filter(s => s[1]).length / steps.length * 100) };
}
function completenessCard() {
  const c = completeness(meId()); if (c.pct === 100) return '';
  const next = c.steps.find(s => !s[1]);
  return `<div class="card pad c12 complete"><div class="complete-row"><div class="complete-ring" style="--p:${c.pct}"><b>${c.pct}%</b></div>
    <div><b>Your profile is ${c.pct}% complete</b><small>A full profile helps family recognise and connect with you. Next: <a class="t-gold" style="cursor:pointer" onclick="${next[2]}">${next[0]}</a></small>
      <div class="complete-steps">${c.steps.map(s => `<span class="${s[1] ? 'done' : ''}">${s[1] ? '✓' : '○'} ${s[0]}</span>`).join('')}</div></div></div></div>`;
}
function viewersCard() {
  const since = Date.now() - 30 * 864e5;
  const v = (D().views || []).filter(x => x.viewed_id === meId() && new Date(x.at) > since);
  const uniq = [...new Map(v.map(x => [x.viewer_id, x])).values()].filter(x => member(x.viewer_id));
  return `<div class="card pad c5"><div class="section-title"><span>👀 Who viewed your profile</span><em>last 30 days</em></div>
    <div class="views-n"><b>${v.length}</b> view${v.length === 1 ? '' : 's'} by <b>${uniq.length}</b> family member${uniq.length === 1 ? '' : 's'}</div>
    <div class="ov-dates" style="margin-top:10px">${uniq.slice(0, 6).map(x => `<div class="ov-date" onclick="openProfile('${x.viewer_id}')">${avatarP(x.viewer_id)}<span><b>${esc(memberName(x.viewer_id))}</b><small>${timeAgo(x.at)}</small></span><button class="btn btn-ghost xs" onclick="event.stopPropagation();openChat('${x.viewer_id}')">Say hi</button></div>`).join('') || '<div class="t-muted" style="font-size:12.5px">No views yet. Post on the wall and message family to be seen.</div>'}</div></div>`;
}
function peopleYouMayKnow(n = 5) {
  const mine = new Set(connectionsOf(meId()).map(c => c.id)), meH = S.me.child_house_id, meG = grandOf(meH)?.id;
  const cand = D().members.filter(x => x.status === 'approved' && x.id !== meId() && !mine.has(x.id)).map(x => {
    const theirs = new Set(connectionsOf(x.id).map(c => c.id)); const mutual = [...theirs].filter(i => mine.has(i)).length;
    const score = (x.child_house_id && x.child_house_id === meH ? 30 : 0) + (grandOf(x.child_house_id)?.id === meG ? 10 : 0) + mutual * 8 + (isOnline(x.id) ? 5 : 0) + (x.region_code === S.me.region_code ? 3 : 0);
    return { x, mutual, score, why: x.child_house_id === meH ? 'Same house' : grandOf(x.child_house_id)?.id === meG && meG ? 'Same Grand House' : mutual ? `${mutual} mutual` : x.region_code === S.me.region_code ? 'Same country' : 'Family' };
  }).sort((a, b) => b.score - a.score).slice(0, n);
  return cand;
}
function peopleCard() {
  const p = peopleYouMayKnow(5); if (!p.length) return '';
  return `<div class="card pad"><div class="section-title"><span>Family to connect with</span></div><div class="ov-dates">${p.map(c => `<div class="ov-date" onclick="openProfile('${c.x.id}')">${avatarP(c.x.id)}<span><b>${esc(c.x.full_name)}</b><small>${esc(c.why)} · ${esc(house(c.x.child_house_id)?.name || '')}</small></span><button class="btn btn-ghost xs" onclick="event.stopPropagation();openChat('${c.x.id}')">👋 Hi</button></div>`).join('')}</div></div>`;
}

// ---------------- LinkedIn-style messaging dock (desktop) ----------------
const DOCK = { open: false, tab: 'focused', q: '', chats: [], min: {} };
try { Object.assign(DOCK, JSON.parse(localStorage.getItem('thatha_dock') || '{}'), { q: '' }); } catch (_) {}
const saveDock = () => { try { localStorage.setItem('thatha_dock', JSON.stringify({ open: DOCK.open, tab: DOCK.tab, chats: DOCK.chats.slice(0, 2), min: DOCK.min })); } catch (_) {} };
function focusedConv(c) { const ms = (D().messages || []).filter(x => (x.sender_id === c.id && x.recipient_id === meId()) || (x.sender_id === meId() && x.recipient_id === c.id)); return ms.some(x => x.sender_id === meId()) && ms.some(x => x.sender_id === c.id); }
const DRAFTS = {};
function renderDock() {
  let d = document.getElementById('msg-dock');
  let focusId = null, caret = 0;
  d?.querySelectorAll('.chat-win').forEach(w => { const ta = w.querySelector('textarea'); if (ta) { DRAFTS[w.dataset.w] = ta.value; if (document.activeElement === ta) { focusId = w.dataset.w; caret = ta.selectionStart; } } });
  if (!S.me || S.me.status !== 'approved' || !matchMedia('(min-width: 1101px)').matches || ['inbox'].includes(S.view)) { if (d) d.innerHTML = ''; return; }
  if (!d) { d = document.createElement('div'); d.id = 'msg-dock'; document.body.appendChild(d); }
  const convs = conversations(), un = unreadMessages();
  const q = DOCK.q.toLowerCase();
  let list = q ? D().members.filter(m => m.status === 'approved' && m.id !== meId() && m.full_name.toLowerCase().includes(q)).map(m => convs.find(c => c.id === m.id) || { id: m.id, last: null, unread: 0 })
    : convs.filter(c => DOCK.tab === 'focused' ? focusedConv(c) || c.unread : !focusedConv(c) && !c.unread);
  const chats = DOCK.chats.filter(id => member(id)).slice(0, 2);
  d.innerHTML = `${chats.map(id => chatWin(id)).join('')}
    <div class="dock ${DOCK.open ? 'open' : ''}">
      <div class="dock-head" data-toggle>${avatarP(meId())}<b>Messaging</b>${un ? `<em>${un}</em>` : ''}<span class="dock-acts"><button title="New message" data-new>✎</button><button title="${DOCK.open ? 'Minimise' : 'Open'}" data-tg>${DOCK.open ? '⌄' : '⌃'}</button></span></div>
      ${DOCK.open ? `<div class="dock-search"><input type="search" placeholder="Search family…" value="${esc(DOCK.q)}" data-q></div>
        <div class="dock-tabs"><button class="${DOCK.tab === 'focused' ? 'on' : ''}" data-tab="focused">Focused</button><button class="${DOCK.tab === 'other' ? 'on' : ''}" data-tab="other">Other</button></div>
        <div class="dock-list">${list.map(c => { const last = c.last; return `<button class="dock-c ${c.unread ? 'unread' : ''}" data-open="${c.id}">${avatarP(c.id, 'md')}<span><b>${esc(memberName(c.id))}</b><small>${last ? `${last.sender_id === meId() ? 'You' : esc(firstOf(c.id))}: ${last.attachment_ref && !last.body ? '📎 sent an attachment' : esc(last.body.slice(0, 70))}` : esc(houseLabel(member(c.id)?.child_house_id))}</small></span><em>${last ? shortDate(last.created_at) : ''}${c.unread ? `<i>${c.unread}</i>` : ''}</em></button>`; }).join('') || `<div class="dock-empty">${q ? 'No one found.' : DOCK.tab === 'focused' ? 'Your conversations will show here. Search above to say hello.' : 'Nothing here.'}</div>`}</div>` : ''}
    </div>`;
  hydrateImages(d);
  const dk = d.querySelector('.dock');
  dk.querySelector('[data-toggle]').onclick = (e) => { if (e.target.closest('[data-new]')) return; DOCK.open = !DOCK.open; saveDock(); renderDock(); };
  dk.querySelector('[data-new]').onclick = (e) => { e.stopPropagation(); DOCK.open = true; DOCK.tab = 'focused'; saveDock(); renderDock(); setTimeout(() => d.querySelector('[data-q]')?.focus(), 30); };
  const qi = dk.querySelector('[data-q]'); if (qi) qi.oninput = () => { DOCK.q = qi.value; clearTimeout(DOCK.t); DOCK.t = setTimeout(() => { renderDock(); const i = document.querySelector('#msg-dock [data-q]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 200); };
  dk.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { DOCK.tab = b.dataset.tab; saveDock(); renderDock(); });
  dk.querySelectorAll('[data-open]').forEach(b => b.onclick = () => openChat(b.dataset.open));
  d.querySelectorAll('.chat-win').forEach(w => { const ta = w.querySelector('textarea'); if (ta && DRAFTS[w.dataset.w]) ta.value = DRAFTS[w.dataset.w]; wireChat(w); });
  if (focusId) { const ta = d.querySelector(`.chat-win[data-w="${focusId}"] textarea`); if (ta) { ta.focus({ preventScroll: true }); try { ta.setSelectionRange(caret, caret); } catch (_) {} } }
}
const shortDate = (t) => { const d = new Date(t), n = new Date(); return d.toDateString() === n.toDateString() ? d.toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('en-ZA', { month: 'short', day: 'numeric' }); };
function openChat(id) {
  if (!id || id === meId()) return;
  if (!matchMedia('(min-width: 1101px)').matches || S.view === 'inbox') return openInbox(id);
  DOCK.chats = [id, ...DOCK.chats.filter(x => x !== id)].slice(0, 2); DOCK.min[id] = false; saveDock(); renderDock();
  setTimeout(() => document.querySelector(`.chat-win[data-w="${id}"] textarea`)?.focus(), 50);
}
function msgBubble(x) {
  const att = x.attachment_ref ? (isAudio(x.attachment_ref) ? `<audio controls preload="none" data-src="${esc(x.attachment_ref)}"></audio>` : isVideo(x.attachment_ref) ? `<button class="msg-att video" data-att="${esc(x.attachment_ref)}"><span class="gal-play">▶</span></button>` : `<button class="msg-att" data-img="${esc(x.attachment_ref)}" data-att="${esc(x.attachment_ref)}"></button>`) : '';
  const st = stickerHTML(x.sticker, 'big');
  return `<div class="ib-w ${x.sender_id === meId() ? 'me' : ''}" data-msg="${x.id}"><div class="ib-m ${x.sender_id === meId() ? 'me' : ''} ${st ? 'stk' : ''}">${msgQuote(x)}${att}${st}${x.body && !st ? `<p>${linkify(x.body)}</p>` : ''}<small>${new Date(x.created_at).toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' })}${x.sender_id === meId() ? (x.read_at ? ' · ✓✓' : ' · ✓') : ''}</small></div>${msgExtras(x)}</div>`;
}
function chatWin(id) {
  const msgs = (D().messages || []).filter(x => (x.sender_id === id && x.recipient_id === meId()) || (x.sender_id === meId() && x.recipient_id === id)).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at))).slice(-60);
  const unread = msgs.filter(x => x.sender_id === id && !x.read_at).length;
  return `<div class="chat-win ${DOCK.min[id] ? 'min' : ''}" data-w="${id}">
    <div class="chat-head" data-min>${avatarP(id)}<span><b>${esc(memberName(id))}</b><small>${lastSeenText(id)}</small></span>${unread ? `<em>${unread}</em>` : ''}<span class="dock-acts"><button title="Appreciate" data-star>⭐</button><button title="Open profile" data-prof>👤</button><button title="Close" data-close>✕</button></span></div>
    ${DOCK.min[id] ? '' : `<div class="chat-body">${msgs.map(msgBubble).join('') || `<div class="ib-empty"><span>👋🏾</span><small>Say hello to ${esc(firstOf(id))}</small></div>`}</div>
    ${replyBarHTML(id)}<form class="chat-send"><label class="chat-att" title="Attach a photo, video or audio">📎<input type="file" accept="image/*,video/*,audio/*" hidden></label><button type="button" class="chat-att" data-emo title="Emojis, animations and GIFs" aria-label="Emojis, animations and GIFs">😊</button><textarea rows="1" maxlength="4000" placeholder="Write a message…"></textarea><button class="btn btn-gold xs" type="submit">Send</button></form>`}
  </div>`;
}
function wireChat(w) {
  const id = w.dataset.w;
  w.querySelector('[data-min]').onclick = (e) => { if (e.target.closest('button')) return; DOCK.min[id] = !DOCK.min[id]; saveDock(); renderDock(); };
  w.querySelector('[data-close]').onclick = () => { DOCK.chats = DOCK.chats.filter(x => x !== id); saveDock(); renderDock(); };
  w.querySelector('[data-prof]').onclick = () => openProfile(id);
  w.querySelector('[data-star]').onclick = () => giveStars(id);
  const body = w.querySelector('.chat-body'); if (body) { body.scrollTop = body.scrollHeight; wireAttachments(body); wireMessages(body); }
  if (!DOCK.min[id] && (D().messages || []).some(x => x.sender_id === id && x.recipient_id === meId() && !x.read_at)) S.api.markRead(id).then(() => { (D().messages || []).forEach(x => { if (x.sender_id === id && x.recipient_id === meId()) x.read_at = x.read_at || new Date().toISOString(); }); renderChrome(); }).catch(() => {});
  const f = w.querySelector('.chat-send'); if (!f) return;
  const ta = f.querySelector('textarea');
  ta.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); f.requestSubmit(); } };
  ta.oninput = () => { ta.style.height = 'auto'; ta.style.height = Math.min(110, ta.scrollHeight) + 'px'; };
  f.querySelector('[data-emo]').onclick = () => chatPicker(id, () => document.querySelector(`.chat-win[data-w="${id}"] textarea`));
  f.querySelector('input[type=file]').onchange = async (e) => { const file = e.target.files[0]; e.target.value = ''; if (file) await sendWithAttachment(id, ta.value.trim(), file); };
  f.onsubmit = async (e) => { e.preventDefault(); const v = ta.value.trim(); if (!v) return nudgeEmpty(ta, 'Type a message first.'); ta.disabled = true; try { await sendMessageTo(id, v); ta.value = ''; DRAFTS[id] = ''; renderDock(); refresh(); } catch (er) { ta.disabled = false; toast(er.message, true); } };
}
async function sendWithAttachment(to, text, file) {
  if (file.size > 50 * 1024 * 1024) return toast('Please choose a file under 50 MB.', true);
  const f = /^image\//.test(file.type) ? await shrinkImage(file) : file;
  await act(async () => { const ref = await S.api.uploadFile('media', f); await sendMessageTo(to, text, ref); DRAFTS[to] = ''; const t = document.querySelector(`.chat-win[data-w="${to}"] textarea`); if (t) t.value = ''; }, 'Sent.');
  renderDock(); if (S.view === 'inbox') renderView();
}
function wireAttachments(root) {
  root.querySelectorAll('[data-att]').forEach(b => b.onclick = () => openLightbox([{ ref: b.dataset.att, kind: b.classList.contains('video') ? 'video' : 'photo' }]));
  root.querySelectorAll('audio[data-src]').forEach(async a => { a.src = await resolveUrl(a.dataset.src); });
  hydrateImages(root);
}
const isAudio = (ref) => /\.(mp3|m4a|aac|wav|ogg|oga|opus|amr|weba)$/i.test(String(ref || '').split('?')[0]) || /^data:audio\//.test(ref || '');

// ---------------- Polls ----------------
function pollHTML(p) {
  if (!p.poll?.options) return '';
  const votes = (D().votes || []).filter(v => v.post_id === p.id), mine = votes.find(v => v.member_id === meId()), n = votes.length;
  return `<div class="poll">${p.poll.options.map((o, i) => { const c = votes.filter(v => v.option === i).length, pct = n ? Math.round(c / n * 100) : 0;
    return `<button class="poll-opt ${mine?.option === i ? 'mine' : ''}" data-vote="${i}"><i style="width:${mine ? pct : 0}%"></i><span>${mine?.option === i ? '✓ ' : ''}${esc(o)}</span>${mine ? `<b>${pct}%</b>` : ''}</button>`; }).join('')}
    <small>${n} vote${n === 1 ? '' : 's'}${mine ? ' · tap another option to change your vote' : ' · tap to vote'}</small></div>`;
}
function wirePolls(root) {
  root.querySelectorAll('[data-post]').forEach(el => el.querySelectorAll('[data-vote]').forEach(b => b.onclick = async () => { await act(() => S.api.vote(el.dataset.post, Number(b.dataset.vote))); }));
}
let composerPoll = null;
function togglePoll() {
  composerPoll = composerPoll ? null : ['', ''];
  renderPollEditor();
}
function renderPollEditor() {
  const box = $('#cmp-poll'); if (!box) return;
  box.innerHTML = composerPoll ? `<div class="poll-edit"><b>📊 Poll options</b>${composerPoll.map((o, i) => `<input maxlength="80" placeholder="Option ${i + 1}" value="${esc(o)}" oninput="composerPoll[${i}]=this.value">`).join('')}
    <div style="display:flex;gap:6px">${composerPoll.length < 6 ? '<button class="btn btn-ghost xs" onclick="composerPoll.push(\'\');renderPollEditor()">＋ Option</button>' : ''}<button class="btn btn-ghost xs" onclick="composerPoll=null;renderPollEditor()">Remove poll</button></div></div>` : '';
}

// ---------------- Memories of a person (photos, videos, audio) ----------------
function memoriesOf(pid) { return (D().media || []).filter(x => x.person_id === pid); }
function memoriesModal(pid) {
  const p = person(pid); if (!p) return;
  const draw = () => {
    const list = memoriesOf(pid);
    return `<div class="modal-head"><h3>${p.is_deceased ? '🕯️' : '📸'} Memories of ${esc(p.full_name)}</h3><button class="x" data-x>✕</button></div>
      <p class="t-muted" style="margin:0 0 12px;font-size:13px">${p.is_deceased ? 'Photos, videos and voice recordings so the young ones can see and hear who they were.' : 'Photos, videos and recordings of this family member.'} Say what was happening and who is in each one.</p>
      ${list.length ? `<div class="mem-grid">${list.map((x, i) => `<div class="mem-it ${x.kind}"><button class="gal-i ${x.kind}" ${x.kind === 'photo' ? `data-img="${esc(x.ref)}"` : ''} data-i="${i}">${x.kind === 'video' ? '<span class="gal-play">▶</span>' : x.kind === 'audio' ? '<span class="gal-play">🎙️</span>' : ''}</button>
          <div class="mem-cap">${x.caption ? `<b>${esc(x.caption)}</b>` : ''}${x.people_in ? `<small>👥 ${esc(x.people_in)}</small>` : ''}${x.taken_on ? `<small>📅 ${esc(x.taken_on)}</small>` : ''}<small>Shared by ${esc(memberName(x.owner_id))}</small></div></div>`).join('')}</div>`
        : '<div class="empty">No memories shared yet. Be the first.</div>'}
      <div class="mem-add card pad">
        <b>Share a memory</b>
        <label class="field"><span>Photo, video or audio recording</span><input type="file" accept="image/*,video/*,audio/*" data-f></label>
        <label class="field"><span>What was happening?</span><textarea rows="2" maxlength="2000" data-cap placeholder="e.g. Gogo singing at uncle Sipho's wedding in Bulawayo"></textarea></label>
        <div class="form-grid"><label class="field"><span>Who is in it?</span><input maxlength="500" data-who placeholder="e.g. Gogo Julia, Sipho, Thandi (as a baby)"></label>
          <label class="field"><span>When?</span><input maxlength="40" data-when placeholder="e.g. 1995 or Christmas 1988"></label></div>
        <label class="check-pill toggle" style="font-size:12.5px;color:var(--text)"><input type="checkbox" data-wall checked><span></span> Also share it on the family wall</label>
        <div class="modal-actions" style="position:static;margin:10px 0 0;padding:0;border:0;background:none"><button class="btn btn-gold" data-up>Share memory</button></div>
      </div>`;
  };
  const m = openModal(draw(), { wide: true });
  const wire = () => {
    hydrateImages(m);
    m.querySelectorAll('[data-x]').forEach(b => b.onclick = () => closeModal(m));
    m.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const list = memoriesOf(pid); openLightbox(list.map(x => ({ ref: x.ref, kind: x.kind, caption: [x.caption, x.people_in && 'With: ' + x.people_in, x.taken_on].filter(Boolean).join(' · '), by: x.owner_id, at: x.created_at })), Number(b.dataset.i)); });
    m.querySelector('[data-up]').onclick = async () => {
      const file = m.querySelector('[data-f]').files[0]; if (!file) return toast('Choose a photo, video or audio file.', true);
      const cap = m.querySelector('[data-cap]').value.trim(), who = m.querySelector('[data-who]').value.trim(), when = m.querySelector('[data-when]').value.trim(), wall = m.querySelector('[data-wall]').checked;
      if (!cap) return toast('Please say what was happening.', true);
      const ok = await act(async () => {
        const [row] = await uploadMediaFiles([file], cap, { person_id: pid, people_in: who || null, taken_on: when || null });
        if (wall && row) await S.api.addPost({ body: `${p.is_deceased ? '🕯️' : '📸'} A memory of ${p.full_name}${when ? ` (${when})` : ''}: ${cap}${who ? `\nWith: ${who}` : ''}`, media_ref: row.ref });
      }, 'Memory shared. Thank you. 🤍');
      if (ok) { const c = m.querySelector('.modal-card'); c.innerHTML = draw(); wire(); }
    };
  };
  wire();
}

// ---------------- Message the administrators ----------------
function adminsFor(me = S.me) {
  const ad = D().members.filter(x => x.status === 'approved' && x.id !== me.id && (['super_user', 'clan_admin'].includes(x.role) || (x.role === 'country_admin' && x.admin_region === me.region_code)));
  return ad;
}
function messageAdmins() {
  const ad = adminsFor();
  if (!ad.length) return toast('No administrators are available to message yet.', true);
  const m = openModal(`<div class="modal-head"><h3>✉️ Message the administrators</h3><button class="x" data-x>✕</button></div>
    <p class="t-muted" style="margin:0 0 10px;font-size:13px">Your message goes privately to: ${ad.map(x => `<b>${esc(x.full_name)}</b>`).join(', ')}. Each of them can reply to you directly in Messages.</p>
    <label class="field"><span>Topic</span><select data-topic><option>A question</option><option>A payment</option><option>The family tree</option><option>A problem with the portal</option><option>An idea or suggestion</option><option>Something sensitive</option></select></label>
    <label class="field"><span>Message</span><textarea rows="5" maxlength="3800" data-msg placeholder="Write your message…"></textarea></label>
    <label class="field"><span>Attach a photo, video or audio (optional)</span><input type="file" accept="image/*,video/*,audio/*" data-f></label>
    <div class="modal-actions"><button class="btn btn-ghost" data-x>Cancel</button><button class="btn btn-gold" data-send>Send to administrators</button></div>`);
  m.querySelectorAll('[data-x]').forEach(b => b.onclick = () => closeModal(m));
  m.querySelector('[data-send]').onclick = async () => {
    const body = m.querySelector('[data-msg]').value.trim(), topic = m.querySelector('[data-topic]').value, file = m.querySelector('[data-f]').files[0];
    if (!body) return toast('Write your message first.', true);
    const ok = await act(async () => {
      let ref = null; if (file) ref = await S.api.uploadFile('media', /^image\//.test(file.type) ? await shrinkImage(file) : file);
      for (const a of ad) await S.api.sendMessage(a.id, `📨 To the administrators · ${topic}\n\n${body}`, ref);
    }, `Sent to ${ad.length} administrator${ad.length === 1 ? '' : 's'}. They will reply in Messages.`);
    if (ok) closeModal(m);
  };
}

// Badges are icons: tapping one says what it means (phones have no hover tooltip)
document.addEventListener('click', (e) => {
  const b = e.target.closest('.badge[title]'); if (!b || b.closest('button, a')) return;
  e.stopPropagation(); toast(b.title);
}, true);
