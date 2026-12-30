/* REACTIONS & STICKERS · every emoji, animated emojis, GIFs and pictures, on comments and private messages */
'use strict';

// Animated emojis: Noto Animated Emoji by Google (CC BY 4.0), made small enough for phones. Files are named by code point.
const STICKERS = [...new Intl.Segmenter().segment('😀😁😂🤣😊😇🙂🙃😉😌😍🥰😘😋😜🤪🤓😎🥳🤩😏😔😢😭🥺😤😡🤯😳😱😨🤗🤔🤭🤫🙄😬😴🤤😷🤒🤧🥵🥶🤠🫡🫠🥹🫶👍👎👏🙌🙏💪👋🤝🤞💃🎉🎊🎂🎁🎈🏆🥇🌹💐🌈🔥💯✨🌟⭐💔💖💕💛💚🕊🦁🐐🐓🍀🌱⚡🎶⚽👀🚀💡🔔❤️')].map(x => x.segment);
const stickerCode = (e) => [...e].map(c => c.codePointAt(0).toString(16)).join('_').replace(/_fe0f$/, '');
const stickerHTML = (code, cls = '') => /^[0-9a-f_]{2,40}$/.test(code || '') ? `<img class="sticker ${cls}" src="${code}.webp" alt="" loading="lazy" onerror="this.remove()">` : '';
const PHOTO_ONLY = '📷 Photo';
const TONES = ['', '🏻', '🏼', '🏽', '🏾', '🏿'];
const recentEmoji = () => { try { return JSON.parse(localStorage.getItem('thatha_emoji') || '[]'); } catch (_) { return []; } };
const emojiTone = () => { try { return localStorage.getItem('thatha_tone') || ''; } catch (_) { return ''; } };
function rememberEmoji(e) { try { localStorage.setItem('thatha_emoji', JSON.stringify([e, ...recentEmoji().filter(x => x !== e)].slice(0, 24))); } catch (_) {} }
const withTone = (e, t) => { if (!t) return e; const [a, ...r] = [...e]; return a + t + r.filter((c, i) => !(i === 0 && c === '\uFE0F')).join(''); };

