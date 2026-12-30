/* STORIES · REELS · PREPARING VIDEOS
   Stories show for 24 hours at the top of the Family Wall; the author can keep one on their profile.
   A reel is a Family Wall post with a video, so reactions, comments and stars are the same as on the wall.
   Videos are made small on the device before they are sent, which keeps the portal quick and its storage free. */
'use strict';

const STORY_MAX = 60, REEL_MAX = 90, STORY_SECONDS = 6, STORY_GRACE = 7 * 864e5;
const STORY_BG = ['gold', 'teal', 'night', 'rose', 'forest', 'royal'];
const HAND_ICON = {
  play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none"/>', pause: '<path d="M8 5v14M16 5v14"/>',
  sound: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4 4 0 010 6M18 6.5a8 8 0 010 11"/>', mute: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>', up: '<path d="M6 15l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>', left: '<path d="M15 18l-6-6 6-6"/>', right: '<path d="M9 18l6-6-6-6"/>',
  dots: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>', eye: '<path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'
};
const hIcon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${HAND_ICON[k]}</svg>`;
let mediaMuted = false;
const modalOpen = () => !!document.querySelector('#modal-root .modal, .lb');
const typingNow = () => /INPUT|TEXTAREA/.test(document.activeElement?.tagName || '');

// ---------------- Stories: who has what ----------------
const storyLive = (s) => new Date(s.expires_at).getTime() > Date.now();
const allStories = () => (D().stories || []).filter(s => member(s.author_id));
const storySeen = (s) => s.author_id === meId() || (D().storyViews || []).some(v => v.story_id === s.id && v.viewer_id === meId());
const byTime = (a, b) => String(a.created_at).localeCompare(String(b.created_at));
// One group per person: mine first, then people with something new, newest first
function storyGroups() {
  const map = new Map();
  allStories().filter(storyLive).sort(byTime).forEach(s => { if (!map.has(s.author_id)) map.set(s.author_id, []); map.get(s.author_id).push(s); });
  return [...map].map(([id, items]) => ({ id, items, unseen: items.some(s => !storySeen(s)), last: items[items.length - 1].created_at }))
    .sort((a, b) => (b.id === meId()) - (a.id === meId()) || b.unseen - a.unseen || String(b.last).localeCompare(String(a.last)));
}
const storyFace = (s) => s.kind === 'text' ? `<span class="st-words bg-${s.bg || 'gold'}">${esc((s.body || '').slice(0, 80))}</span>`
  : `<span class="fb-story-img" ${s.poster_ref || s.kind === 'photo' ? `data-img="${esc(s.poster_ref || s.ref)}"` : ''}></span>`;
function storiesBarHTML(photos) {
  const groups = storyGroups();
  return `<div class="fb-stories" aria-label="Stories">
    <button class="fb-story st-add" onclick="createStory()"><span class="fb-story-img" ${S.me.avatar_url ? `data-img="${esc(S.me.avatar_url)}"` : ''}></span><i>＋</i><b>Add a story</b></button>
    ${groups.map(g => `<button class="fb-story st-live ${g.unseen ? 'new' : 'seen'}" onclick="openStories('${g.id}')" aria-label="Story from ${esc(memberName(g.id))}">${storyFace(g.items.find(s => !storySeen(s)) || g.items[g.items.length - 1])}${memberAvatar(g.id, 'xs')}<b>${g.id === meId() ? 'Your story' : esc(firstOf(g.id))}</b></button>`).join('')}
    ${photos.map(x => `<button class="fb-story" onclick="S.profTab='gallery';openProfile('${x.owner_id}')" aria-label="Gallery photo from ${esc(memberName(x.owner_id))}"><span class="fb-story-img" data-img="${esc(x.ref)}"></span>${memberAvatar(x.owner_id, 'xs')}<b>${esc(firstOf(x.owner_id))}<small>Gallery</small></b></button>`).join('')}</div>`;
}
// On a profile: stories the member kept, and for yourself also the ones that ended in the last week
function keptStories(id) { return allStories().filter(s => s.author_id === id && (s.kept || id === meId())).sort(byTime).reverse(); }
function keptStoriesHTML(id) {
  const list = keptStories(id); if (!list.length) return '';
  return `<div class="card pad st-kept"><div class="section-title"><span>Stories</span><em>${id === meId() ? 'Keep the ones you love' : 'Kept by ' + esc(firstOf(id))}</em></div>
    <div class="fb-stories">${list.map(s => `<button class="fb-story" onclick="openKeptStories('${id}','${s.id}')">${storyFace(s)}<b>${s.kept ? '📌 Kept' : storyLive(s) ? 'Live' : 'Ended'}<small>${fmtDate(s.created_at, { day: 'numeric', month: 'short' })}</small></b></button>`).join('')}</div>
    ${id === meId() ? '<p class="t-muted st-note">A story that ended is only visible to you. It is removed for good after 7 days unless you keep it.</p>' : ''}</div>`;
}
// Stories that ended more than a week ago and were not kept give their space back
let storyTidied = false;
async function tidyStories() {
  if (storyTidied || !S.me || !S.data?.stories) return; storyTidied = true;
  for (const s of allStories().filter(x => x.author_id === meId() && !x.kept && Date.now() - new Date(x.expires_at) > STORY_GRACE)) { try { await S.api.deleteStory(s.id); } catch (_) {} }
}

// ---------------- Story viewer ----------------
let SV = null;
function openStories(authorId) { const g = storyGroups(), i = g.findIndex(x => x.id === authorId); if (i >= 0) startStories(g, i, Math.max(0, g[i].items.findIndex(s => !storySeen(s)))); }
function openKeptStories(id, storyId) { const items = keptStories(id).reverse(); startStories([{ id, items }], 0, Math.max(0, items.findIndex(s => s.id === storyId))); }
function startStories(groups, gi, si) {
  closeStories();
  const o = document.createElement('div'); o.className = 'sv'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Stories'); document.body.appendChild(o);
  SV = { o, groups, gi, si, t: 0, last: 0, held: false, paused: false, seq: 0 };
  document.addEventListener('keydown', storyKey);
  requestAnimationFrame(() => o.classList.add('open'));
  showStory(); requestAnimationFrame(storyTick);
}
function closeStories() {
  if (!SV) return; const o = SV.o; SV = null; document.removeEventListener('keydown', storyKey);
  o.querySelector('video')?.pause(); o.remove();
  if (S.view === 'board' || S.view === 'profile') renderView();
}
function storyKey(e) {
  if (!SV || modalOpen()) return;
  if (e.key === 'Escape') return closeStories();
  if (typingNow()) return;
  if (e.key === 'ArrowRight') stepStory(1); else if (e.key === 'ArrowLeft') stepStory(-1);
  else if (e.key === ' ') { e.preventDefault(); SV.paused = !SV.paused; storyPlayState(); }
}
// Six quick reactions; one chosen from the full list takes the last place
const storyEmojis = (mine) => { const l = RX_ORDER.filter(e => e !== '👎').slice(0, 6); return mine && !l.includes(mine) ? [...l.slice(0, 5), mine] : l; };
const curStory = () => SV?.groups[SV.gi]?.items[SV.si];
function stepStory(d) {
  if (!SV) return;
  if (d < 0 && SV.t > 2 && SV.si === 0 && SV.gi === 0) return showStory();
  SV.si += d;
  if (SV.si >= SV.groups[SV.gi].items.length) { SV.gi++; SV.si = 0; }
  else if (SV.si < 0) { if (SV.gi > 0) { SV.gi--; SV.si = SV.groups[SV.gi].items.length - 1; } else SV.si = 0; }
  if (SV.gi >= SV.groups.length) return closeStories();
  showStory();
}
async function showStory() {
  const v = SV, s = curStory(), g = v.groups[v.gi], mine = s.author_id === meId(), seq = ++v.seq;
  v.t = 0; v.last = 0; v.ready = s.kind === 'text'; v.paused = false; v.held = false;
  const views = (D().storyViews || []).filter(x => x.story_id === s.id && x.viewer_id !== meId()), myRx = (D().storyViews || []).find(x => x.story_id === s.id && x.viewer_id === meId())?.emoji;
  v.o.innerHTML = `
    <button class="sv-side prev" data-sv="prev" aria-label="Previous story">${hIcon('left')}</button>
    <div class="sv-box ${s.kind}">
      <div class="sv-media">${s.kind === 'text' ? `<div class="sv-text bg-${s.bg || 'gold'}"><p>${linkify(s.body)}</p></div>` : '<div class="lb-spin"></div>'}</div>
      <button class="sv-tap l" data-sv="prev" tabindex="-1" aria-hidden="true"></button><button class="sv-tap r" data-sv="next" tabindex="-1" aria-hidden="true"></button>
      <div class="sv-top"><div class="sv-bars">${g.items.map((_, i) => `<i class="${i < v.si ? 'done' : ''}"><b></b></i>`).join('')}</div>
        <div class="sv-head"><button class="sv-who" data-sv="who">${memberAvatar(s.author_id, 'sm')}<span><b>${mine ? 'Your story' : esc(memberName(s.author_id))}</b><small>${s.kept && !storyLive(s) ? fmtDate(s.created_at) : timeAgo(s.created_at)}</small></span></button>
          <button class="sv-ic" data-sv="pause" aria-label="Pause">${hIcon('pause')}</button>${s.kind === 'video' ? `<button class="sv-ic" data-sv="mute" aria-label="Sound">${hIcon(mediaMuted ? 'mute' : 'sound')}</button>` : ''}
          ${mine || can.rank() >= 4 ? `<button class="sv-ic" data-sv="menu" aria-label="Story options">${hIcon('dots')}</button>` : ''}<button class="sv-ic" data-sv="close" aria-label="Close">${hIcon('close')}</button></div></div>
      <div class="sv-foot">${s.kind !== 'text' && s.body ? `<div class="sv-cap">${linkify(s.body)}</div>` : ''}
        ${mine ? `<button class="sv-seen" data-sv="views">${hIcon('eye')}<span>${views.length ? `Seen by ${views.length}` : 'No one has seen this yet'}</span>${[...new Set(views.map(x => x.emoji).filter(Boolean))].join('')}</button>`
          : `<div class="sv-rx">${storyEmojis(myRx).map(e => `<button data-srx="${e}" class="${myRx === e ? 'on' : ''}" aria-label="${RX_LABEL[e] || 'Your reaction'}">${e}</button>`).join('')}<button data-smore aria-label="More emojis">＋</button></div>
             <form class="sv-reply"><input maxlength="1000" placeholder="Reply privately to ${esc(firstOf(s.author_id))}…" enterkeyhint="send"><button type="submit" aria-label="Send reply">➤</button></form>`}</div>
    </div>
    <button class="sv-side next" data-sv="next" aria-label="Next story">${hIcon('right')}</button>`;
  hydrateImages(v.o); wireStory(v, s);
  if (!mine && !storySeen(s)) { S.data.storyViews = [...(D().storyViews || []), { story_id: s.id, viewer_id: meId(), emoji: null, at: new Date().toISOString() }]; v.viewed = S.api.viewStory(s.id).catch(() => {}); }
  if (s.kind === 'text') return;
  const url = await resolveUrl(s.ref); if (SV !== v || v.seq !== seq) return;
  const box = v.o.querySelector('.sv-media'), fail = () => { if (SV === v && v.seq === seq) { box.innerHTML = '<div class="lb-err">This story could not be opened on this device.</div>'; v.ready = true; } };
  if (!url) return fail();
  if (s.kind === 'photo') { const ok = await loadImg(url); if (SV !== v || v.seq !== seq) return; if (!ok) return fail(); box.innerHTML = `<div class="sv-blur" style="background-image:url('${esc(url)}')"></div><img src="${esc(url)}" alt="${esc(s.body || 'Story photo')}">`; v.ready = true; }
  else {
    box.innerHTML = '<video playsinline preload="auto"></video><div class="lb-spin"></div>'; const vid = box.querySelector('video');
    vid.onplaying = () => { box.querySelector('.lb-spin')?.remove(); v.ready = true; }; vid.onended = () => { if (SV === v && v.seq === seq) stepStory(1); }; vid.onerror = fail;
    vid.src = url; playWithSound(vid, () => setMuteIcon(v.o)); storyPlayState();
  }
}
// Phones may refuse sound until the screen is touched: then it plays quietly and the sound button is there
function playWithSound(vid, changed) {
  vid.muted = mediaMuted;
  return vid.play().catch(e => { if (e.name !== 'NotAllowedError') return; vid.muted = true; changed?.(); return vid.play().catch(() => {}); });
}
function setMuteIcon(o) { const vid = o.querySelector('.rl-slide.on video, .sv-media video'); o.querySelectorAll('[data-sv="mute"], [data-rl="mute"]').forEach(b => { b.innerHTML = hIcon((vid ? vid.muted : mediaMuted) ? 'mute' : 'sound') + (b.dataset.rl ? '<span>Sound</span>' : ''); }); }
const storyStopped = () => !SV || SV.held || SV.paused || document.hidden || modalOpen() || SV.o.contains(document.activeElement) && typingNow();
function storyPlayState() {
  if (!SV) return; const stop = storyStopped(), vid = SV.o.querySelector('.sv-media video');
  if (vid && vid.readyState > 1) { if (stop && !vid.paused) vid.pause(); else if (!stop && vid.paused && !vid.ended) vid.play().catch(() => {}); }
  const b = SV.o.querySelector('[data-sv="pause"]'), k = SV.paused ? 'play' : 'pause'; if (b && b.dataset.k !== k) { b.dataset.k = k; b.innerHTML = hIcon(k); b.setAttribute('aria-label', SV.paused ? 'Play' : 'Pause'); }
}
function storyTick(now) {
  const v = SV; if (!v) return;
  const dt = v.last ? Math.min(.25, (now - v.last) / 1000) : 0; v.last = now; storyPlayState();
  const s = curStory(), bar = v.o.querySelectorAll('.sv-bars b')[v.si];
  if (s && bar) {
    const vid = v.o.querySelector('.sv-media video'); let p;
    if (s.kind === 'video' && vid) p = isFinite(vid.duration) && vid.duration ? vid.currentTime / vid.duration : Math.min(.95, vid.currentTime / STORY_MAX);
    else { if (v.ready && !storyStopped()) v.t += dt; p = v.t / Math.max(STORY_SECONDS, (s.body || '').length / 15); }
    bar.style.transform = `scaleX(${Math.min(1, p || 0)})`;
    if (p >= 1 && !(s.kind === 'video' && vid)) stepStory(1);
  }
  if (SV) requestAnimationFrame(storyTick);
}
function wireStory(v, s) {
  const mine = s.author_id === meId();
  let down = 0;
  v.o.querySelectorAll('.sv-tap').forEach(b => {
    b.addEventListener('pointerdown', () => { down = Date.now(); v.held = true; });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => b.addEventListener(ev, () => { v.held = false; }));
    b.addEventListener('contextmenu', e => e.preventDefault());
  });
  v.o.onclick = (e) => {
    if (e.target === v.o) return closeStories();
    const b = e.target.closest('[data-sv]'); if (!b) return; const k = b.dataset.sv;
    if ((k === 'prev' || k === 'next')) { if (typingNow()) return document.activeElement.blur(); if (b.classList.contains('sv-tap') && Date.now() - down > 350) return; stepStory(k === 'next' ? 1 : -1); }
    if (k === 'close') closeStories();
    if (k === 'pause') { v.paused = !v.paused; storyPlayState(); }
    if (k === 'mute') { const vid = v.o.querySelector('video'); mediaMuted = vid ? !vid.muted : !mediaMuted; if (vid) vid.muted = mediaMuted; setMuteIcon(v.o); }
    if (k === 'who') { closeStories(); openProfile(s.author_id); }
    if (k === 'views') storyViewers(s);
    if (k === 'menu') storyMenu(s, mine);
  };
  const react = async (e) => {
    const row = (D().storyViews || []).find(x => x.story_id === s.id && x.viewer_id === meId()), next = row?.emoji === e ? null : e;
    try { await v.viewed; await S.api.reactStory(s.id, next); if (row) row.emoji = next; if (SV === v && curStory() === s) { const all = [...v.o.querySelectorAll('[data-srx]')]; if (next && !all.some(x => x.dataset.srx === next)) { all[5].dataset.srx = next; all[5].textContent = next; } all.forEach(x => x.classList.toggle('on', x.dataset.srx === next)); } if (next) toast(`${next} sent to ${firstOf(s.author_id)}`); } catch (er) { toast(er.message, true); }
  };
  v.o.querySelectorAll('[data-srx]').forEach(b => b.onclick = () => react(b.dataset.srx));
  v.o.querySelector('[data-smore]')?.addEventListener('click', () => openEmojiPicker({ title: 'React with any emoji', onEmoji: react }));
  const f = v.o.querySelector('.sv-reply');
  if (f) f.onsubmit = async (e) => {
    e.preventDefault(); const i = f.querySelector('input'), t = i.value.trim(); if (!t) return nudgeEmpty(i, 'Write a reply first.');
    const about = (s.body || '').trim();
    try { await S.api.sendMessage(s.author_id, `↩ Reply to your story${about ? ` “${about.slice(0, 80)}${about.length > 80 ? '…' : ''}”` : ''}\n${t}`); i.value = ''; i.blur(); toast(`Sent to ${firstOf(s.author_id)} as a private message.`); } catch (er) { toast(er.message, true); }
  };
}
function storyViewers(s) {
  const views = (D().storyViews || []).filter(x => x.story_id === s.id && x.viewer_id !== meId() && member(x.viewer_id));
  const m = openModal(`<div class="modal-head"><h3>Seen by ${views.length}</h3><button class="x" data-x>✕</button></div><div class="pm-list">${views.map(x => `<button class="um-item" data-go="${x.viewer_id}">${memberAvatar(x.viewer_id, 'sm')}<span>${esc(memberName(x.viewer_id))}</span><b style="margin-left:auto;font-size:18px">${x.emoji || ''}</b></button>`).join('') || '<div class="empty">Family members who open your story will show here. Only you can see this list.</div>'}</div>`);
  m.querySelector('[data-x]').onclick = () => closeModal(m);
  m.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { closeModal(m); closeStories(); openProfile(b.dataset.go); });
}
function storyMenu(s, mine) {
  const m = openModal(`<div class="modal-head"><h3>Story</h3><button class="x" data-x>✕</button></div><div class="pm-list">
    ${mine ? `<button class="um-item" data-keep>📌 <span>${s.kept ? 'Take off my profile' : 'Keep on my profile'}</span></button><button class="um-item" data-add>＋ <span>Add another story</span></button>` : ''}
    <button class="um-item" data-del>🗑️ <span>Delete</span></button></div>`);
  m.querySelector('[data-x]').onclick = () => closeModal(m);
  m.querySelector('[data-keep]')?.addEventListener('click', async () => { closeModal(m); const kept = !s.kept; if (await act(() => S.api.keepStory(s.id, kept), kept ? 'Kept on your profile.' : 'Taken off your profile.')) s.kept = kept; });
  m.querySelector('[data-add]')?.addEventListener('click', () => { closeModal(m); closeStories(); createStory(); });
  m.querySelector('[data-del]').onclick = async () => { closeModal(m); if (await confirmBox('Delete this story?', 'It is removed for everyone.', 'Delete', true)) { closeStories(); act(() => S.api.deleteStory(s.id), 'Story deleted.'); } };
}

// ---------------- Adding a story ----------------
function createStory() {
  const m = openModal(`<div class="modal-head"><h3>Add a story</h3><button class="x" data-x>✕</button></div>
    <p class="t-muted" style="margin:0 0 14px">The whole family can see it for 24 hours. You can keep it on your profile afterwards.</p>
    <div class="st-pick"><label><i>📷</i><b>Photos</b><small>Up to 10</small><input type="file" accept="image/*" multiple hidden data-photos></label>
      <label><i>🎬</i><b>Video</b><small>Up to ${STORY_MAX} seconds</small><input type="file" accept="video/*" hidden data-video></label>
      <button data-words><i>✍🏾</i><b>Words</b><small>On a coloured page</small></button></div>`);
  m.querySelector('[data-x]').onclick = () => closeModal(m);
  m.querySelector('[data-photos]').onchange = (e) => { const f = [...e.target.files]; if (!f.length) return; closeModal(m); storyPhotos(f); };
  m.querySelector('[data-video]').onchange = (e) => { const f = e.target.files[0]; if (!f) return; closeModal(m); videoStudio(f, 'story'); };
  m.querySelector('[data-words]').onclick = () => { closeModal(m); storyWords(); };
}
function storyWords() {
  let bg = STORY_BG[0];
  const m = openModal(`<div class="modal-head"><h3>Share some words</h3><button class="x" data-x>✕</button></div>
    <div class="st-type bg-${bg}"><textarea maxlength="500" rows="5" placeholder="What would you like the family to know?" data-v></textarea></div>
    <div class="st-bgs" role="group" aria-label="Background">${STORY_BG.map(b => `<button class="bg-${b} ${b === bg ? 'on' : ''}" data-bg="${b}" aria-label="${b} background"></button>`).join('')}</div>
    <div class="modal-actions"><button class="btn btn-ghost" data-x>Cancel</button><button class="btn btn-gold" data-ok>Share story</button></div>`, { sticky: true });
  m.querySelectorAll('[data-x]').forEach(b => b.onclick = () => closeModal(m));
  m.querySelectorAll('[data-bg]').forEach(b => b.onclick = () => { bg = b.dataset.bg; m.querySelector('.st-type').className = 'st-type bg-' + bg; m.querySelectorAll('[data-bg]').forEach(x => x.classList.toggle('on', x === b)); });
  m.querySelector('[data-ok]').onclick = async () => { const t = m.querySelector('[data-v]'), v = t.value.trim(); if (!v) return nudgeEmpty(t, 'Write something first.'); if (await act(() => S.api.addStory({ kind: 'text', body: v, bg }), 'Your story is showing to the family.')) closeModal(m); };
}
function storyPhotos(files) {
  const ok = files.filter(f => /^image\//.test(f.type)).slice(0, 10); if (!ok.length) return toast('Please choose photos.', true);
  if (files.length > 10) toast('The first 10 photos are used.');
  const urls = ok.map(f => URL.createObjectURL(f));
  const m = openModal(`<div class="modal-head"><h3>${ok.length > 1 ? ok.length + ' photos' : 'Your photo'}</h3><button class="x" data-x>✕</button></div>
    <div class="st-photos">${urls.map((u, i) => `<div><img src="${u}" alt="Photo ${i + 1}"><label class="field"><input maxlength="500" placeholder="Add a caption (optional)" data-cap="${i}"></label></div>`).join('')}</div>
    <div class="modal-actions"><button class="btn btn-ghost" data-x>Cancel</button><button class="btn btn-gold" data-ok>Share ${ok.length > 1 ? 'stories' : 'story'}</button></div>`, { sticky: true });
  const done = () => { closeModal(m); urls.forEach(u => URL.revokeObjectURL(u)); };
  m.querySelectorAll('[data-x]').forEach(b => b.onclick = done);
  let next = 0;   // if the connection drops part-way, pressing Share again carries on with the ones left
  m.querySelector('[data-ok]').onclick = async () => {
    if (await act(async () => { for (; next < ok.length; next++) { const f = await shrinkImage(ok[next], 1440, .82); if (f.size > 50 * 1024 * 1024) throw new Error('Please choose a photo under 50 MB.'); await sendStory({ kind: 'photo', body: m.querySelector(`[data-cap="${next}"]`).value.trim() }, f); } }, 'Your story is showing to the family.')) done();
  };
}
async function sendStory(row, file, poster) {
  const refs = []; try {
    row.ref = await S.api.uploadFile('media', file); refs.push(row.ref);
    if (poster) { row.poster_ref = await S.api.uploadFile('media', poster); refs.push(row.poster_ref); }
    return await S.api.addStory(row);
  } catch (e) { S.api.removeFiles?.(refs); throw e; }
}

// ---------------- Preparing a video: choose the part to share, pick a cover, make it small ----------------
const waitFor = (el, ev, ms = 15000) => new Promise((res, rej) => { const t = setTimeout(() => end(rej, new Error('The video took too long to open.')), ms), ok = () => end(res), bad = () => end(rej, new Error('This device cannot open that video. Please try an MP4 video, or share it from the phone that recorded it.')); function end(f, v) { clearTimeout(t); el.removeEventListener(ev, ok); el.removeEventListener('error', bad); f(v); } el.addEventListener(ev, ok); el.addEventListener('error', bad); });
async function seekTo(v, t) { if (Math.abs(v.currentTime - t) < .01 && v.readyState > 1) return; const p = waitFor(v, 'seeked'); v.currentTime = t; await p; }
async function videoLength(v) { if (isFinite(v.duration)) return v.duration; const p = waitFor(v, 'durationchange'); v.currentTime = 1e7; await p; await seekTo(v, 0); return v.duration; }
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function videoType() { const t = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/webm;codecs=vp8,opus', 'video/webm']; return window.MediaRecorder && HTMLCanvasElement.prototype.captureStream ? t.find(x => MediaRecorder.isTypeSupported(x)) : null; }
function fitTo(v, max) { const s = Math.min(1, max / Math.max(v.videoWidth, v.videoHeight)); return [Math.round(v.videoWidth * s / 2) * 2, Math.round(v.videoHeight * s / 2) * 2]; }
async function videoCover(v) {
  const c = document.createElement('canvas'); [c.width, c.height] = fitTo(v, 960); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
  const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .8)); return b && new File([b], 'cover.jpg', { type: 'image/jpeg' });
}
// Plays the chosen part once and records it at phone size. It takes as long as the video lasts.
async function shrinkVideo(v, start, end, type, job, progress) {
  const c = document.createElement('canvas'); [c.width, c.height] = fitTo(v, 960); const g = c.getContext('2d');
  await seekTo(v, start); g.drawImage(v, 0, 0, c.width, c.height);
  const stream = c.captureStream(30);
  try { job.audio?.dest.stream.getAudioTracks().forEach(t => stream.addTrack(t)); } catch (_) {}
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 1200000, audioBitsPerSecond: 96000 }), parts = [];
  rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
  const stopped = new Promise((res, rej) => { rec.onstop = res; rec.onerror = () => rej(new Error('The video could not be prepared.')); });
  await v.play(); rec.start(1000);
  // Leaving the app pauses the work; it carries on when the member comes back
  const away = () => { if (rec.state === 'inactive') return; if (document.hidden) { v.pause(); if (rec.state === 'recording') rec.pause(); } else { if (rec.state === 'paused') rec.resume(); v.play().catch(() => {}); } };
  document.addEventListener('visibilitychange', away);
  try {
    let lastT = -1, lastMove = performance.now();
    await new Promise((res, rej) => { const step = () => {
      if (job.cancelled) return rej(new Error('cancelled'));
      if (v.currentTime !== lastT) { lastT = v.currentTime; lastMove = performance.now(); } else if (!document.hidden && performance.now() - lastMove > 12000) return rej(new Error('The video stopped while it was being prepared. Please try again.'));
      if (document.hidden) lastMove = performance.now();
      g.drawImage(v, 0, 0, c.width, c.height); progress(Math.min(1, (v.currentTime - start) / (end - start)));
      if (v.currentTime >= end - .03 || v.ended) return res(); requestAnimationFrame(step); }; step(); });
  } finally { document.removeEventListener('visibilitychange', away); v.pause(); if (rec.state !== 'inactive') rec.stop(); stream.getVideoTracks().forEach(t => t.stop()); }
  await stopped;
  const mime = type.split(';')[0], b = new Blob(parts, { type: mime }); if (b.size < 1000) throw new Error('The video could not be prepared.');
  return new File([b], 'video.' + (mime.includes('mp4') ? 'mp4' : 'webm'), { type: mime });
}
async function videoStudio(file, kind) {
  if (!/^video\//.test(file.type) && !isVideo(file.name)) return toast('Please choose a video.', true);
  const reel = kind === 'reel', max = reel ? REEL_MAX : STORY_MAX, url = URL.createObjectURL(file), job = {};
  const m = openModal(`<div class="modal-head"><h3>${reel ? 'New reel' : 'Video story'}</h3><button class="x" data-x>✕</button></div>
    <div class="vs"><div class="vs-stage"><video src="${url}" playsinline preload="auto"></video><button class="vs-play" data-play aria-label="Play">${hIcon('play')}</button><div class="vs-prog"><i></i><span></span></div></div>
    <div class="vs-form"><div class="vs-trim"><div class="vs-lab"><b>Choose the part to share</b><em data-len></em></div>
        <label>Start<input type="range" min="0" step="0.1" value="0" data-a></label><label>End<input type="range" min="0" step="0.1" value="0" data-b></label></div>
      <button class="btn btn-ghost sm" data-cover>🖼️ Use this moment as the cover</button>
      <label class="field"><span>${reel ? 'Tell the family about it' : 'Caption (optional)'}</span><textarea rows="3" maxlength="${reel ? 2000 : 500}" data-cap placeholder="${reel ? 'Who is in it, where and when' : 'Add a few words'}"></textarea></label>
      <p class="t-muted st-note">Up to ${max} seconds. The video is made smaller on this device first, so that it opens quickly for everyone. Please keep the app open until it is done.</p></div></div>
    <div class="modal-actions"><button class="btn btn-ghost" data-x>Cancel</button><button class="btn btn-gold" data-ok disabled>${reel ? 'Share reel' : 'Share story'}</button></div>`, { wide: true, sticky: true });
  const q = (s) => m.querySelector(s), v = q('video'), a = q('[data-a]'), b = q('[data-b]'), okB = q('[data-ok]');
  let len = 0, cover = null, working = false;
  const close = () => { job.cancelled = true; v.pause(); closeModal(m); try { job.audio?.ctx.close(); } catch (_) {} setTimeout(() => URL.revokeObjectURL(url), 500); };
  m.querySelectorAll('[data-x]').forEach(x => x.onclick = close);
  const label = () => { q('[data-len]').textContent = `${mmss(+a.value)} to ${mmss(+b.value)} · ${Math.round(b.value - a.value)} s`; };
  try {
    if (v.readyState < 1) await waitFor(v, 'loadedmetadata'); len = await videoLength(v);
    if (!v.videoWidth) throw new Error('This device cannot show that video. Please try an MP4 video.');
    if (v.readyState < 2) await waitFor(v, 'loadeddata');
  } catch (e) { close(); return toast(e.message, true); }
  if (!document.contains(m)) return;
  a.max = b.max = len; b.value = Math.min(len, max); label(); okB.disabled = false;
  const slide = (el) => { let s = +a.value, e = +b.value; if (el === a) { s = Math.min(s, Math.max(0, len - 1)); e = Math.min(Math.max(e, s + Math.min(1, len)), s + max); } else { e = Math.max(e, Math.min(1, len)); s = Math.max(Math.min(s, e - Math.min(1, len)), e - max, 0); } a.value = s; b.value = Math.min(len, e); v.pause(); v.currentTime = el === a ? +a.value : Math.max(0, +b.value - .05); label(); };
  a.oninput = () => slide(a); b.oninput = () => slide(b);
  q('[data-play]').onclick = () => { if (working) return; if (v.paused) { if (v.currentTime < +a.value || v.currentTime >= +b.value - .1) v.currentTime = +a.value; v.play().catch(() => {}); } else v.pause(); };
  v.onplay = v.onpause = () => m.classList.toggle('vs-playing', !v.paused);
  v.ontimeupdate = () => { if (!working && !v.paused && v.currentTime >= +b.value) v.pause(); };
  q('[data-cover]').onclick = async () => { v.pause(); cover = await videoCover(v); toast('Cover picture chosen.'); };
  okB.onclick = async () => {
    const cap = q('[data-cap]').value.trim(), start = +a.value, end = +b.value, trimmed = start > .15 || end < len - .15, type = videoType();
    const small = /\/(mp4|webm)$/.test(file.type) && file.size * 8 / len < 2400000;
    working = true; okB.disabled = a.disabled = b.disabled = q('[data-cover]').disabled = true; m.classList.add('vs-working');
    const say = (t, p) => { q('.vs-prog span').textContent = t; q('.vs-prog i').style.transform = `scaleX(${p})`; };
    say('Getting ready…', 0);
    try {
      let out = file;
      if (trimmed || !small) {
        if (!type) { if (trimmed) throw new Error(`This browser cannot shorten videos. Please choose one under ${max} seconds, or use Chrome, Edge or Safari.`); }
        else {
          // The sound goes into the recording, not to the speaker. This must start with the button press on phones.
          if (!job.audio) try { const ctx = new (window.AudioContext || window.webkitAudioContext)(), dest = ctx.createMediaStreamDestination(); ctx.createMediaElementSource(v).connect(dest); job.audio = { ctx, dest }; } catch (_) {}
          job.audio?.ctx.resume(); v.muted = false; const ready = v.play(); await ready; v.pause();
          if (!cover) { await seekTo(v, Math.min(end, start + .3)); cover = await videoCover(v); }
          out = await shrinkVideo(v, start, end, type, job, p => say(`Preparing your video ${Math.round(p * 100)}%`, p));
          if (!trimmed && out.size > file.size && file.type === 'video/mp4') out = file;
        }
      }
      if (!cover) { await seekTo(v, Math.min(end, start + .3)); cover = await videoCover(v); }
      if (job.cancelled) return;
      if (out.size > 50 * 1024 * 1024) throw new Error('This video is larger than 50 MB. Please choose a shorter part.');
      say('Sending to the family…', 1);
      if (reel) {
        const refs = [];
        try { const media_ref = await S.api.uploadFile('media', out); refs.push(media_ref); const poster_ref = cover ? await S.api.uploadFile('media', cover) : null; if (poster_ref) refs.push(poster_ref); await S.api.addPost({ body: cap || '🎬 Shared a reel', media_ref, poster_ref }); }
        catch (e) { S.api.removeFiles?.(refs); throw e; }
      } else await sendStory({ kind: 'video', body: cap }, out, cover);
      close(); toast(reel ? 'Your reel is on the Family Wall.' : 'Your story is showing to the family.'); await refresh();
    } catch (e) {
      if (job.cancelled) return; console.error(e); toast(e.message || 'The video could not be prepared.', true);
      working = false; okB.disabled = a.disabled = b.disabled = q('[data-cover]').disabled = false; m.classList.remove('vs-working');
    }
  };
}

// ---------------- Reels ----------------
const reelPosts = () => (D().posts || []).filter(p => p.media_ref && isVideo(p.media_ref) && member(p.author_id)).sort(byTime).reverse();
const reelCaption = (p) => p.kind === 'activity' ? [activityVerb(p), activityRest(p)].filter(Boolean).join(' ') : p.body;
function createReel() {
  const i = Object.assign(document.createElement('input'), { type: 'file', accept: 'video/*' });
  i.onchange = () => { if (i.files[0]) videoStudio(i.files[0], 'reel'); }; i.click();
}
function reelTile(p) {
  const n = (D().reactions || []).filter(r => r.post_id === p.id).length, c = (D().comments || []).filter(x => x.post_id === p.id).length;
  return `<button class="rl-tile" onclick="openReels('${p.id}')" aria-label="Reel from ${esc(memberName(p.author_id))}"><span class="rl-face" ${p.poster_ref ? `data-img="${esc(p.poster_ref)}"` : ''}></span><span class="rl-tri">${hIcon('play')}</span>
    <span class="rl-info">${memberAvatar(p.author_id, 'xs')}<b>${esc(firstOf(p.author_id))}</b><small>${esc(reelCaption(p).slice(0, 70))}</small><em>❤️ ${n} · 💬 ${c}</em></span></button>`;
}
// A row of reels inside the wall, after the second post
function placeReelsStrip(el) {
  const list = reelPosts().slice(0, 10), wall = el.querySelector('.wall'); if (!list.length || !wall || (S.wallFilter || 'all') !== 'all') return;
  const card = document.createElement('div'); card.className = 'card rl-strip';
  card.innerHTML = `<div class="fb-reco-h"><b>🎬 Reels</b><button class="link-btn" onclick="go('reels')">See all</button></div><div class="rl-row">${list.map(reelTile).join('')}</div>`;
  const posts = wall.querySelectorAll(':scope > .post'); if (posts[1]) posts[1].after(card); else wall.append(card);
}
let mediaBytes = null;
VIEW_RENDER.reels = (el) => {
  const mine = S.reelMine, list = reelPosts().filter(p => !mine || p.author_id === meId());
  el.innerHTML = `<div class="view-head"><div><div class="eyebrow">Family videos</div><h1 class="h-display">Reels</h1>
      <p class="sub">Short videos from the family. Swipe up for the next one, and react, comment or share as you do on the Family Wall.</p></div>
      <div class="head-actions"><button class="btn btn-gold shine" onclick="createReel()">🎬 New reel</button></div></div>
    <div class="toolbar"><div class="seg"><button class="${mine ? '' : 'on'}" onclick="S.reelMine=false;renderView()">Everyone</button><button class="${mine ? 'on' : ''}" onclick="S.reelMine=true;renderView()">Mine</button></div></div>
    ${list.length ? `<div class="rl-grid">${list.map(reelTile).join('')}</div>` : `<div class="card pad"><div class="empty">${mine ? 'You have not shared a reel yet.' : 'No reels yet. Be the first to share a family moment!'}</div></div>`}
    ${can.rank() >= 4 ? `<p class="t-muted st-note" id="rl-space">${mediaBytes === null ? '' : spaceText()}</p>` : ''}`;
  if (can.rank() >= 4 && mediaBytes === null && S.api.mediaSpace) S.api.mediaSpace().then(n => { mediaBytes = Number(n) || 0; const b = $('#rl-space'); if (b) b.textContent = spaceText(); }).catch(() => {});
};
const spaceText = () => `For administrators: photos, videos and proofs use ${mediaBytes < 1e8 ? (mediaBytes / 1e6).toFixed(1) + ' MB' : (mediaBytes / 1e9).toFixed(2) + ' GB'} of the portal's file space.`;

