/* =====================================================================
   SEARCH EVERYTHING (Ctrl+K / "/") and the ATTENTION panel (bell).
   Both read from the same live data as every module and open the record
   in its own module, so nothing lives in a silo.
   ===================================================================== */
'use strict';

// ---------------- Search ----------------
function searchIndex() {
  const out = [], d = D();
  const add = (group, title, sub, run, icon, words = '', obj = null) => out.push({ group, title, sub, run, icon, extra: obj, hay: (title + ' ' + sub + ' ' + words).toLowerCase() });
  // Pages & settings
  navVisible().filter(n => n.id).forEach(n => add('Pages', navLabel(n), 'Go to page', () => go(n.id), n.id));
  SETTINGS_TABS.forEach(([k, l, ic, d2]) => add('Settings', l, d2, () => openSettings(k), ic, 'settings profile account'));
  // Actions
  const ev = currentEvent();
  if (ev && ev.status === 'open') add('Actions', 'Record a payment', `For ${ev.title}`, () => paymentForm(), 'ledger', 'pay contribute add new');
  if (can.editHouses() || S.me.child_house_id) add('Actions', 'Add a family member', 'Add a person to the family tree', () => addPerson(can.editHouses() ? null : S.me.child_house_id), 'lineage', 'add new person child baby born member tree');
  if (can.editHouses()) add('Actions', 'Add a house', 'New Children House under a Grand House', () => childForm(), 'lineage', 'add new house children family');
  add('Actions', 'House parents', 'Who is still with us, and their profiles', () => houseParentsModal(), 'lineage', 'parent living alive founder house profile');
  add('Actions', 'Share cards', 'Picture cards with event progress, who still has to pay, exempt houses and more', () => { S.reportTab = 'cards'; go('reports'); }, 'reports', 'share card picture image whatsapp summary infographic poster');
  add('Actions', 'Where to pay', 'Banking details for every country', () => go('banking'), 'banking', 'bank banking account details pay where to pay eft mobile money cash');
  add('Actions', 'Bank accounts & contacts report', 'Accounts for collecting money and the administrators in each country', () => { S.reportTab = 'paycontacts'; go('reports'); }, 'reports', 'bank account banking details pay payment contacts admin administrator country report');
  add('Actions', 'Adoption report & invitations', 'Who has joined, who is outstanding, WhatsApp invitations', () => { S.reportTab = 'adoption'; go('reports'); }, 'reports', 'adoption joined members invite invitation whatsapp outstanding registration growth');
  if (can.announce?.()) add('Actions', 'Post a family notice', 'Announcement on the dashboard (e-mailed to members)', () => { go('dashboard'); setTimeout(announcementForm, 200); }, 'bell', 'announce message');
  if (can.manageEvents?.()) add('Actions', 'Create a new event', 'Contribution event', () => { go('events'); setTimeout(() => eventForm(), 200); }, 'events', 'new event');
  add('Actions', 'Change my profile picture', 'Upload, position and crop a photo', () => openSettings('profile'), 'profile', 'avatar photo picture');
  add('Actions', 'Change theme', 'Green, dark, light or gold', () => cycleTheme(), 'palette', 'theme colour color dark light');
  add('Actions', 'Log out', 'Sign out of the portal', () => confirmSignOut(), 'logout', 'logout sign out exit');
  // Events
  d.events.forEach(e => add('Events', e.title, `${e.status === 'sealed' ? '🔒 Sealed' : 'Open'} · ${fmtDate(e.start_date)}`, () => { setEvent(e.id); go('dashboard'); }, 'events', e.kind || ''));
  // Houses
  activeHouses().forEach(h => add('Houses', h.name, `${grandOf(h.id)?.name || ''} · family tree`, () => openHouseTree(h.id), 'lineage', (grandOf(h.id)?.name || '') + ' house'));
  // People in the tree
  d.people.forEach(p => add('Family tree', p.full_name, `${house(p.child_house_id)?.name || ''}${p.is_deceased ? ' · 🕯️ in memory' : ''}${p.birth_date ? ' · born ' + year(p.birth_date) : ''}`, () => hasProfile(p) ? openPersonProfile(p.id) : personForm(person(p.id)), 'lineage', (p.birth_place || '') + ' ' + (p.notes || '').slice(0, 80)));
  // Members
  d.members.filter(m => m.status === 'approved' || can.rank() >= 2).forEach(m => {
    const run = m.status === 'approved' ? () => openProfile(m.id) : can.manageMember(m) ? () => memberModal(m.id) : m.child_house_id ? () => openHouseTree(m.child_house_id) : () => go('lineage');
    add('Members', m.full_name, `${ROLES[m.role]?.label || ''} · ${region(m.region_code).name}${m.status !== 'approved' ? ' · ' + m.status : ''}`, run, 'members', [m.city, m.country, m.email].filter(Boolean).join(' '), m);
  });
  // Payments
  d.contributions.forEach(c => add('Payments', `${c.payer_name} · ${fmtIn(c.amount, c.currency)}`, `${house(c.child_house_id)?.name || ''} · ${eventById(c.event_id)?.title || ''} · ${c.status}`, () => paymentDetail(c.id), 'ledger', [c.reference, c.method, memberName(c.submitted_by)].filter(Boolean).join(' ')));
  return out;
}
function searchRank(items, q) {
  q = q.trim().toLowerCase();
  const order = ['Actions', 'Pages', 'Members', 'Family tree', 'Houses', 'Payments', 'Events', 'Settings'];
  if (!q) return items.filter(i => ['Actions', 'Pages'].includes(i.group));
  const words = q.split(/\s+/);
  const ranked = items.map(i => {
    if (!words.every(w => i.hay.includes(w))) return null;
    const t = i.title.toLowerCase();
    const score = (t === q ? 100 : t.startsWith(q) ? 60 : t.split(/\s+/).some(w => w.startsWith(words[0])) ? 35 : 10) - order.indexOf(i.group);
    return { ...i, score };
  }).filter(Boolean).sort((a, b) => b.score - a.score);
  // keep each group together, groups ordered by their best match
  const best = {}; ranked.forEach(r => { if (!(r.group in best)) best[r.group] = r.score; });
  return ranked.sort((a, b) => (best[b.group] - best[a.group]) || (b.score - a.score));
}
function openSearch(prefill = '') {
  if ($('#cmdk')) return $('#cmdk input').focus();
  closeUserMenu?.(); closeBell?.();
  const idx = searchIndex();
  const el = document.createElement('div'); el.id = 'cmdk'; el.className = 'cmdk';
  el.innerHTML = `<div class="cmdk-card" role="dialog" aria-label="Search the portal">
    <div class="cmdk-in"><svg viewBox="0 0 24 24"><path d="M21 21l-4.35-4.35M17 11A6 6 0 115 11a6 6 0 0112 0z"/></svg>
      <input type="search" placeholder="Search people, houses, members, payments, pages…" value="${esc(prefill)}" aria-label="Search"><kbd>Esc</kbd></div>
    <div class="cmdk-list" role="listbox"></div>
    <div class="cmdk-foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>Enter</kbd> open</span><span><kbd>Ctrl</kbd>+<kbd>K</kbd> anywhere</span></div></div>`;
  document.body.appendChild(el);
  const input = el.querySelector('input'), list = el.querySelector('.cmdk-list');
  let res = [], sel = 0;
  const render = () => {
    res = searchRank(idx, input.value);
    const shown = [], per = {};
    for (const r of res) { per[r.group] = (per[r.group] || 0) + 1; if (per[r.group] <= (input.value ? 6 : 8)) shown.push(r); if (shown.length >= 40) break; }
    res = shown; sel = Math.min(sel, Math.max(0, res.length - 1));
    let g = '';
    list.innerHTML = res.map((r, i) => `${r.group !== g ? `<div class="cmdk-g">${esc(g = r.group)}</div>` : ''}<button role="option" class="cmdk-item ${i === sel ? 'on' : ''}" data-i="${i}">
      ${r.group === 'Members' && r.extra ? memberAvatar(r.extra, 'xs') : `<svg viewBox="0 0 24 24">${ICONS[r.icon] || ICONS.more}</svg>`}
      <span><b>${esc(r.title)}</b><small>${esc(r.sub)}</small></span></button>`).join('') || `<div class="cmdk-empty">Nothing found for “${esc(input.value)}”.</div>`;
    hydrateImages(list);
    list.querySelector('.cmdk-item.on')?.scrollIntoView({ block: 'nearest' });
  };
  const run = (i) => { const r = res[i]; if (!r) return; closeSearch(); try { r.run(); } catch (e) { console.error(e); } };
  input.addEventListener('input', () => { sel = 0; render(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { sel = Math.min(res.length - 1, sel + 1); render(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); render(); e.preventDefault(); }
    else if (e.key === 'Enter') { run(sel); e.preventDefault(); }
    else if (e.key === 'Escape') { closeSearch(); e.stopPropagation(); }
  });
  list.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) run(+b.dataset.i); });
  el.addEventListener('mousedown', (e) => { if (e.target === el) closeSearch(); });
  render(); requestAnimationFrame(() => { el.classList.add('open'); input.focus(); input.select(); });
}
function closeSearch() { $('#cmdk')?.remove(); }