// The picker: every emoji (searchable), animated emojis, and a GIF or picture from the device
async function openEmojiPicker({ title = 'Choose an emoji', onEmoji, onSticker, onFile }) {
  try { if (!window.EMOJI_DATA) await loadVendor('emoji-data.js'); } catch (e) { return toast(e.message, true); }
  const reacting = !onSticker && !onFile; let tab = 'emoji', q = '';
  const m = openModal(`<div class="modal-head"><h3>${esc(title)}</h3><button class="x" data-x>✕</button></div>
    ${reacting ? '' : `<div class="seg ep-tabs"><button data-tab="emoji">😀 Emojis</button>${onSticker ? '<button data-tab="anim">✨ Animated</button>' : ''}${onFile ? '<button data-tab="file">🖼️ GIF or picture</button>' : ''}</div>`}
    <div data-ep></div>`);
  const box = m.querySelector('[data-ep]');
  m.querySelector('[data-x]').onclick = () => closeModal(m);
  const pick = (e) => { rememberEmoji(e); closeModal(m); onEmoji(e); };
  const cells = () => {
    const t = emojiTone(), ok = (e) => !reacting || !/[ -~]/.test(e), btn = ([e, name, tone]) => { const v = tone && !name.includes('people') ? withTone(e, t) : e; return ok(e) ? `<button data-e="${v}" title="${esc(name)}">${v}</button>` : ''; };
    if (q) { const words = q.split(/\s+/), hit = EMOJI_DATA.flatMap(g => g[1]).filter(x => words.every(w => x[1].includes(w))).slice(0, 160); return hit.length ? `<div class="ep-grid">${hit.map(btn).join('')}</div>` : '<div class="empty">No emoji with that name.</div>'; }
    const rec = recentEmoji().filter(ok);
    return `${rec.length ? `<h5>Used lately</h5><div class="ep-grid">${rec.map(e => `<button data-e="${esc(e)}">${esc(e)}</button>`).join('')}</div>` : ''}${EMOJI_DATA.map(g => `<h5>${esc(g[0])}</h5><div class="ep-grid">${g[1].map(btn).join('')}</div>`).join('')}`;
  };
  const list = () => { const l = box.querySelector('.ep-list'); l.innerHTML = cells(); };
  const draw = () => {
    m.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    if (tab === 'emoji') {
      box.innerHTML = `<div class="ep-top"><input type="search" placeholder="Search, for example heart or lion" aria-label="Search emojis" value="${esc(q)}"><div class="ep-tones" role="group" aria-label="Skin colour">${TONES.map(t => `<button data-tone="${t}" class="${t === emojiTone() ? 'on' : ''}" aria-label="Skin colour">${withTone('✋', t)}</button>`).join('')}</div></div><div class="ep-list"></div>`;
      box.querySelector('input').oninput = (e) => { q = e.target.value.trim().toLowerCase(); list(); };
      box.querySelectorAll('[data-tone]').forEach(b => b.onclick = () => { try { localStorage.setItem('thatha_tone', b.dataset.tone); } catch (_) {} draw(); });
      box.querySelector('.ep-list').onclick = (e) => { const b = e.target.closest('[data-e]'); if (b) pick(b.dataset.e); };
      list();
    } else if (tab === 'anim') {
      box.innerHTML = `<div class="ep-list"><div class="ep-grid anim">${STICKERS.map(e => `<button data-s="${e}" aria-label="Send ${e}">${stickerHTML(stickerCode(e))}</button>`).join('')}</div></div><small class="ep-credit">Animated emojis: Noto by Google, CC BY 4.0</small>`;
      box.querySelector('.ep-list').onclick = (e) => { const b = e.target.closest('[data-s]'); if (b) { closeModal(m); onSticker(b.dataset.s, stickerCode(b.dataset.s)); } };
    } else {
      box.innerHTML = `<label class="ep-file"><span>🖼️</span><b>Choose a GIF or picture</b><small>From this phone or computer. GIFs keep moving.</small><input type="file" accept="image/*" hidden></label>`;
      box.querySelector('input').onchange = (e) => { const f = e.target.files[0]; if (!f) return; if (!/^image\//.test(f.type)) return toast('Please choose a GIF or a picture.', true); if (f.size > 15 * 1024 * 1024) return toast('Please choose a picture under 15 MB.', true); closeModal(m); onFile(f); };
    }
  };
  m.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; draw(); });
  draw();
}
// Put an emoji where the cursor is
function insertAt(i, text) {
  const a = i.selectionStart ?? i.value.length, b = i.selectionEnd ?? a;
  i.value = (i.value.slice(0, a) + text + i.value.slice(b)).slice(0, i.maxLength > 0 ? i.maxLength : undefined); i.dispatchEvent(new Event('input')); i.focus({ preventScroll: true }); try { i.setSelectionRange(a + text.length, a + text.length); } catch (_) {}
}

// The row of quick reactions, with ＋ for every other emoji
const rxPickHTML = (attr) => `<div class="rx-pick" role="menu">${RX_ORDER.map(e => `<button data-${attr}="${e}" title="${RX_LABEL[e]}">${e}</button>`).join('')}<button data-${attr}="+" class="rx-more" title="More emojis" aria-label="More emojis">＋</button></div>`;
const rxLabel = (r) => `<span class="pa-e">${esc(r.emoji)}</span> ${RX_LABEL[r.emoji] || 'Reacted'}`;
function wireRxPick(wrap, attr, set) {
  wrap.querySelectorAll(`[data-${attr}]`).forEach(b => b.onclick = () => { wrap.classList.remove('show'); const e = b.getAttribute('data-' + attr); if (e === '+') openEmojiPicker({ title: 'React with any emoji', onEmoji: set }); else set(e); });
}
// The most used emojis in a list of reactions
function topReactions(rx, n = 3) { const c = {}; rx.forEach(r => c[r.emoji] = (c[r.emoji] || 0) + 1); return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, n).map(x => x[0]); }

