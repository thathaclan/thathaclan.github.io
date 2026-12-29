/* REPORTS, Share cards: ready-made square picture cards with the key information, to post on WhatsApp or anywhere */
'use strict';

const CARD_W = 540, CARD_H = 675;
function cardsFor(ev) {
  const m = ev ? eventMetrics(ev.id) : null;
  const L = [];
  if (ev) {
    const pend = m.grands.flatMap(g => g.houses.filter(h => ['pending', 'await'].includes(m.byHouse[h.id].status)).map(h => ({ h, g })));
    const paid = m.grands.flatMap(g => g.houses.filter(h => m.byHouse[h.id].status === 'full').map(h => ({ h, g })));
    const part = m.grands.flatMap(g => g.houses.filter(h => m.byHouse[h.id].status === 'part').map(h => ({ h, g })));
    const dl = ev.due_date ? Math.ceil((new Date(ev.due_date + 'T23:59:59') - new Date()) / 864e5) : null;
    L.push({ id: 'progress', title: 'Event progress', icon: '📊', text: () => `*📊 ${ev.title}*\n${fmt(m.collected)} of ${fmt(m.target)} confirmed (${m.pct}%)\n${m.paidHouses} of ${m.counting} houses have paid${dl != null && ev.status === 'open' ? `\n⏳ ${dl > 0 ? dl + ' days to go' : dl === 0 ? 'Due today' : 'Past the due date'}` : ''}\n${portalURL()}`,
      html: () => cardShell('Event progress', ev.title, `
        <div style="display:flex;align-items:center;gap:22px;margin-top:8px;">${cardRing(m.pct, 150)}
          <div><div style="${cs.big}">${fmt(m.collected)}</div><div style="${cs.mute}">confirmed of ${fmt(m.target)}</div>
            <div style="margin-top:14px;${cs.mid}">${m.paidHouses} <span style="${cs.mute}">of</span> ${m.counting} <span style="${cs.mute}">houses paid</span></div>
            ${dl != null && ev.status === 'open' ? `<div style="margin-top:10px;display:inline-block;padding:5px 12px;border-radius:99px;background:#F4A91E;color:#072826;font-weight:800;font-size:13px;">⏳ ${dl > 0 ? dl + ' days to go' : dl === 0 ? 'Due today' : 'Past the due date'}</div>` : ''}</div></div>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:20px;">${[['Paid in full', m.full, '#34D399'], ['Partly paid', m.part, '#F4A91E'], ['Still to pay', m.pendingHouses, '#FB923C'], ['Exempt', m.exempt, '#A78BFA']].map(([l, n, c]) => `<div style="background:rgba(255,255,255,.06);border-radius:12px;padding:10px;text-align:center;"><div style="font:800 24px 'JetBrains Mono',monospace;color:${c};">${n}</div><div style="${cs.tiny}">${l}</div></div>`).join('')}</div>
        <div style="margin-top:16px;">${m.grands.map(g => `<div style="display:grid;grid-template-columns:110px 1fr 46px;gap:8px;align-items:center;margin:${m.grands.length > 6 ? 3 : 5}px 0;font-size:11.5px;"><b style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(g.name)}</b><div style="height:8px;background:rgba(255,255,255,.1);border-radius:9px;overflow:hidden;"><div style="width:${g.pct}%;height:100%;background:linear-gradient(90deg,#C9830B,#F4C66A);"></div></div><span style="font:700 11px 'JetBrains Mono',monospace;text-align:right;">${g.pct}%</span></div>`).join('')}</div>`) });
    L.push({ id: 'topay', title: 'Still to pay', icon: '⏳', text: () => `*⏳ Still to pay · ${ev.title}*\n${pend.length ? pend.map(x => `▫️ ${x.h.name} (${x.g.name})`).join('\n') : 'Every house has paid 🎉'}\n\nPledge per house: ${fmt(m.pledge)}${ev.due_date ? ' · due ' + fmtDate(ev.due_date) : ''}\n${portalURL()}`,
      html: () => cardShell('Still to pay', ev.title, pend.length ? `<div style="${cs.mute};margin-bottom:10px;">${pend.length} house${pend.length === 1 ? '' : 's'} · pledge ${fmt(m.pledge)} each${ev.due_date ? ' · due ' + fmtDate(ev.due_date) : ''}</div>${cardList(pend.map(x => [x.h.name, x.g.name, m.byHouse[x.h.id].status === 'await' ? 'being confirmed' : '']), '#FB923C')}` : cardEmpty('🎉', 'Every house has paid. Thank you, family!')) });
    L.push({ id: 'thanks', title: 'Thank you, paid houses', icon: '🙏🏾', text: () => `*🙏🏾 Thank you · ${ev.title}*\nPaid in full:\n${paid.map(x => `✅ ${x.h.name}`).join('\n') || 'None yet'}${part.length ? `\n\nOn the way:\n${part.map(x => `🟡 ${x.h.name}`).join('\n')}` : ''}`,
      html: () => cardShell('Thank you', ev.title, paid.length || part.length ? `${paid.length ? `<div style="${cs.label}">✅ Paid in full · ${paid.length}</div>${cardList(paid.map(x => [x.h.name, x.g.name]), '#34D399')}` : ''}${part.length ? `<div style="${cs.label};margin-top:14px;">🟡 On the way · ${part.length}</div>${cardList(part.map(x => [x.h.name, x.g.name]), '#F4A91E')}` : ''}` : cardEmpty('🌱', 'The first payments will appear here.')) });
    L.push({ id: 'exempt', title: 'Exempt houses', icon: '🕊️', text: () => exemptText(ev),
      html: () => { const ex = exemptList(ev.id); return cardShell('Exempt from this event', ev.title, ex.length ? `<div style="${cs.mute};margin-bottom:12px;">Not expected to contribute and not counted in the target.</div>${cardList(ex.map(x => [x.h.name, x.g?.name || '', x.reason]), '#A78BFA')}` : cardEmpty('🕊️', 'No houses are exempt from this event.')); } });
    L.push({ id: 'countries', title: 'By country', icon: '🌍', text: () => `*🌍 ${ev.title} · by country*\n${m.regions.map(r => `${r.flag} ${r.name}: ${fmt(r.total)} (${r.n} payment${r.n === 1 ? '' : 's'})`).join('\n')}\nTotal: ${fmt(m.collected)}`,
      html: () => { const max = Math.max(1, ...m.regions.map(r => r.total)); return cardShell('By country', ev.title, `${m.regions.map(r => `<div style="margin:12px 0;"><div style="display:flex;justify-content:space-between;font-size:14px;"><b style="display:flex;align-items:center;gap:8px;">${cardFlag(r.code)} ${esc(r.name)}</b><span style="font:800 14px 'JetBrains Mono',monospace;">${fmt(r.total)}</span></div><div style="height:12px;background:rgba(255,255,255,.1);border-radius:9px;overflow:hidden;margin-top:6px;"><div style="width:${(r.total / max * 100).toFixed(1)}%;height:100%;background:linear-gradient(90deg,#C9830B,#F4C66A);"></div></div><div style="${cs.tiny};margin-top:4px;">${r.n} payment${r.n === 1 ? '' : 's'} · ${r.payers} payer${r.payers === 1 ? '' : 's'}</div></div>`).join('')}<div style="margin-top:16px;padding-top:12px;border-top:1px solid rgba(255,255,255,.15);display:flex;justify-content:space-between;"><b>Total confirmed</b><b style="font-family:'JetBrains Mono',monospace;color:#F4C66A;">${fmt(m.collected)}</b></div>`); } });
  }
  const accts = (D().payAccounts || []).filter(a => a.active && (!ev || !a.event_id || a.event_id === ev.id));
  L.push({ id: 'howtopay', title: 'How to pay', icon: '🏦', text: () => bankingText(),
    html: () => cardShell('How to pay', ev ? ev.title : 'Family contributions', accts.length ? accts.slice(0, 3).map(a => `<div style="background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:12px;padding:10px 12px;margin-bottom:8px;">
        <div style="display:flex;justify-content:space-between;gap:8px;"><b style="font-size:13.5px;">${(PAY_KINDS[a.kind] || PAY_KINDS.other)[0]} ${esc(a.label)}</b><span style="${cs.tiny}">${a.region_code ? esc(region(a.region_code).name) : 'All countries'}</span></div>
        <div style="font-size:12px;margin-top:4px;line-height:1.5;">${payFields(a).slice(0, 4).map(([l, v]) => `<span style="color:#9FB7B1;">${esc(l)}:</span> <b style="${/number|code|phone/i.test(l) ? "font-family:'JetBrains Mono',monospace;" : ''}">${esc(v)}</b>`).join('<br>')}</div></div>`).join('') + (accts.length > 3 ? `<div style="${cs.tiny}">+${accts.length - 3} more on the portal, under Banking Details</div>` : '') : cardEmpty('🏦', 'Banking details will be published by the administrators.')) });
  const dates = typeof familyDates === 'function' ? familyDates(30).slice(0, 8) : [];
  L.push({ id: 'dates', title: 'Birthdays & remembrance', icon: '🎂', text: () => `*🎂 Family dates, next 30 days*\n${dates.map(d => `${d.kind === 'birthday' ? '🎂' : '🕯️'} ${d.p.full_name} ${occLine(d)}, ${whenText(d.inDays)}`).join('\n') || 'Nothing in the next 30 days.'}`,
    html: () => cardShell('Family dates', 'The next 30 days', dates.length ? cardList(dates.map(d => [`${d.kind === 'birthday' ? '🎂' : '🕯️'} ${d.p.full_name}`, occLine(d), `${d.date.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' })} · ${whenText(d.inDays)}`]), '#F4C66A') : cardEmpty('🌿', 'No birthdays or remembrance dates in the next 30 days.')) });
  const members = D().members.filter(x => x.status === 'approved').length;
  L.push({ id: 'family', title: 'Family at a glance', icon: '🌳', text: () => `*🌳 Thatha Descendants at a glance*\n👥 ${members} members on the portal\n🌳 ${D().people.length} names in the family tree\n🏠 ${D().houses.filter(h => !h.archived).length} houses in ${D().grand.length} lineages\n🌍 ${D().regions.length} countries\n${portalURL()}`,
    html: () => cardShell('Family at a glance', 'Charles Thatha Ncube family', `<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:6px;">${[['👥', members, 'members on the portal'], ['🌳', D().people.length, 'names in the family tree'], ['🏠', D().houses.filter(h => !h.archived).length, 'Children Houses'], ['🌍', D().regions.length, 'countries']].map(([i, n, l]) => `<div style="background:rgba(255,255,255,.06);border-radius:14px;padding:16px;"><div style="font-size:26px;">${i}</div><div style="font:800 34px 'JetBrains Mono',monospace;color:#F4C66A;margin-top:4px;">${n}</div><div style="${cs.mute}">${l}</div></div>`).join('')}</div>
      <div style="margin-top:16px;${cs.mute}">${D().grand.map(g => esc(g.name)).join(' · ')}</div>`) });
  return L;
}
const cs = {
  big: "font:800 30px 'JetBrains Mono',monospace;color:#F4C66A;line-height:1.1;", mid: 'font-size:17px;font-weight:800;', mute: 'font-size:12.5px;color:#9FB7B1;',
  tiny: 'font-size:10.5px;color:#9FB7B1;', label: 'font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#F4C66A;margin-bottom:8px;'
};
function cardRing(pct, size) {
  const r = size / 2 - 12, c = 2 * Math.PI * r, off = c * (1 - Math.min(100, pct) / 100);
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="14"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#F4A91E" stroke-width="14" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/><text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle" style="font:800 ${size / 4.6}px 'JetBrains Mono',monospace;fill:#fff">${pct}%</text></svg>`;
}
function cardList(rows, color) {
  const cols = rows.length > 8 ? 2 : 1, show = rows.slice(0, cols === 2 ? (rows.length > 14 ? 13 : 14) : 8);
  return `<div style="display:grid;grid-template-columns:repeat(${cols},1fr);gap:6px 12px;">${show.map(([a, b, c]) => `<div style="display:flex;gap:9px;align-items:flex-start;padding:6px 0;border-bottom:1px solid rgba(255,255,255,.08);min-width:0;">
      <span style="width:8px;height:8px;border-radius:50%;background:${color};margin-top:6px;flex:0 0 auto;"></span>
      <div style="min-width:0;line-height:1.35;"><div style="font-weight:800;font-size:${cols === 2 ? 12.5 : 14}px;line-height:1.35;">${esc(a)}</div>${b || c ? `<div style="${cs.tiny};line-height:1.35;">${[b, c].filter(Boolean).map(esc).join(' · ')}</div>` : ''}</div></div>`).join('')}</div>
    ${rows.length > show.length ? `<div style="${cs.tiny};margin-top:8px;">+${rows.length - show.length} more on the portal</div>` : ''}`;
}
const cardFlag = (code) => FLAG_FILE[code] ? `<img src="${FLAG_FILE[code]}.svg" width="24" height="16" style="width:24px;height:16px;border-radius:2px;display:inline-block;">` : '<span style="font-size:15px;">🌍</span>';
const cardEmpty = (i, t) => `<div style="text-align:center;padding:50px 20px;"><div style="font-size:46px;">${i}</div><div style="font-size:15px;font-weight:700;margin-top:12px;">${esc(t)}</div></div>`;
function cardShell(kicker, title, body, grow) {
  return `<div class="share-card" style="width:${CARD_W}px;${grow ? 'min-height:420px' : `height:${CARD_H}px;overflow:hidden`};box-sizing:border-box;padding:28px 30px 22px;background:radial-gradient(circle at 85% 0%,rgba(244,169,30,.22),transparent 45%),linear-gradient(160deg,#0B3B36,#03120F);color:#fff;font-family:Outfit,system-ui,sans-serif;display:flex;flex-direction:column;border-radius:0;">
    <div style="display:flex;align-items:center;gap:12px;"><img data-card-logo style="height:40px;width:auto;"/><div><div style="font-family:Cinzel,serif;font-weight:800;font-size:12.5px;letter-spacing:.08em;color:#F4C66A;">THATHA DESCENDANTS</div><div style="${cs.tiny}">Charles Thatha Ncube family</div></div></div>
    <div style="margin-top:18px;${cs.label}">${esc(kicker)}</div>
    <div style="font-family:Cinzel,serif;font-size:${title.length > 34 ? 20 : 24}px;font-weight:800;line-height:1.15;margin-bottom:14px;">${esc(title)}</div>
    <div style="flex:1;">${body}</div>
    <div style="margin-top:18px;padding-top:10px;border-top:1px solid rgba(255,255,255,.12);display:flex;justify-content:space-between;${cs.tiny}"><span>${fmtDate(today())}</span><span>thathaclan.github.io</span></div></div>`;
}