document.addEventListener('keydown', (e) => {
  if (!S.me || S.me.status !== 'approved') return;
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); }
  else if (e.key === '/' && !typing && !$('#modal-root .modal')) { e.preventDefault(); openSearch(); }
});

// ---------------- Attention panel (bell) ----------------
function attentionItems() {
  const me = S.me, items = [];
  myReviewQueue().forEach(c => items.push({ kind: 'confirm', title: `Confirm ${fmtIn(c.amount, c.currency)} from ${c.payer_name}`, sub: `${house(c.child_house_id)?.name || ''} · ${timeAgo(c.created_at)}`, run: () => paymentDetail(c.id), who: c.submitted_by }));
  D().members.filter(m => m.status === 'pending' && can.manageMember(m)).forEach(m => items.push({ kind: 'member', title: `Approve ${m.full_name}`, sub: `${region(m.region_code).name} · ${houseLabel(m.child_house_id)}`, run: () => memberModal(m.id), who: m.id }));
  D().contributions.filter(c => c.submitted_by === me.id && c.status === 'rejected').slice(0, 5).forEach(c => items.push({ kind: 'mine', title: `Your payment of ${fmtIn(c.amount, c.currency)} was not confirmed`, sub: c.review_note || 'Open it to see why', run: () => paymentDetail(c.id) }));
  const waiting = D().contributions.filter(c => c.submitted_by === me.id && c.status === 'submitted');
  if (waiting.length) items.push({ kind: 'info', title: `${waiting.length} of your payment${waiting.length > 1 ? 's are' : ' is'} awaiting confirmation`, sub: 'Your country administrator will confirm', run: () => { S.ledgerFilter = 'await'; go('ledger'); } });
  // Messages, notices and replies on the family wall
  if (typeof conversations === 'function') conversations().filter(c => c.unread).forEach(c => items.push({ kind: 'message', title: `💬 ${c.unread} new message${c.unread > 1 ? 's' : ''} from ${memberName(c.id)}`, sub: c.last.body.slice(0, 70), run: () => openInbox(c.id), who: c.id }));
  let wallSeen = ''; try { wallSeen = localStorage.getItem('thatha_wall_seen') || ''; } catch (_) {}
  (D().posts || []).filter(p => p.kind === 'notice' && p.author_id !== me.id && p.created_at > wallSeen).slice(0, 3).forEach(p => items.push({ kind: 'notice', title: `📣 Family notice from ${memberName(p.author_id)}`, sub: p.body.slice(0, 80), run: () => go('board'), who: p.author_id }));
  const myPosts = new Set((D().posts || []).filter(p => p.author_id === me.id).map(p => p.id));
  const replies = (D().comments || []).filter(c => myPosts.has(c.post_id) && c.author_id !== me.id && c.created_at > wallSeen);
  if (replies.length) items.push({ kind: 'notice', title: `💬 ${replies.length} new comment${replies.length > 1 ? 's' : ''} on your posts`, sub: `${memberName(replies[replies.length - 1].author_id)}: ${replies[replies.length - 1].body.slice(0, 60)}`, run: () => go('board'), who: replies[replies.length - 1].author_id });
  const myCmts = new Set((D().comments || []).filter(c => c.author_id === me.id).map(c => c.id));
  const answers = (D().comments || []).filter(c => myCmts.has(c.parent_id) && !myPosts.has(c.post_id) && c.author_id !== me.id && c.created_at > wallSeen), lastA = answers[answers.length - 1];
  if (lastA) items.push({ kind: 'notice', title: `💬 ${answers.length} new ${answers.length > 1 ? 'replies' : 'reply'} to your comments`, sub: `${memberName(lastA.author_id)}: ${lastA.body.slice(0, 60)}`, run: () => go('board'), who: lastA.author_id });
  (D().stars || []).filter(x => x.receiver_id === me.id && x.created_at > wallSeen).slice(0, 3).forEach(x => items.push({ kind: 'notice', title: `${'⭐'.repeat(x.stars)} ${memberName(x.giver_id)} appreciates you`, sub: (typeof STAR_REASONS !== 'undefined' && STAR_REASONS[x.reason]?.[1] || '') + (x.note ? ': ' + x.note : ''), run: () => openProfile(), who: x.giver_id }));
  (D().posts || []).filter(p => p.kind === 'achievement' && p.author_id !== me.id && p.created_at > wallSeen && Date.now() - new Date(p.created_at) < 3 * 864e5).slice(0, 3).forEach(p => items.push({ kind: 'notice', title: '🏆 ' + memberName(p.author_id) + ' reached a goal', sub: p.body.slice(0, 80), run: () => go('board'), who: p.author_id }));
  // Today's birthdays and days of remembrance, so everyone can take part
  if (typeof familyDates === 'function') familyDates(0).forEach(d => {
    const mine = (D().tributes || []).some(t => t.person_id === d.p.id && t.occasion === d.kind && t.occ_year === d.date.getFullYear() && t.author_id === me.id);
    if (!mine) items.push({ kind: 'celebrate', title: d.kind === 'birthday' ? `🎂 ${d.p.full_name} turns ${d.years} today` : `${OCC[d.kind].icon} Today we remember ${d.p.full_name}`, sub: d.kind === 'birthday' ? 'Leave your birthday wish' : 'Light a candle or share a memory', run: () => tributeWall(d.p.id, d.kind, d.date.getFullYear()) });
  });
  if (!me.person_id && me.child_house_id) items.push({ kind: 'info', title: 'Find yourself in the family tree', sub: 'Open your house tree and press "This is me"', run: () => openHouseTree(me.child_house_id) });
  if (!me.avatar_url) items.push({ kind: 'info', title: 'Add a profile picture', sub: 'So the family can recognise you', run: () => openSettings('profile') });
  return items;
}
function toggleBell(ev) {
  ev?.stopPropagation();
  let p = $('#bell-menu');
  if (p) return closeBell();
  closeUserMenu?.();
  const items = attentionItems(), urgent = items.filter(i => i.kind !== 'info').length;
  p = document.createElement('div'); p.id = 'bell-menu'; p.className = 'user-menu bell-menu';
  p.innerHTML = `<div class="um-head" style="padding:14px 18px"><div><b>Needs your attention</b><small>${urgent ? urgent + ' item' + (urgent > 1 ? 's' : '') + ' to act on' : 'You are all caught up'}</small></div></div>
    <div class="um-sec">${items.map((it, i) => `<button class="um-item bell-item ${it.kind}" data-i="${i}">${it.who ? memberAvatar(it.who, 'xs') : `<svg viewBox="0 0 24 24">${ICONS[it.kind === 'info' ? 'help' : it.kind === 'celebrate' ? 'celebrate' : 'bell']}</svg>`}<span><b>${esc(it.title)}</b><small>${esc(it.sub)}</small></span></button>`).join('') || '<div class="empty" style="margin:8px">Nothing needs you right now.</div>'}</div>
    ${can.countryAdmin() || can.rank() >= 2 ? `<div class="um-sec">${can.countryAdmin() ? `<button class="um-item" onclick="closeBell();go('confirm')"><svg viewBox="0 0 24 24">${ICONS.confirm}</svg><span>All payments to confirm</span></button>` : ''}${can.rank() >= 2 ? `<button class="um-item" onclick="closeBell();go('members')"><svg viewBox="0 0 24 24">${ICONS.members}</svg><span>All members &amp; approvals</span></button>` : ''}</div>` : ''}`;
  document.body.appendChild(p);
  p.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) { closeBell(); try { items[+b.dataset.i].run(); } catch (er) { console.error(er); } } });
  hydrateImages(p);
  requestAnimationFrame(() => p.classList.add('open'));
}
function closeBell() { $('#bell-menu')?.remove(); }
document.addEventListener('click', (e) => { const p = $('#bell-menu'); if (p && !p.contains(e.target) && !e.target.closest('[data-bell]')) closeBell(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeBell(); closeSearch(); } });
