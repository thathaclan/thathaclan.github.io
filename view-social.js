/* PROFILES · GALLERY · PHOTO VIEWER · MESSAGES · FAMILY WALL · CLOSENESS */
'use strict';

const REACTIONS = ['❤️', '👍', '🙏', '😂', '🎉', '😢'];
const meId = () => S.me?.id;
const firstOf = (id) => memberName(id).split(' ')[0];
const isVideo = (ref) => /\.(mp4|mov|webm|m4v|3gp|ogv)$/i.test(String(ref || '').split('?')[0]) || /^data:video\//.test(ref || '');
function linkify(t) { return esc(t).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>').replace(/\n/g, '<br>'); }

// ---------------- Closeness (messages between two people) ----------------
function connectionsOf(id) {
  const out = [];
  (D().connections || []).forEach(c => { if (c.a === id) out.push({ id: c.b, n: c.n }); else if (c.b === id) out.push({ id: c.a, n: c.n }); });
  return out.filter(x => member(x.id)).sort((a, b) => b.n - a.n);
}
const bondLabel = (n) => n >= 50 ? 'Very close' : n >= 20 ? 'Close' : n >= 5 ? 'In touch' : 'Getting to know';
function activityOf(id) {
  const sc = scoreOf(id), conns = connectionsOf(id), lv = levelOf(sc.points);
  return { posts: sc.posts, comments: sc.comments, tributes: sc.tributes, media: sc.media, conns, msgs: conns.reduce((a, c) => a + c.n, 0), score: sc.points, level: [lv.icon, lv.name], sc };
}

// ---------------- Photo & video viewer ----------------
// items: [{ ref, caption, by, at }]
function openLightbox(items, start = 0) {
  if (!items.length) return;
  let i = start;
  const o = document.createElement('div'); o.className = 'lb'; document.body.appendChild(o);
  const close = () => { o.classList.remove('open'); setTimeout(() => o.remove(), 250); document.removeEventListener('keydown', key); };
  const key = (e) => { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') show(i + 1); if (e.key === 'ArrowLeft') show(i - 1); };
  document.addEventListener('keydown', key);
  const show = async (n) => {
    i = (n + items.length) % items.length; const it = items[i];
    o.innerHTML = `<button class="lb-x" aria-label="Close">✕</button>
      ${items.length > 1 ? `<button class="lb-nav prev" aria-label="Previous">‹</button><button class="lb-nav next" aria-label="Next">›</button>` : ''}
      <div class="lb-stage"><div class="lb-spin"></div></div>
      <div class="lb-cap">${it.caption ? `<b>${esc(it.caption)}</b>` : ''}<small>${it.by ? esc(memberName(it.by)) : ''}${it.at ? ' · ' + fmtDate(it.at) : ''}${items.length > 1 ? ` · ${i + 1} of ${items.length}` : ''}</small>
        ${it.profileOf ? `<button class="btn btn-ghost xs" data-lbprof>👤 Profile</button>${it.profileOf !== meId() ? `<button class="btn btn-ghost xs" data-lbmsg>💬 Message</button>` : ''}` : ''}
        <a class="btn btn-ghost xs" data-dl>Download</a></div>`;
    o.querySelector('.lb-x').onclick = close;
    o.querySelector('[data-lbprof]')?.addEventListener('click', () => { close(); openProfile(it.profileOf); });
    o.querySelector('[data-lbmsg]')?.addEventListener('click', () => { close(); openChat(it.profileOf); });
    o.querySelector('.prev')?.addEventListener('click', () => show(i - 1));
    o.querySelector('.next')?.addEventListener('click', () => show(i + 1));
    o.onclick = (e) => { if (e.target === o || e.target.classList.contains('lb-stage')) close(); };
    const url = await resolveUrl(it.ref);
    const stage = o.querySelector('.lb-stage'); if (!stage) return;
    stage.innerHTML = !url ? '<div class="lb-err">This file could not be opened.</div>' : it.kind === 'audio' || isAudio(it.ref) ? `<div class="lb-audio"><span>🎙️</span><audio src="${esc(url)}" controls autoplay></audio></div>` : isVideo(it.ref) || it.kind === 'video' ? `<video src="${esc(url)}" controls autoplay playsinline></video>` : `<img src="${esc(url)}" alt=""/>`;
    const dl = o.querySelector('[data-dl]'); if (url) { dl.href = url; dl.download = 'thatha-' + (i + 1); dl.target = '_blank'; } else dl.remove();
    let x0 = null; stage.ontouchstart = (e) => { x0 = e.touches[0].clientX; }; stage.ontouchend = (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) show(i + (dx < 0 ? 1 : -1)); x0 = null; };
  };
  requestAnimationFrame(() => o.classList.add('open')); show(i);
}
function viewProfilePicture(id) {
  const m = member(id); if (!m) return;
  const hist = (D().pphotos || []).filter(p => p.member_id === id).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  const items = [];
  if (m.avatar_url) items.push({ ref: m.avatar_url, caption: 'Current profile picture', by: id, profileOf: id });
  hist.filter(h => h.ref !== m.avatar_url).forEach(h => items.push({ ref: h.ref, caption: 'Earlier profile picture', by: id, at: h.created_at, profileOf: id }));
  const tree = person(m.person_id)?.photo_url; if (!items.length && tree) items.push({ ref: tree, caption: 'Family-tree photo', by: id, profileOf: id });
  if (!items.length) return toast(`${firstOf(id)} has not added a profile picture yet.`);
  openLightbox(items, 0);
}

// ---------------- Images: shrink before upload ----------------
async function shrinkImage(file, max = 1800, q = .86) {
  if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) return file;
  try {
    const bmp = await createImageBitmap(file); const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
    if (s === 1 && file.size < 900 * 1024) return file;
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', q));
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch (_) { return file; }
}
async function uploadMediaFiles(files, caption, extra = {}) {
  const out = [];
  for (const f0 of files) {
    const video = /^video\//.test(f0.type), audio = /^audio\//.test(f0.type);
    if (!video && !audio && !/^image\//.test(f0.type)) { toast(`${f0.name}: only photos, videos and audio can be added.`, true); continue; }
    if (f0.size > 50 * 1024 * 1024) { toast(`${f0.name} is larger than 50 MB, please trim the video first.`, true); continue; }
    const f = video || audio ? f0 : await shrinkImage(f0);
    const ref = await S.api.uploadFile('media', f);
    out.push(await S.api.addMedia({ ref, kind: video ? 'video' : audio ? 'audio' : 'photo', caption, ...extra }));
  }
  return out;
}

// ---------------- Profile page ----------------
function openProfile(id) { S.profileId = id || meId(); if (S.view === 'profile') { renderView(); $('#main').scrollTop = 0; } else go('profile'); }
VIEW_RENDER.profile = (el) => {
  const id = S.profileId || meId(), m = member(id);
  if (!m) { el.innerHTML = `<div class="card pad"><div class="empty">This member could not be found.</div></div>`; return; }
  const mine = id === meId(), a = activityOf(id), tab = S.profTab || 'about';
  const hist = (D().pphotos || []).filter(p => p.member_id === id && p.ref !== m.avatar_url).sort((x, y) => String(y.created_at).localeCompare(String(x.created_at)));
  const media = (D().media || []).filter(x => x.owner_id === id);
  const posts = (D().posts || []).filter(p => p.author_id === id);
  const tp = person(m.person_id);
  if (!mine && S._viewed !== id) { S._viewed = id; S.api.viewProfile?.(id); }
  el.innerHTML = `
  <div class="prof-banner ${m.banner_url ? 'has' : ''}" ${m.banner_url ? `data-img="${esc(m.banner_url)}"` : ''}>
    <div class="prof-banner-shade"></div>
    ${mine ? `<label class="btn btn-ghost sm prof-banner-btn">${m.banner_url ? 'Change banner' : '＋ Add a banner photo'}<input type="file" accept="image/*" hidden onchange="changeBanner(this)"></label>` : ''}
  </div>
  <div class="prof-head">
    <div class="prof-avatar">${avatarHTML({ ...m, alt_url: tp?.photo_url }, 'xl')}<button class="prof-view" onclick="viewProfilePicture('${id}')" title="View profile picture">🔍 View</button></div>
    <div class="prof-id">
      <h1>${esc(m.full_name)}${familyStar()?.member_id === id ? ' <span class="crown-tag" title="Star of the Family">👑</span>' : ''}</h1>
      <div class="prof-presence ${isOnline(id) ? 'on' : ''}"><i></i>${lastSeenText(id)}</div>
      <div class="prof-rate">${ratingHTML(id, true)}<span class="prof-pts">${a.score.toLocaleString('en-ZA')} points</span></div>
      <div class="prof-sub">${roleBadge(m.role)} <span class="chip ghost">${a.level[0]} ${a.level[1]}</span>${m.occupation ? ` <span class="chip ghost">💼 ${esc(m.occupation)}</span>` : ''}</div>
      ${badgesHTML(id, 10)}
      <p>${m.child_house_id ? esc(houseLabel(m.child_house_id)) + ' · ' : ''}${flag(m.region_code)} ${esc([m.city, m.country || region(m.region_code).name].filter(Boolean).join(', '))} · member since ${fmtDate(m.approved_at || m.created_at, { month: 'long', year: 'numeric' })}</p>
    </div>
    <div class="prof-actions">
      ${mine ? `<button class="btn btn-gold" onclick="editProfileInfo()">Edit profile</button><button class="btn btn-ghost" onclick="openSettings('profile')">Profile picture</button>`
             : `<button class="btn btn-gold shine" onclick="openChat('${id}')">💬 Message</button><button class="btn btn-ghost" onclick="giveStars('${id}')">⭐ Appreciate</button>`}
      ${tp ? `<button class="btn btn-ghost" onclick="openHouseTree('${tp.child_house_id}')">In the family tree</button><button class="btn btn-ghost" onclick="memoriesModal('${tp.id}')">📸 Memories${memoriesOf(tp.id).length ? ` (${memoriesOf(tp.id).length})` : ''}</button>` : ''}
      ${!mine && can.manageMember(m) ? `<button class="btn btn-ghost" onclick="memberModal('${id}')">Manage</button>` : ''}
    </div>
  </div>
  <div class="prof-stats">
    <div><b>${a.score.toLocaleString('en-ZA')}</b><span>Points</span></div>
    <div><b>${a.sc.stars_received}</b><span>Stars received</span></div>
    <div><b>${a.conns.length}</b><span>Close family</span></div>
    <div><b>${a.msgs}</b><span>Messages exchanged</span></div>
    <div><b>${a.posts}</b><span>Wall posts</span></div>
    <div><b>${a.comments}</b><span>Comments</span></div>
    <div><b>${a.tributes}</b><span>Wishes &amp; candles</span></div>
    <div><b>${goalsOf(id).size}</b><span>Goals reached</span></div>
  </div>
  <div class="toolbar"><div class="seg">
    <button class="${tab === 'about' ? 'on' : ''}" onclick="S.profTab='about';renderView()">About</button>
    <button class="${tab === 'gallery' ? 'on' : ''}" onclick="S.profTab='gallery';renderView()">Gallery<em>${media.length}</em></button>
    <button class="${tab === 'posts' ? 'on' : ''}" onclick="S.profTab='posts';renderView()">Posts<em>${posts.length}</em></button>
    <button class="${tab === 'family' ? 'on' : ''}" onclick="S.profTab='family';renderView()">Close family<em>${a.conns.length}</em></button>
  </div></div>
  <div id="prof-body">${{ about: () => profAbout(m, a, hist), gallery: () => galleryHTML(id, media, mine), posts: () => posts.length ? `<div class="wall">${posts.map(postHTML).join('')}</div>` : `<div class="card pad"><div class="empty">${mine ? 'You have' : firstOf(id) + ' has'} not posted on the family wall yet.</div></div>`, family: () => closeFamilyHTML(id, a) }[tab]()}</div>`;
  hydrateImages(el); wirePosts(el);
};
function profAbout(m, a, hist) {
  const tp = person(m.person_id), mine = m.id === meId();
  return `<div class="grid-auto">
    ${mine ? completenessCard() : ''}
    ${profileBankingCard(m)}
    <div class="card pad c7"><div class="section-title"><span>About</span></div>
      <p class="prof-bio">${m.bio ? linkify(m.bio) : `<span class="t-muted">${m.id === meId() ? 'Tell the family a little about yourself, press "Edit profile".' : 'No introduction yet.'}</span>`}</p>
      <div class="kv">${[
        ['House', houseLabel(m.child_house_id)], ['Lives in', [m.city, m.country || region(m.region_code).name].filter(Boolean).join(', ')],
        m.occupation && ['Work', m.occupation], tp?.birth_date && ['Birthday', fmtDate(tp.birth_date, { day: 'numeric', month: 'long' })],
        tp && ['In the family tree', tp.full_name + (person(tp.parent_id) ? ' · child of ' + person(tp.parent_id).full_name : '')]
      ].filter(Boolean).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</div>
    </div>
    <div class="card pad c5"><div class="section-title"><span>Activity points</span><em>${a.level[0]} ${a.level[1]}</em></div>
      ${pointsCard(m.id)}
      <div class="ov-dates" style="margin-top:12px">${a.conns.slice(0, 4).map(c => connRow(c, a.conns[0].n)).join('') || '<div class="t-muted" style="font-size:12.5px">No private messages yet, a hello goes a long way. 💛</div>'}</div>
      ${a.conns.length > 4 ? `<button class="btn btn-ghost sm" style="margin-top:10px" onclick="S.profTab='family';renderView()">All ${a.conns.length} →</button>` : ''}
    </div>
    <div class="card pad c7"><div class="section-title"><span>Skills</span><em>endorsed by family</em></div>${skillsHTML(m.id)}</div>
    ${mine ? viewersCard() : `<div class="card pad c5"><div class="section-title"><span>Badges</span><em>${badgesOf(m.id).length}</em></div><div class="badge-list">${badgesOf(m.id).map(([i, t]) => `<span><i>${i}</i>${esc(t)}</span>`).join('') || '<span class="t-muted">No badges yet.</span>'}</div></div>`}
    <div class="card pad c7"><div class="section-title"><span>Stars of appreciation</span><em>${ratingHTML(m.id)}</em></div>${starsReceivedHTML(m.id)}
      ${m.id !== meId() ? `<button class="btn btn-gold sm" style="margin-top:12px" onclick="giveStars('${m.id}')">⭐ Appreciate ${esc(firstOf(m.id))}</button>` : ''}</div>
    <div class="card pad c5"><div class="section-title"><span>Goals</span><em>${goalsOf(m.id).size} of ${GOAL_LIST.length}</em></div>${goalsHTML(m.id)}</div>
    <div class="card pad c12"><div class="section-title"><span>Profile pictures</span><em>${hist.length + (m.avatar_url ? 1 : 0)}</em></div>
      <div class="pp-strip">${m.avatar_url ? `<button class="pp" data-img="${esc(m.avatar_url)}" onclick="viewProfilePicture('${m.id}')"><i>Now</i></button>` : ''}
        ${hist.map(h => `<button class="pp" data-img="${esc(h.ref)}" onclick="viewProfilePicture('${m.id}')"><i>${fmtDate(h.created_at, { month: 'short', year: 'numeric' })}</i></button>${m.id === meId() ? `<span class="pp-tools"><a onclick="reuseProfilePhoto('${h.id}')">Use again</a> · <a onclick="removeProfilePhoto('${h.id}')">Remove</a></span>` : ''}`).join('')}
        ${!m.avatar_url && !hist.length ? '<span class="t-muted" style="font-size:12.5px">No profile pictures yet.</span>' : ''}</div>
    </div>
  </div>`;
}
function bondMeter(a) {
  const pct = Math.min(100, Math.round(a.score / 2));
  return `<div class="bond"><div class="bond-bar"><i style="width:${pct}%"></i></div>
    <div class="bond-keys"><span>🌰 New seed</span><span>🌱 Growing roots</span><span>🌿 Connector</span><span>🌳 Family pillar</span></div>
    <small class="t-muted">Grows with every message, post, comment, wish and photo shared with the family.</small></div>`;
}
function connRow(c, max) {
  const m = member(c.id);
  return `<div class="ov-date" onclick="openProfile('${c.id}')">${memberAvatar(c.id, 'sm')}<span><b>${esc(m.full_name)}</b><small>${bondLabel(c.n)} · ${c.n} message${c.n === 1 ? '' : 's'}</small><div class="ov-bar" style="margin-top:4px"><i style="width:${Math.max(6, Math.round(c.n / max * 100))}%"></i></div></span></div>`;
}
function closeFamilyHTML(id, a) {
  if (!a.conns.length) return `<div class="card pad"><div class="empty">${id === meId() ? 'Send a message to a cousin, aunt or uncle, your close family will grow here.' : firstOf(id) + ' has no private conversations yet' + (id === meId() ? '' : ', be the first to say hello!')}</div>
    ${id !== meId() ? `<div style="text-align:center"><button class="btn btn-gold" onclick="openInbox('${id}')">💬 Say hello</button></div>` : ''}</div>`;
  return `<div class="grid-auto"><div class="card pad c6"><div class="section-title"><span>Who is close</span><em>by private messages</em></div>${networkSVG(id, a.conns.slice(0, 12))}</div>
    <div class="card pad c6"><div class="section-title"><span>Closest family</span><em>${a.conns.length}</em></div><div class="ov-dates">${a.conns.map(c => connRow(c, a.conns[0].n)).join('')}</div></div></div>`;
}
// Small radial network: the member in the middle, close family around, thicker lines for closer bonds
function networkSVG(id, conns) {
  const W = 420, H = 320, cx = W / 2, cy = H / 2, R = 120, max = conns[0]?.n || 1;
  const pts = conns.map((c, i) => { const ang = -Math.PI / 2 + i / conns.length * Math.PI * 2; return { ...c, x: cx + Math.cos(ang) * R, y: cy + Math.sin(ang) * R * .9 }; });
  return `<svg class="net" viewBox="0 0 ${W} ${H}">
    ${pts.map(p => `<line x1="${cx}" y1="${cy}" x2="${p.x}" y2="${p.y}" stroke="rgba(244,169,30,${(.25 + .6 * p.n / max).toFixed(2)})" stroke-width="${(1.5 + 6 * p.n / max).toFixed(1)}" stroke-linecap="round"/>`).join('')}
    ${pts.map(p => `<g class="net-n" onclick="openProfile('${p.id}')"><circle cx="${p.x}" cy="${p.y}" r="20" fill="var(--surf-solid)" stroke="#F4A91E" stroke-width="1.5"/><text x="${p.x}" y="${p.y + 4}" text-anchor="middle">${esc(initials(memberName(p.id)))}</text><text class="lbl" x="${p.x}" y="${p.y + 34}" text-anchor="middle">${esc(firstOf(p.id))} · ${p.n}</text></g>`).join('')}
    <circle cx="${cx}" cy="${cy}" r="30" fill="url(#ng)"/><defs><radialGradient id="ng"><stop offset="0" stop-color="#FFE7A3"/><stop offset="1" stop-color="#C9830B"/></radialGradient></defs>
    <text x="${cx}" y="${cy + 5}" text-anchor="middle" class="me">${esc(initials(memberName(id)))}</text></svg>`;
}
function editProfileInfo() {
  const me = S.me;
  const m = openModal(`<div class="modal-head"><h3>Edit profile</h3><button class="x" data-x>✕</button></div>
    <div class="form-grid">
      <label class="field full"><span>About me</span><textarea name="bio" rows="5" maxlength="800" placeholder="Where you grew up, your family, what you do, what you love…">${esc(me.bio || '')}</textarea></label>
      <label class="field full"><span>Work / occupation</span><input name="occupation" maxlength="120" value="${esc(me.occupation || '')}" placeholder="e.g. Teacher, nurse, student, farmer"></label>
      <label class="field"><span>City</span><input name="city" value="${esc(me.city || '')}"></label>
      <label class="field"><span>Country</span><input name="country" value="${esc(me.country || '')}"></label>
    </div>
    <div class="modal-actions"><button class="btn btn-ghost" data-x>Cancel</button><button class="btn btn-gold" data-save>Save</button></div>`);
  m.querySelectorAll('[data-x]').forEach(b => b.onclick = () => closeModal(m));
  m.querySelector('[data-save]').onclick = async () => { const f = formData(m); if (await act(() => S.api.updateMyProfile({ bio: f.bio.trim() || null, occupation: f.occupation.trim() || null, city: f.city, country: f.country }), 'Profile saved.')) closeModal(m); };
}
async function changeBanner(input) {
  const f = input.files[0]; input.value = ''; if (!f) return;
  const img = await shrinkImage(f, 2000, .85);
  await act(async () => { const ref = await S.api.uploadFile('photos', img); await S.api.updateMyProfile({ banner_url: ref }); }, 'Banner updated.');
}
async function reuseProfilePhoto(hid) { const h = (D().pphotos || []).find(x => x.id === hid); if (h) await act(() => S.api.updateMyProfile({ avatar_url: h.ref }), 'Profile picture changed.'); }
async function removeProfilePhoto(hid) { if (await confirmBox('Remove this old picture?', 'It will no longer show in your picture history.', 'Remove', true)) act(() => S.api.deleteProfilePhoto(hid), 'Removed.'); }

// ---------------- Gallery ----------------
function galleryHTML(id, media, mine) {
  return `${mine ? `<div class="card pad gal-up"><div><b>Add photos &amp; videos</b><small>Share family moments. Photos are resized for you; videos up to 50 MB.</small></div>
      <label class="btn btn-gold shine">＋ Add photos, videos or audio<input type="file" accept="image/*,video/*,audio/*" multiple hidden onchange="addToGallery(this)"></label></div>` : ''}
    ${media.length ? `<div class="gal">${media.map((x, i) => `<button class="gal-i ${x.kind}" ${x.kind === 'photo' ? `data-img="${esc(x.ref)}"` : ''} onclick="openGallery('${id}',${i})">${x.kind === 'video' ? '<span class="gal-play">▶</span>' : x.kind === 'audio' ? '<span class="gal-play">🎙️</span>' : ''}${x.caption ? `<em>${esc(x.caption)}</em>` : ''}</button>`).join('')}</div>`
      : `<div class="card pad"><div class="empty">${mine ? 'Your gallery is empty, add your first family photo!' : 'No photos or videos yet.'}</div></div>`}
    ${mine && media.length ? `<p class="t-muted" style="font-size:12px;margin-top:10px">Tip: open a photo to add a caption or remove it.</p>` : ''}`;
}
async function addToGallery(input) {
  const files = [...input.files]; input.value = ''; if (!files.length) return;
  const caption = files.length === 1 ? (await promptBox('Add a caption?', 'Optional, who, where, when.')) : null;
  await act(() => uploadMediaFiles(files, caption || null), files.length === 1 ? 'Added to your gallery.' : `${files.length} files added.`);
}
function openGallery(id, i) {
  const media = (D().media || []).filter(x => x.owner_id === id);
  openLightbox(media.map(x => ({ ref: x.ref, kind: x.kind, caption: x.caption, by: x.owner_id, at: x.created_at, id: x.id })), i);
  if (id === meId() || can.rank() >= 4) setTimeout(() => {
    const cap = document.querySelector('.lb .lb-cap'); if (!cap) return;
    const tools = document.createElement('span'); tools.className = 'lb-tools';
    tools.innerHTML = `${id === meId() ? '<a class="btn btn-ghost xs" data-cap>Caption</a>' : ''}<a class="btn btn-ghost xs" data-del>Remove</a>`;
    cap.appendChild(tools);
    const cur = () => { const n = document.querySelector('.lb-cap small')?.textContent.match(/(\d+) of/); return media[n ? Number(n[1]) - 1 : i]; };
    tools.querySelector('[data-cap]')?.addEventListener('click', async () => { const x = cur(); const c = await promptBox('Caption', '', x.caption || ''); if (c !== null) { await act(() => S.api.updateMedia(x.id, c), 'Caption saved.'); document.querySelector('.lb-x')?.click(); } });
    tools.querySelector('[data-del]').addEventListener('click', async () => { const x = cur(); if (await confirmBox('Remove this from the gallery?', 'It is deleted for everyone.', 'Remove', true)) { document.querySelector('.lb-x')?.click(); act(() => S.api.deleteMedia(x.id), 'Removed.'); } });
  }, 60);
}
// small text prompt
function promptBox(title, help = '', value = '') {
  return new Promise(res => {
    const m = openModal(`<div class="modal-head"><h3>${esc(title)}</h3><button class="x" data-x>✕</button></div>${help ? `<p class="t-muted" style="margin:0 0 10px">${esc(help)}</p>` : ''}
      <label class="field"><input data-v maxlength="500" value="${esc(value)}"></label>
      <div class="modal-actions"><button class="btn btn-ghost" data-skip>Skip</button><button class="btn btn-gold" data-ok>OK</button></div>`);
    const done = (v) => { closeModal(m); res(v); };
    m.querySelector('[data-x]').onclick = () => done(null); m.querySelector('[data-skip]').onclick = () => done('');
    m.querySelector('[data-ok]').onclick = () => done(m.querySelector('[data-v]').value.trim());
    m.querySelector('[data-v]').onkeydown = (e) => { if (e.key === 'Enter') done(e.target.value.trim()); };
  });
}

// ---------------- Messages (inbox) ----------------
function conversations() {
  const map = {};
  (D().messages || []).forEach(x => {
    const other = x.sender_id === meId() ? x.recipient_id : x.sender_id;
    const c = map[other] = map[other] || { id: other, last: null, unread: 0, n: 0 };
    c.n++; if (!c.last || x.created_at > c.last.created_at) c.last = x;
    if (x.recipient_id === meId() && !x.read_at) c.unread++;
  });
  return Object.values(map).filter(c => member(c.id)).sort((a, b) => String(b.last.created_at).localeCompare(String(a.last.created_at)));
}
const unreadMessages = () => (D().messages || []).filter(x => x.recipient_id === meId() && !x.read_at).length;
function openInbox(withId) { S.inboxWith = withId || null; S.inboxNew = false; if (S.view === 'inbox') renderView(); else go('inbox'); }
VIEW_RENDER.inbox = (el) => {
  const convs = conversations(), w = S.inboxWith && member(S.inboxWith) ? S.inboxWith : null;
  const q = (S.inboxQ || '').toLowerCase();
  el.classList.toggle('ib-open', !!(w || S.inboxNew));
  const others = D().members.filter(m => m.status === 'approved' && m.id !== meId() && (!q || m.full_name.toLowerCase().includes(q) || (house(m.child_house_id)?.name || '').toLowerCase().includes(q)));
  el.innerHTML = `
  <div class="view-head"><div><div class="eyebrow">Private · only the two of you can read it</div><h1 class="h-display">Messages</h1>
    <p class="sub">Write to any family member. Every conversation strengthens the family, the closest bonds show on each profile.</p></div>
    <div class="head-actions"><button class="btn btn-gold shine" onclick="S.inboxNew=true;S.inboxWith=null;renderView()">✏️ New message</button></div></div>
  <div class="inbox ${w || S.inboxNew ? 'has-thread' : ''}">
    <div class="ib-list card">
      <div class="ib-search"><input type="search" placeholder="Search family…" value="${esc(S.inboxQ || '')}" oninput="S.inboxQ=this.value;clearTimeout(window.__ibq);window.__ibq=setTimeout(()=>{renderView();const i=document.querySelector('.ib-search input');i&&(i.focus(),i.setSelectionRange(i.value.length,i.value.length))},250)"></div>
      ${q ? others.slice(0, 30).map(m => `<button class="ib-c" onclick="openInbox('${m.id}')">${memberAvatar(m.id, 'sm')}<span><b>${esc(m.full_name)}</b><small>${esc(houseLabel(m.child_house_id))}</small></span></button>`).join('') || '<div class="empty">No one found.</div>'
        : convs.map(c => `<button class="ib-c ${c.id === w ? 'on' : ''} ${c.unread ? 'unread' : ''}" onclick="openInbox('${c.id}')">${avatarP(c.id)}<span><b>${esc(memberName(c.id))}</b><small>${c.last.sender_id === meId() ? 'You: ' : ''}${c.last.attachment_ref && !c.last.body ? '📎 sent an attachment' : esc(c.last.body.slice(0, 60))}</small></span><em>${timeAgo(c.last.created_at)}${c.unread ? `<i>${c.unread}</i>` : ''}</em></button>`).join('')
          || `<div class="empty" style="padding:24px 12px">No conversations yet.<br><small>Search for a family member above to say hello.</small></div>`}
    </div>
    <div class="ib-thread card">${w ? threadHTML(w) : S.inboxNew ? newMessageHTML() : `<div class="ib-empty"><span>💬</span><b>Choose a conversation</b><small>or start a new one, family is just a message away.</small><button class="btn btn-ghost sm" style="margin-top:10px" onclick="messageAdmins()">✉️ Message the administrators</button></div>`}</div>
  </div>`;
  hydrateImages(el);
  if (w) {
    const box = $('.ib-msgs', el); if (box) { box.scrollTop = box.scrollHeight; wireAttachments(box); }
    if ((D().messages || []).some(x => x.sender_id === w && x.recipient_id === meId() && !x.read_at)) S.api.markRead(w).then(() => { (D().messages || []).forEach(x => { if (x.sender_id === w && x.recipient_id === meId() && !x.read_at) x.read_at = new Date().toISOString(); }); renderChrome(); }).catch(() => {});
    const ta = $('#ib-text', el); if (ta && matchMedia('(hover: hover)').matches) ta.focus({ preventScroll: true });
  }
};
function threadHTML(w) {
  const msgs = (D().messages || []).filter(x => (x.sender_id === w && x.recipient_id === meId()) || (x.sender_id === meId() && x.recipient_id === w)).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  const conn = connectionsOf(w).find(c => c.id === meId());
  let lastDay = '';
  return `<div class="ib-top"><button class="nb nb-round ib-back" onclick="S.inboxWith=null;S.inboxNew=false;renderView()" aria-label="Back to messages"><svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg></button>
      <button class="ib-who" onclick="openProfile('${w}')">${avatarP(w)}<span><b>${esc(memberName(w))}</b><small>${lastSeenText(w)} · ${esc(houseLabel(member(w).child_house_id))}${conn ? ` · ${bondLabel(conn.n)}` : ''}</small></span></button><button class="btn btn-ghost xs" style="margin-left:auto" onclick="giveStars('${w}')" title="Appreciate">⭐</button></div>
    <div class="ib-msgs">${msgs.map(x => { const d = fmtDate(x.created_at, { weekday: 'short', day: 'numeric', month: 'short' }); const sep = d !== lastDay ? `<div class="ib-day">${d}</div>` : ''; lastDay = d;
      return `${sep}${msgBubble(x)}`; }).join('') || `<div class="ib-empty"><span>👋🏾</span><b>Say hello to ${esc(firstOf(w))}</b></div>`}</div>
    <form class="ib-send" onsubmit="event.preventDefault();sendMsg('${w}')"><label class="chat-att" title="Attach a photo, video or audio">📎<input type="file" accept="image/*,video/*,audio/*" hidden onchange="const f=this.files[0];this.value='';if(f)sendWithAttachment('${w}',document.getElementById('ib-text').value.trim(),f)"></label><textarea id="ib-text" rows="1" maxlength="4000" placeholder="Write a message…" onkeydown="if(event.key==='Enter'&&!event.shiftKey&&matchMedia('(hover: hover)').matches){event.preventDefault();sendMsg('${w}')}" oninput="this.style.height='auto';this.style.height=Math.min(140,this.scrollHeight)+'px'"></textarea><button class="btn btn-gold" type="submit">Send</button></form>`;
}
function newMessageHTML() {
  return `<div class="ib-top"><button class="nb nb-round ib-back" onclick="S.inboxNew=false;renderView()" aria-label="Back"><svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg></button><b style="margin-left:6px">New message</b></div>
    <div style="padding:16px"><label class="field"><span>To</span><select id="ib-to"><option value="">Choose a family member…</option>${D().grand.map(g => `<optgroup label="${esc(g.name)}">${D().members.filter(m => m.status === 'approved' && m.id !== meId() && grandOf(m.child_house_id)?.id === g.id).sort((a, b) => a.full_name.localeCompare(b.full_name)).map(m => `<option value="${m.id}">${esc(m.full_name)} · ${esc(house(m.child_house_id)?.name || '')}</option>`).join('')}</optgroup>`).join('')}
      <optgroup label="Not yet in a house">${D().members.filter(m => m.status === 'approved' && m.id !== meId() && !m.child_house_id).map(m => `<option value="${m.id}">${esc(m.full_name)}</option>`).join('')}</optgroup></select></label>
    <label class="field"><span>Message</span><textarea id="ib-text" rows="5" maxlength="4000" placeholder="Hello…"></textarea></label>
    <div class="modal-actions" style="position:static;margin:0;padding:0;border:0;background:none"><button class="btn btn-gold" onclick="const t=document.getElementById('ib-to').value;if(!t)return toast('Choose who to write to.',true);sendMsg(t)">Send</button></div></div>`;
}
async function sendMsg(to) {
  const ta = $('#ib-text'); const body = (ta?.value || '').trim(); if (!body) return nudgeEmpty(ta, 'Type a message first.');
  ta.disabled = true;
  try { const row = await S.api.sendMessage(to, body); (D().messages = D().messages || []).unshift(row); S.inboxWith = to; S.inboxNew = false; renderView(); refresh(); }
  catch (e) { ta.disabled = false; toast(e.message || 'Could not send.', true); }
}

// ---------------- Family wall ----------------
function postHTML(p) {
  const rx = (D().reactions || []).filter(r => r.post_id === p.id), cm = (D().comments || []).filter(c => c.post_id === p.id);
  const mineP = p.author_id === meId(), admin = can.countryAdmin(), open = S.openComments?.[p.id] || cm.length <= 2;
  const groups = REACTIONS.map(e => ({ e, n: rx.filter(r => r.emoji === e).length, me: rx.some(r => r.emoji === e && r.member_id === meId()) }));
  return `<article class="post ${p.kind === 'notice' ? 'notice' : ''} ${p.kind === 'achievement' ? 'achv' : ''} ${p.kind === 'activity' ? 'activity' : ''} ${p.pinned ? 'pinned' : ''}" data-post="${p.id}">
    ${p.kind === 'achievement' ? '<div class="post-flag">🏆 Family milestone</div>' : ''}
    ${p.pinned || p.kind === 'notice' ? `<div class="post-flag">${p.pinned ? '📌 Pinned · ' : ''}${p.kind === 'notice' ? `📣 Family notice${p.audience && p.audience !== 'ALL' ? ' · ' + esc(region(p.audience).name) : ''}` : ''}</div>` : ''}
    <header><button class="post-who" onclick="openProfile('${p.author_id}')">${avatarP(p.author_id)}<span><b>${esc(memberName(p.author_id))} ${badgesHTML(p.author_id, 3)}</b><small>${esc(house(member(p.author_id)?.child_house_id)?.name || '')} · ${timeAgo(p.created_at)}${p.edited_at ? ' · edited' : ''}</small></span></button>
      ${mineP || admin || can.rank() >= 4 ? `<div class="post-menu"><button class="btn btn-ghost xs" data-pmenu>•••</button></div>` : ''}</header>
    <div class="post-body">${p.kind === 'activity' && !/^[👋🎁]/u.test(p.body) ? `<b class="act-who">${esc(firstOf(p.author_id))}</b> ` : ''}${linkify(p.body)}</div>
    ${pollHTML(p)}
    ${p.media_ref ? (isAudio(p.media_ref) ? `<div class="post-audio"><span>🎙️</span><audio controls preload="none" data-src="${esc(p.media_ref)}"></audio></div>` : `<button class="post-media ${isVideo(p.media_ref) ? 'video' : ''}" ${isVideo(p.media_ref) ? '' : `data-img="${esc(p.media_ref)}"`} data-open-media>${isVideo(p.media_ref) ? '<span class="gal-play">▶</span>' : ''}</button>`) : ''}
    <div class="post-react">${groups.map(g => `<button class="rx ${g.me ? 'on' : ''} ${g.n ? '' : 'zero'}" data-rx="${g.e}">${g.e}${g.n ? ` <b>${g.n}</b>` : ''}</button>`).join('')}
      ${p.author_id !== meId() ? `<button class="rx star" onclick="giveStars('${p.author_id}','post:${p.id}')" title="Appreciate ${esc(memberName(p.author_id))}">⭐ ${p.kind === 'achievement' ? 'Congratulate' : 'Appreciate'}</button>` : ''}
      <span class="post-cc">${cm.length ? `💬 ${cm.length}` : ''}</span></div>
    <div class="post-comments">
      ${!open ? `<button class="link-btn" data-more>View all ${cm.length} comments</button>` : ''}
      ${(open ? cm : cm.slice(-2)).map(c => `<div class="cmt">${memberAvatar(c.author_id, 'xs')}<div><b onclick="openProfile('${c.author_id}')">${esc(memberName(c.author_id))}</b> ${linkify(c.body)}<small>${timeAgo(c.created_at)}${c.author_id === meId() || can.rank() >= 4 ? ` · <a data-dc="${c.id}">remove</a>` : ''}</small></div></div>`).join('')}
      <form class="cmt-new" data-cform>${memberAvatar(meId(), 'xs')}<input maxlength="2000" placeholder="Write a comment…"><button class="btn btn-ghost xs" type="submit">Post</button></form>
    </div>
  </article>`;
}
function wirePosts(root) {
  wirePolls(root);
  root.querySelectorAll('audio[data-src]').forEach(async a => { a.src = await resolveUrl(a.dataset.src); });
  $$('[data-post]', root).forEach(el => {
    const id = el.dataset.post, p = (D().posts || []).find(x => x.id === id); if (!p) return;
    el.querySelectorAll('[data-rx]').forEach(b => b.onclick = async () => { const on = !b.classList.contains('on'); b.classList.toggle('on', on); try { await S.api.react(id, b.dataset.rx, on); await refresh(); } catch (e) { toast(e.message, true); } });
    el.querySelector('[data-more]')?.addEventListener('click', () => { S.openComments = { ...(S.openComments || {}), [id]: true }; renderView(); });
    el.querySelector('[data-open-media]')?.addEventListener('click', () => openLightbox([{ ref: p.media_ref, by: p.author_id, at: p.created_at, kind: isVideo(p.media_ref) ? 'video' : 'photo' }]));
    el.querySelectorAll('[data-dc]').forEach(a => a.onclick = async () => { if (await confirmBox('Remove this comment?', '', 'Remove', true)) act(() => S.api.deleteComment(a.dataset.dc), 'Comment removed.'); });
    const f = el.querySelector('[data-cform]'); if (f) f.onsubmit = async (e) => { e.preventDefault(); const i = f.querySelector('input'); const v = i.value.trim(); if (!v) return nudgeEmpty(i, 'Write a comment first.'); i.disabled = true; if (await act(() => S.api.addComment(id, v))) { S.openComments = { ...(S.openComments || {}), [id]: true }; } else i.disabled = false; };
    el.querySelector('[data-pmenu]')?.addEventListener('click', (e) => postMenu(p, e.currentTarget));
  });
}
function postMenu(p, btn) {
  const admin = can.countryAdmin(), mine = p.author_id === meId();
  const m = openModal(`<div class="modal-head"><h3>Post</h3><button class="x" data-x>✕</button></div><div class="pm-list">
    ${mine ? '<button class="um-item" data-edit>✏️ <span>Edit</span></button>' : ''}
    ${admin ? `<button class="um-item" data-pin>📌 <span>${p.pinned ? 'Unpin' : 'Pin to the top'}</span></button>` : ''}
    ${mine || can.rank() >= 4 ? '<button class="um-item" data-del>🗑️ <span>Delete</span></button>' : ''}</div>`);
  m.querySelector('[data-x]').onclick = () => closeModal(m);
  m.querySelector('[data-pin]')?.addEventListener('click', () => { closeModal(m); act(() => S.api.updatePost(p.id, { pinned: !p.pinned }), p.pinned ? 'Unpinned.' : 'Pinned to the top.'); });
  m.querySelector('[data-del]')?.addEventListener('click', async () => { closeModal(m); if (await confirmBox('Delete this post?', 'Its comments and reactions are removed too.', 'Delete', true)) act(() => S.api.deletePost(p.id), 'Post deleted.'); });
  m.querySelector('[data-edit]')?.addEventListener('click', async () => { closeModal(m); const e = openModal(`<div class="modal-head"><h3>Edit post</h3><button class="x" data-x>✕</button></div><label class="field"><textarea rows="6" maxlength="5000" data-v>${esc(p.body)}</textarea></label><div class="modal-actions"><button class="btn btn-ghost" data-x>Cancel</button><button class="btn btn-gold" data-ok>Save</button></div>`);
    e.querySelectorAll('[data-x]').forEach(b => b.onclick = () => closeModal(e));
    e.querySelector('[data-ok]').onclick = async () => { const v = e.querySelector('[data-v]').value.trim(); if (!v) return nudgeEmpty(e.querySelector('[data-v]'), 'The post cannot be empty.'); if (await act(() => S.api.updatePost(p.id, { body: v }), 'Post updated.')) closeModal(e); }; });
}
VIEW_RENDER.board = (el) => {
  const f = S.wallFilter || 'all', admin = can.countryAdmin();
  let posts = [...(D().posts || [])];
  if (f === 'notices') posts = posts.filter(p => p.kind === 'notice'); if (f === 'goals') posts = posts.filter(p => p.kind === 'achievement'); if (f === 'photos') posts = posts.filter(p => p.media_ref); if (f === 'mine') posts = posts.filter(p => p.author_id === meId());
  if (f === 'posts') posts = posts.filter(p => p.kind === 'post' || p.kind === 'notice'); if (f === 'activity') posts = posts.filter(p => p.kind === 'activity' || p.kind === 'achievement');
  posts.sort((a, b) => (b.pinned - a.pinned) || String(b.created_at).localeCompare(String(a.created_at)));
  const shown = S.wallMore || 40, more = posts.length > shown; posts = posts.slice(0, shown);
  const leaders = D().members.filter(m => m.status === 'approved').map(m => ({ m, a: activityOf(m.id) })).filter(x => x.a.score > 0).sort((a, b) => b.a.score - a.a.score).slice(0, 8);
  const photos = (D().media || []).filter(x => x.kind === 'photo').slice(0, 9);
  el.innerHTML = `
  <div class="view-head"><div><div class="eyebrow">Everything happening in the family</div><h1 class="h-display">Family Wall</h1>
    <p class="sub">Posts, photos, new family members, contributions, birthdays, stars and milestones, all in one feed. Everyone can react and comment.${admin ? ' As an administrator you can post family notices, pin them and e-mail them.' : ''}</p></div></div>
  <div class="wall-layout">
    <div>
      <div class="card pad composer">
        <div class="cmp-top">${memberAvatar(meId(), 'sm')}<textarea id="cmp-text" rows="2" maxlength="5000" placeholder="What would you like to share with the family, ${esc(firstOf(meId()))}?" oninput="S.wallDraft=this.value;this.style.height='auto';this.style.height=Math.min(260,this.scrollHeight)+'px'">${esc(S.wallDraft || '')}</textarea></div>
        <div id="cmp-preview"></div><div id="cmp-poll"></div>
        <div class="cmp-bar">
          <label class="btn btn-ghost sm">📷 Photo / video / audio<input type="file" accept="image/*,video/*,audio/*" hidden onchange="pickPostMedia(this)"></label>
          <button class="btn btn-ghost sm" onclick="togglePoll()">📊 Poll</button>
          <button class="btn btn-ghost sm" onclick="messageAdmins()">✉️ Message the administrators</button>
          ${admin ? `<label class="check-pill toggle" style="font-size:12px;color:var(--text)"><input type="checkbox" id="cmp-notice"><span></span> 📣 Family notice</label>
            <label class="check-pill toggle" style="font-size:12px;color:var(--text)"><input type="checkbox" id="cmp-pin"><span></span> 📌 Pin</label>
            <label class="check-pill toggle" style="font-size:12px;color:var(--text)"><input type="checkbox" id="cmp-mail"><span></span> ✉️ E-mail</label>
            <select id="cmp-aud" class="cmp-aud" title="Who gets the e-mail"><option value="ALL">Everyone</option>${D().regions.map(r => `<option value="${r.code}">${esc(r.name)} only</option>`).join('')}</select>` : ''}
          <button class="btn btn-gold" style="margin-left:auto" onclick="submitPost()">Post</button>
        </div>
      </div>
      <div class="toolbar" style="margin-top:14px"><div class="seg">${[['all', 'Everything'], ['posts', '💬 Posts'], ['activity', '⚡ Activity'], ['notices', '📣 Notices'], ['goals', '🏆 Milestones'], ['photos', '📷 Photos'], ['mine', 'Mine']].map(([k, l]) => `<button class="${f === k ? 'on' : ''}" onclick="S.wallFilter='${k}';renderView()">${l}</button>`).join('')}</div></div>
      <div class="wall">${posts.map(postHTML).join('') || '<div class="card pad"><div class="empty">Nothing here yet, be the first to post! 🎉</div></div>'}</div>
      ${more ? `<div style="text-align:center;margin:16px 0"><button class="btn btn-ghost" onclick="S.wallMore=(S.wallMore||40)+40;renderView()">Show older posts</button></div>` : ''}
    </div>
    <aside class="wall-side">
      ${familyStar() ? `<div class="card pad side-star" onclick="openProfile('${familyStar().member_id}')"><div class="eyebrow">👑 Star of the Family</div><div class="side-star-row">${memberAvatar(familyStar().member_id, 'lg')}<div><b>${esc(memberName(familyStar().member_id))}</b>${ratingHTML(familyStar().member_id)}<small>${familyStar().points.toLocaleString('en-ZA')} points</small></div></div></div>` : ''}
      ${familyDates(0).length ? `<div class="card pad"><div class="section-title"><span>Today</span></div><div class="ov-dates">${familyDates(0).map(d => `<div class="ov-date today" onclick="tributeWall('${d.p.id}','${d.kind}',${d.date.getFullYear()})"><i>${OCC[d.kind].icon}</i><span><b>${esc(d.p.full_name)}</b><small>${occLine(d)}</small></span></div>`).join('')}</div></div>` : ''}
      <div class="card pad"><div class="section-title"><span>Family champions</span><em><a onclick="go('champions')" style="cursor:pointer">all →</a></em></div>
        <div class="ov-dates">${leaders.map((x, i) => `<div class="ov-date" onclick="openProfile('${x.m.id}')">${memberAvatar(x.m.id, 'sm')}<span><b>${['🥇', '🥈', '🥉'][i] || ''} ${esc(x.m.full_name)}</b><small>${x.a.level[0]} ${x.a.score} pts · ${ratingHTML(x.m.id)}</small></span></div>`).join('') || '<div class="t-muted" style="font-size:12.5px">Start a conversation to appear here.</div>'}</div></div>
      ${photos.length ? `<div class="card pad"><div class="section-title"><span>Latest photos</span></div><div class="gal mini">${photos.map(x => `<button class="gal-i" data-img="${esc(x.ref)}" onclick="openProfile('${x.owner_id}');S.profTab='gallery'"></button>`).join('')}</div></div>` : ''}
      ${peopleCard()}
      <div class="card pad"><div class="section-title"><span>Your profile</span></div><button class="btn btn-ghost sm" onclick="openProfile()">Open my profile →</button> <button class="btn btn-ghost sm" onclick="openInbox()">Messages${unreadMessages() ? ` (${unreadMessages()})` : ''} →</button></div>
    </aside>
  </div>`;
  hydrateImages(el); wirePosts(el); renderPollEditor();
  if (postMedia) { const url = URL.createObjectURL(postMedia); $('#cmp-preview').innerHTML = `<div class="cmp-prev">${/^audio\//.test(postMedia.type) ? `<audio src="${url}" controls></audio>` : /^video\//.test(postMedia.type) ? `<video src="${url}" muted playsinline></video>` : `<img src="${url}" alt=""/>`}<button onclick="postMedia=null;this.parentElement.remove()">✕</button></div>`; }
  try { localStorage.setItem('thatha_wall_seen', new Date().toISOString()); } catch (_) {}
};
let postMedia = null;
async function pickPostMedia(input) {
  const f = input.files[0]; input.value = ''; if (!f) return;
  if (f.size > 50 * 1024 * 1024) return toast('Please choose a file under 50 MB.', true);
  postMedia = /^(video|audio)\//.test(f.type) ? f : await shrinkImage(f);
  const url = URL.createObjectURL(postMedia);
  $('#cmp-preview').innerHTML = `<div class="cmp-prev">${/^audio\//.test(f.type) ? `<audio src="${url}" controls></audio>` : /^video\//.test(f.type) ? `<video src="${url}" muted playsinline></video>` : `<img src="${url}" alt=""/>`}<button onclick="postMedia=null;this.parentElement.remove()">✕</button></div>`;
}
async function submitPost() {
  const body = ($('#cmp-text')?.value || '').trim(); if (!body) return nudgeEmpty($('#cmp-text'), 'Write something first.');
  const notice = $('#cmp-notice')?.checked, pin = $('#cmp-pin')?.checked, mail = $('#cmp-mail')?.checked, aud = $('#cmp-aud')?.value || 'ALL';
  if (mail && !(await confirmBox('E-mail this to the family?', aud === 'ALL' ? 'Everyone who receives announcements will get it.' : `Members in ${region(aud).name} will get it.`, 'Post & e-mail'))) return;
  const ok = await act(async () => {
    let media_ref = null;
    if (postMedia) media_ref = await S.api.uploadFile('media', postMedia);
    const poll = composerPoll ? { options: composerPoll.map(o => o.trim()).filter(Boolean) } : null;
    if (poll && poll.options.length < 2) throw new Error('A poll needs at least 2 options.');
    await S.api.addPost({ body, media_ref, poll, kind: notice || mail ? 'notice' : 'post', pinned: pin, send_email: mail, audience: aud });
  }, notice || mail ? 'Notice posted.' : 'Posted to the family wall.');
  if (ok) { postMedia = null; composerPoll = null; S.wallDraft = ''; }
}

// Dashboard card: latest on the family wall + unread messages
function wallCard() {
  const posts = [...(D().posts || [])].sort((a, b) => (b.pinned - a.pinned) || String(b.created_at).localeCompare(String(a.created_at))).slice(0, 3), un = unreadMessages();
  return `<div class="card spot pad c6 reveal"><div class="section-title"><span>Family Wall</span><em>${un ? `<a onclick="openInbox()" style="cursor:pointer">💬 ${un} unread message${un > 1 ? 's' : ''}</a>` : 'latest'}</em></div>
    <div class="ov-dates">${posts.map(p => `<div class="ov-date ${p.kind === 'notice' ? 'today' : ''}" onclick="go('board')">${memberAvatar(p.author_id, 'sm')}<span><b>${p.kind === 'notice' ? '📣 ' : p.pinned ? '📌 ' : ''}${esc(memberName(p.author_id))}</b><small>${esc(p.body.slice(0, 90))}${p.body.length > 90 ? '…' : ''} · ${timeAgo(p.created_at)}</small></span></div>`).join('') || '<div class="t-muted" style="font-size:13px">Nothing posted yet, share some news with the family!</div>'}</div>
    <div class="flex gap-2" style="margin-top:12px;flex-wrap:wrap"><button class="btn btn-gold sm" onclick="go('board')">Open the wall →</button><button class="btn btn-ghost sm" onclick="openInbox()">Messages</button><button class="btn btn-ghost sm" onclick="openProfile()">My profile</button></div>
  </div>`;
}

// Tapping anyone's profile picture, anywhere, opens it full size (with their earlier pictures)
document.addEventListener('click', (e) => {
  const av = e.target.closest?.('.avatar.tap-av[data-mid]'); if (!av || !S.me) return;
  if (av.closest('#user-menu, .um-head, #me-avatar, .ab-user, #topbar .user-chip')) return;
  e.preventDefault(); e.stopPropagation();
  viewProfilePicture(av.dataset.mid);
}, true);