function renderCardsView(el) {
  const ev = currentEvent();
  const list = cardsFor(ev); S.cardList = list;
  el.innerHTML = `
  <div class="view-head">
    <div><div class="eyebrow">Ready to share</div><h1 class="h-display">Share cards</h1>
      <p class="sub">Picture cards with the key information, made for WhatsApp and social media. Save one, share it straight from your phone, or copy the text version.</p></div>
    <div class="head-actions">${reportTabs()}</div>
  </div>
  <div class="toolbar">${ev ? eventPicker('Event') : '<span class="t-muted">No event yet, family cards only.</span>'}</div>
  <div class="card-gallery">${list.map((c, i) => `<div class="card-tile">
      <div class="card-frame"><div class="card-scale" data-card="${i}">${c.html()}</div></div>
      <div class="card-tile-f"><b>${c.icon} ${esc(c.title)}</b>
        <div class="flex gap-2"><button class="btn btn-wa xs" onclick="cardToWhatsApp(${i})" title="Send this picture on WhatsApp">${WA_ICON} WhatsApp</button>${navigator.canShare && !hasDesktop ? `<button class="btn btn-gold xs" onclick="shareCard(${i})">Share</button><button class="btn btn-ghost xs" onclick="saveCard(${i})">Save</button>` : `<button class="btn btn-gold xs" onclick="saveCard(${i})">Save picture</button>`}<button class="btn btn-ghost xs" onclick="copyOut(S.cardList[${i}].text())">Copy text</button></div></div></div>`).join('')}</div>`;
  logoDataUrl().then(src => el.querySelectorAll('[data-card-logo]').forEach(i => i.src = src));
  fitCards();
}
function fitCards() { document.querySelectorAll('.card-frame').forEach(f => { const c = f.firstElementChild; if (c) c.style.transform = `scale(${f.clientWidth / CARD_W})`; }); }
addEventListener('resize', () => { if (S.view === 'reports' && S.reportTab === 'cards') fitCards(); });
async function cardCanvas(i) {
  if (!window.html2canvas) await loadVendor('html2canvas.min.js');
  const host = document.createElement('div'); host.style.cssText = 'position:fixed;left:-10000px;top:0;';
  host.innerHTML = cardAt(i).html(); document.body.appendChild(host);
  const src = await logoDataUrl(); host.querySelectorAll('[data-card-logo]').forEach(im => im.src = src);
  await Promise.all([...host.querySelectorAll('img')].map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; })));
  // Pictures of flags are drawn into plain images first, so the saved card shows them whole
  await Promise.all([...host.querySelectorAll('img[src$=".svg"]')].map(async im => {
    try { const w = (im.width || 24) * 3, h = (im.height || 16) * 3, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      cv.getContext('2d').drawImage(im, 0, 0, w, h); const url = cv.toDataURL('image/png'); await new Promise(r => { im.onload = im.onerror = r; im.src = url; }); } catch (_) {}
  }));
  try { return await html2canvas(host.firstElementChild, { scale: 2, backgroundColor: '#03120F' }); } finally { host.remove(); }
}
// A card is named by its place in the gallery, or passed in directly (banking details)
const cardAt = (i) => typeof i === 'object' ? i : S.cardList[i];
const cardName = (i) => `Thatha-${cardAt(i).id}-${today()}.png`;
async function saveCard(i) {
  toast('Preparing picture…');
  const url = (await cardCanvas(i)).toDataURL('image/png');
  if (hasDesktop) { const p = await desktop.savePNG(url, cardName(i)); if (p) toast('Saved: ' + p.split(/[\\/]/).pop()); return; }
  const a = document.createElement('a'); a.download = cardName(i); a.href = url; a.click();
}
async function shareCard(i) {
  if (!navigator.canShare) return saveCard(i);
  try {
    const blob = await new Promise(r => cardCanvas(i).then(c => c.toBlob(r, 'image/png')));
    const file = new File([blob], cardName(i), { type: 'image/png' });
    if (navigator.canShare({ files: [file] })) await navigator.share({ files: [file], text: cardAt(i).text() });
    else saveCard(i);
  } catch (e) { if (e?.name !== 'AbortError') saveCard(i); }
}