// ---------------- Private messages: react, reply, share, star ----------------
const msgOf = (id) => (D().messages || []).find(x => x.id === id);
const msgWords = (x) => x.body || (x.attachment_ref ? '📎 Attachment' : '');
function msgExtras(x) {
  const rx = (D().messageReactions || []).filter(r => r.message_id === x.id), my = rx.find(r => r.member_id === meId()), mine = x.sender_id === meId();
  return `${rx.length ? `<div class="ib-rx">${rx.map(r => `<span title="${esc(memberName(r.member_id))}">${esc(r.emoji)}</span>`).join('')}</div>` : ''}
    <div class="ib-acts"><div class="rx-wrap"><button class="${my ? 'on' : ''}" data-mlike>${my ? rxLabel(my) : 'Like'}</button>${rxPickHTML('mrx')}</div><button data-mreply>Reply</button>${x.body ? '<button data-mshare>Share</button>' : ''}${mine ? '' : '<button data-mstar>Star</button>'}</div>`;
}
function msgQuote(x) {
  const q = x.reply_to && msgOf(x.reply_to); if (!q) return '';
  return `<button class="ib-quote" data-goto="${q.id}"><b>${q.sender_id === meId() ? 'You' : esc(firstOf(q.sender_id))}</b>${esc(msgWords(q).slice(0, 90))}</button>`;
}
function wireMessages(root) {
  $$('[data-msg]', root).forEach(el => {
    const x = msgOf(el.dataset.msg); if (!x) return;
    const other = x.sender_id === meId() ? x.recipient_id : x.sender_id, wrap = el.querySelector('.rx-wrap');
    const set = async (e) => { try { await S.api.reactMessage(x.id, e); await refresh(); } catch (er) { toast(er.message, true); } };
    wireLike(el.querySelector('[data-mlike]'), wrap, () => (D().messageReactions || []).find(r => r.message_id === x.id && r.member_id === meId()), set);
    wireRxPick(wrap, 'mrx', set);
    el.querySelector('[data-mreply]').onclick = () => { S.msgReply = { ...(S.msgReply || {}), [other]: x.id }; redrawChat(other); };
    el.querySelector('[data-mshare]')?.addEventListener('click', () => shareWallText('Share this message', `${x.body}\n\n${portalURL()}`, 'Message copied.'));
    el.querySelector('[data-mstar]')?.addEventListener('click', () => giveStars(x.sender_id));
    el.querySelector('[data-goto]')?.addEventListener('click', (e) => { const t = root.querySelector(`[data-msg="${e.currentTarget.dataset.goto}"]`); if (!t) return; t.scrollIntoView({ behavior: 'smooth', block: 'center' }); t.classList.remove('flash'); void t.offsetWidth; t.classList.add('flash'); });
  });
  root.parentElement?.querySelectorAll('[data-noreply]').forEach(b => b.onclick = () => { clearReply(b.dataset.noreply); redrawChat(b.dataset.noreply); });
}
const clearReply = (to) => { if (S.msgReply) delete S.msgReply[to]; };
function redrawChat(to) {
  if (S.view === 'inbox') { const v = $('#ib-text')?.value || ''; renderView(); const t = $('#ib-text'); if (t) { t.value = v; t.focus({ preventScroll: true }); } }
  else { renderDock(); document.querySelector(`.chat-win[data-w="${to}"] textarea`)?.focus({ preventScroll: true }); }
}
// Above the message box while answering a message
function replyBarHTML(to) { const q = msgOf(S.msgReply?.[to]); return q ? `<div class="ib-replying"><span>Replying to <b>${q.sender_id === meId() ? 'yourself' : esc(firstOf(q.sender_id))}</b>: ${esc(msgWords(q).slice(0, 80))}</span><button type="button" data-noreply="${to}" aria-label="Cancel reply">✕</button></div>` : ''; }
// Every private message goes out here, so a reply always carries the message it answers
async function sendMessageTo(to, body, ref, sticker) {
  const row = await S.api.sendMessage(to, body, ref, { reply_to: S.msgReply?.[to] || null, sticker: sticker || null });
  clearReply(to); (D().messages = D().messages || []).unshift(row); return row;
}
function chatPicker(to, input) {
  openEmojiPicker({ title: 'Emojis, animations and GIFs', onEmoji: (e) => { const i = input(); if (i) insertAt(i, e); },
    onSticker: async (e, code) => { const i = input(), v = i?.value || ''; if (await act(() => sendMessageTo(to, e, null, code))) { redrawChat(to); const n = input(); if (n && v) n.value = v; } },
    onFile: (f) => sendWithAttachment(to, (input()?.value || '').trim(), f) });
}