let RL = null;
function openReels(id) {
  closeReels(); const list = reelPosts(); if (!list.length) return;
  const o = document.createElement('div'); o.className = 'rl'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Reels');
  o.innerHTML = `<button class="lb-x" data-rl="close" aria-label="Close">✕</button><div class="rl-feed" tabindex="-1">${list.map(p => `<section class="rl-slide" data-reel="${p.id}"></section>`).join('')}</div>
    <div class="rl-steps"><button data-rl="prev" aria-label="Previous reel">${hIcon('up')}</button><button data-rl="next" aria-label="Next reel">${hIcon('down')}</button></div>
    <aside class="rl-talk" hidden><div class="rl-talk-h"><b>Comments</b><button data-rl="talk" aria-label="Close comments">✕</button></div><div class="rl-talk-b"></div></aside>`;
  document.body.appendChild(o);
  RL = { o, cur: null, talk: false };
  const feed = o.querySelector('.rl-feed');
  RL.io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && e.intersectionRatio >= .6) showReel(e.target.dataset.reel); }), { root: feed, threshold: .6 });
  o.querySelectorAll('.rl-slide').forEach(s => RL.io.observe(s));
  o.onclick = reelClick; document.addEventListener('keydown', reelKey); document.addEventListener('visibilitychange', reelAway);
  requestAnimationFrame(() => o.classList.add('open'));
  const first = o.querySelector(`[data-reel="${id}"]`) || o.querySelector('.rl-slide'); feed.scrollTop = first.offsetTop; showReel(first.dataset.reel);
}
function closeReels() { if (!RL) return; const r = RL; RL = null; r.io.disconnect(); r.o.querySelectorAll('video').forEach(v => { v.pause(); v.removeAttribute('src'); v.load(); }); r.o.remove(); document.removeEventListener('keydown', reelKey); document.removeEventListener('visibilitychange', reelAway); }
const reelVideo = () => RL?.o.querySelector('.rl-slide.on video');
function reelAway() { if (document.hidden) reelVideo()?.pause(); }
function reelStep(d) { const s = RL.o.querySelector('.rl-slide.on'), n = d > 0 ? s?.nextElementSibling : s?.previousElementSibling; n?.scrollIntoView({ behavior: 'smooth' }); }
function reelKey(e) {
  if (!RL || modalOpen()) return;
  if (e.key === 'Escape') return RL.talk ? toggleTalk(false) : closeReels();
  if (typingNow()) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); reelStep(e.key === 'ArrowDown' ? 1 : -1); }
  if (e.key === ' ') { e.preventDefault(); reelToggle(); }
}
function reelToggle() { const v = reelVideo(); if (!v) return; if (v.paused) v.play().catch(() => {}); else v.pause(); }
async function showReel(id) {
  if (!RL || RL.cur === id) return; const r = RL; r.cur = id;
  // Only the reel on screen is downloaded; the others show their cover
  r.o.querySelectorAll('.rl-slide').forEach(s => { const near = s.dataset.reel === id; s.classList.toggle('on', near); if (!near) { const v = s.querySelector('video'); if (v) { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); } } });
  const s = r.o.querySelector('.rl-slide.on'), p = (D().posts || []).find(x => x.id === id); if (!s || !p) return;
  [s.previousElementSibling, s, s.nextElementSibling].forEach(x => x && fillReel(x));
  if (r.talk) drawTalk(true);
  const url = await resolveUrl(p.media_ref); if (RL !== r || r.cur !== id) return;
  const box = s.querySelector('.rl-video'), v = Object.assign(document.createElement('video'), { playsInline: true, loop: true, preload: 'auto' });
  const err = () => { if (RL === r && r.cur === id) { box.insertAdjacentHTML('beforeend', '<div class="lb-err">This video could not be opened on this device.</div>'); s.classList.remove('wait'); } };
  if (!url) return err();
  s.classList.add('wait');
  v.onplaying = () => s.classList.remove('wait', 'stopped'); v.onpause = () => s.classList.add('stopped'); v.onerror = () => { if (v.getAttribute('src')) err(); };
  v.ontimeupdate = () => { if (isFinite(v.duration)) s.querySelector('.rl-bar i').style.transform = `scaleX(${v.currentTime / v.duration})`; };
  v.src = url; box.append(v); playWithSound(v, () => setMuteIcon(r.o)).then(() => { if (v.paused && RL === r) s.classList.remove('wait'); }); setMuteIcon(r.o);
}
function fillReel(s) {
  if (s.dataset.full) return; const p = (D().posts || []).find(x => x.id === s.dataset.reel); if (!p) return; s.dataset.full = '1';
  s.innerHTML = `<div class="rl-box"><div class="rl-cover" ${p.poster_ref ? `data-img="${esc(p.poster_ref)}"` : ''}></div><div class="rl-video"></div><button class="rl-touch" data-rl="toggle" aria-label="Play or pause"><span>${hIcon('play')}</span></button><div class="lb-spin"></div>
    <div class="rl-foot"><button class="rl-who" data-rl="who">${memberAvatar(p.author_id, 'sm')}<span><b>${esc(memberName(p.author_id))}</b><small>${timeAgo(p.created_at)}</small></span></button><div class="rl-cap" data-rl="cap"></div></div>
    <div class="rl-bar"><i></i></div></div><div class="rl-rail"></div>`;
  drawReel(s, p); hydrateImages(s);
}
function drawReel(s, p) {
  const rx = (D().reactions || []).filter(r => r.post_id === p.id), my = rx.find(r => r.member_id === meId()), n = (D().comments || []).filter(c => c.post_id === p.id).length;
  s.querySelector('.rl-cap').innerHTML = linkify(reelCaption(p));
  s.querySelector('.rl-rail').innerHTML = `<div class="rx-wrap"><button data-rlike class="${my ? 'on' : ''}" aria-label="Like"><i>${my ? esc(my.emoji) : '👍'}</i><span>${rx.length || 'Like'}</span></button>${rxPickHTML('rrx')}</div>
    <button data-rl="talk" aria-label="Comments"><i>💬</i><span>${n || 'Comment'}</span></button>
    ${p.author_id !== meId() ? '<button data-rl="star" aria-label="Give stars"><i>⭐</i><span>Star</span></button>' : ''}
    <button data-rl="share" aria-label="Share"><i>↗</i><span>Share</span></button>
    <button data-rl="mute" aria-label="Sound">${hIcon(mediaMuted ? 'mute' : 'sound')}<span>Sound</span></button>
    ${p.author_id === meId() || can.countryAdmin() ? `<button data-rl="menu" aria-label="Reel options">${hIcon('dots')}<span>More</span></button>` : ''}`;
  const wrap = s.querySelector('.rx-wrap');
  wireLike(wrap.querySelector('[data-rlike]'), wrap, () => (D().reactions || []).find(r => r.post_id === p.id && r.member_id === meId()), e => setMyReaction(p.id, e));
  wireRxPick(wrap, 'rrx', e => setMyReaction(p.id, e));
}
function reelClick(e) {
  const b = e.target.closest('[data-rl]'), k = b?.dataset.rl;
  if (!b) { if (e.target.matches('.rl-slide, .rl-feed')) closeReels(); return; }
  if (e.target.closest('a')) return;
  if (k === 'close') return closeReels(); if (k === 'prev') return reelStep(-1); if (k === 'next') return reelStep(1); if (k === 'toggle') return reelToggle();
  if (k === 'talk') return toggleTalk(); if (k === 'cap') return b.classList.toggle('all');
  if (k === 'mute') { const v = reelVideo(); mediaMuted = v ? !v.muted : !mediaMuted; if (v) v.muted = mediaMuted; return setMuteIcon(RL.o); }
  const p = (D().posts || []).find(x => x.id === (b.closest('[data-reel]')?.dataset.reel)); if (!p) return;
  if (k === 'who') { closeReels(); openProfile(p.author_id); }
  if (k === 'star') { reelVideo()?.pause(); giveStars(p.author_id, 'post:' + p.id); }
  if (k === 'share') { reelVideo()?.pause(); sharePost(p); }
  if (k === 'menu') { reelVideo()?.pause(); postMenu(p, b); }
}
function toggleTalk(on = !RL.talk) { RL.talk = on; RL.o.classList.toggle('talking', on); RL.o.querySelector('.rl-talk').hidden = !on; if (on) drawTalk(true); }
// The same comments as on the wall, with replies, reactions and stars
function drawTalk(fresh) {
  const box = RL.o.querySelector('.rl-talk-b'), p = (D().posts || []).find(x => x.id === RL.cur); if (!p) return;
  const top = fresh ? 0 : box.scrollTop; S.openComments = { ...(S.openComments || {}), [p.id]: true };
  box.innerHTML = postHTML(p); hydrateImages(box); wirePosts(box); box.scrollTop = top;
  box.querySelectorAll('[data-reply]').forEach(b => b.addEventListener('click', () => setTimeout(() => RL?.o.querySelector('[data-rform] input')?.focus(), 30)));
}
// Called after every refresh: counts and comments change in place, the video keeps playing
function mediaSync() {
  tidyStories();
  if (SV && !S.me) closeStories();
  if (!RL) return;
  const have = new Set(reelPosts().map(p => p.id)); let gone = false;
  RL.o.querySelectorAll('.rl-slide').forEach(s => {
    if (!have.has(s.dataset.reel)) { gone = gone || s.dataset.reel === RL.cur; RL.io.unobserve(s); s.remove(); return; }
    if (s.dataset.full && !s.querySelector('.rx-wrap.show')) drawReel(s, D().posts.find(p => p.id === s.dataset.reel));
  });
  if (!RL.o.querySelector('.rl-slide')) return closeReels();
  if (gone) { RL.cur = null; const f = RL.o.querySelector('.rl-feed'), n = f.children[Math.min(f.children.length - 1, Math.round(f.scrollTop / f.clientHeight))]; showReel(n.dataset.reel); }
  setMuteIcon(RL.o);
  if (RL.talk) drawTalk();
}
// The phone's back button closes a story or reel first
function closeMediaOverlay() { if (SV) { closeStories(); return true; } if (RL) { if (RL.talk) toggleTalk(false); else closeReels(); return true; } return false; }