// Straight to WhatsApp with the picture itself
const WA_ICON = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm0 18.2a8.2 8.2 0 01-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1112 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.6.8-.8 1-.3.2-.5.1a6.7 6.7 0 01-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 00-.7.3 3 3 0 00-.9 2.2 5.2 5.2 0 001.1 2.7 11.8 11.8 0 004.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 001.8-1.2 2.2 2.2 0 00.1-1.2c0-.1-.2-.2-.5-.3z"/></svg>';
async function cardToWhatsApp(i) {
  const c = cardAt(i);
  toast('Preparing the picture for WhatsApp…');
  const canvas = await cardCanvas(i);
  const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
  const file = new File([blob], cardName(i), { type: 'image/png' });
  // Phones: the share sheet sends the picture itself; choose WhatsApp there
  if (!hasDesktop && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], text: c.text() }); return; } catch (e) { if (e?.name === 'AbortError') return; }
  }
  // Computers: copy the picture, open WhatsApp, then paste it into the chat
  let copied = false;
  if (hasDesktop && desktop.copyImage) copied = await desktop.copyImage(canvas.toDataURL('image/png'));
  else if (navigator.clipboard?.write && window.ClipboardItem) { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); copied = true; } catch (_) {} }
  if (!copied) { await saveCard(i); toast('Picture saved. Attach it in WhatsApp with the 📎 button.'); }
  if (hasDesktop && desktop.openWhatsApp) await desktop.openWhatsApp(); else window.open('https://web.whatsapp.com/', '_blank', 'noopener');
  if (copied) cardPasteHint();
}
function cardPasteHint() {
  const mac = /Mac/i.test(navigator.platform);
  const m = openModal(`<div class="modal-head"><h3>${WA_ICON} Picture ready for WhatsApp</h3><button class="x" data-x>✕</button></div>
    <p style="margin:0 0 10px">The card is copied. In WhatsApp, open the chat or family group and press <kbd>${mac ? '⌘' : 'Ctrl'}</kbd> + <kbd>V</kbd> to paste it, then send.</p>
    <p class="t-muted" style="font-size:12.5px;margin:0">On a phone, the WhatsApp button opens the share menu with the picture attached.</p>
    <div class="modal-actions"><button class="btn btn-gold" data-x>Got it</button></div>`);
  m.querySelectorAll('[data-x]').forEach(b => b.onclick = () => closeModal(m));
}
