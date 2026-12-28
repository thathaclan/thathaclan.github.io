/* REPORTS, statement by country, exports */
'use strict';

VIEW_RENDER.reports = (el) => {
  if (S.reportTab === 'adoption') return renderAdoptionView(el);
  if (S.reportTab === 'overview') return renderOverviewView(el);
  if (S.reportTab === 'summaries') return renderSummariesView(el);
  if (S.reportTab === 'paycontacts') return renderPayContactsView(el);
  if (S.reportTab === 'cards') return renderCardsView(el);
  const ev = currentEvent();
  if (!ev) { el.innerHTML = `<div class="view-head"><div><h1 class="h-display">Reports by Country</h1></div><div class="head-actions">${reportTabs()}</div></div><div class="empty">No events yet.</div>`; return; }
  const rf = S.reportRegion || 'ALL';
  el.innerHTML = `
  <div class="view-head">
    <div><div class="eyebrow">Financial accounting statement</div><h1 class="h-display">Reports by Country</h1>
      <p class="sub">Report on South Africa, United Kingdom, Zimbabwe and Other contributions, or the whole clan. Only confirmed payments are counted.</p></div>
    <div class="head-actions">${reportTabs()}${eventPicker('Event')}</div>
  </div>
  <div class="toolbar">
    <div class="seg"><button class="${rf === 'ALL' ? 'on' : ''}" onclick="S.reportRegion='ALL';renderView()">🌐 Whole clan</button>${D().regions.map(r => `<button class="${rf === r.code ? 'on' : ''}" onclick="S.reportRegion='${r.code}';renderView()">${flag(r.code)} ${esc(r.name)}</button>`).join('')}</div>
    <div class="head-actions">
      <label class="check-pill toggle" style="font-size:12px;color:var(--text)"><input type="checkbox" id="rep-payers" ${S.repPayers !== false ? 'checked' : ''} onchange="S.repPayers=this.checked;renderStatement()"><span></span> Show payers</label>
      <button class="btn btn-gold sm shine" onclick="exportPNG()">Save WhatsApp PNG</button>
      <button class="btn btn-ghost sm" onclick="exportPDF()">Save A4 PDF</button>
      <button class="btn btn-ok sm" onclick="copyWhatsApp()">Copy WhatsApp text</button>
      <button class="btn btn-ghost sm" onclick="exportCSV()">CSV</button>
      <button class="btn btn-ghost sm" onclick="S.reportTab='summaries';renderView()">More WhatsApp summaries →</button>
    </div>
  </div>
  <div class="sheet-stage"><div id="report-sheet"></div></div>`;
  renderStatement();
};

let logoData = '';
async function logoDataUrl() {
  if (logoData) return logoData;
  logoData = await new Promise(res => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext('2d').drawImage(i, 0, 0); res(c.toDataURL('image/png')); }; i.onerror = () => res('logo.png'); i.src = 'logo.png'; });
  return logoData;
}
const DARK_ACC = { '#22D3EE': '#0E7490', '#34D399': '#047857', '#F59E0B': '#B45309', '#A78BFA': '#6D28D9', '#FB7185': '#BE123C', '#2DD4BF': '#0F766E', '#60A5FA': '#1D4ED8' };

async function renderStatement() {
  const sheet = $('#report-sheet'); if (!sheet) return;
  const ev = currentEvent(), m = eventMetrics(ev.id), rf = S.reportRegion || 'ALL';
  const showPayers = S.repPayers !== false;
  const R = rf === 'ALL' ? null : region(rf);
  const conf = m.conf.filter(c => !R || c.region_code === rf);
  const total = conf.reduce((a, c) => a + Number(c.amount_zar), 0);
  const logo = await logoDataUrl();
  const mono = "font-family:'JetBrains Mono',monospace";
  const th = 'font-size:10px;text-transform:uppercase;color:#64748B;font-weight:700;';
  const regionRows = m.regions.map(r => {
    const share = m.collected ? (r.total / m.collected * 100) : 0;
    const native = Object.entries(r.native).map(([c, v]) => fmtIn(v, c)).join(' + ') || '-';
    return `<tr style="border-bottom:1px solid #E5E7EB;${R && r.code === rf ? 'background:#FFF6DD;' : ''}"><td style="padding:7px 10px;font-weight:700;cursor:pointer" onclick="S.reportRegion='${r.code}';renderView()" title="Report for ${esc(r.name)} only">${flag(r.code)} ${esc(r.name)}</td><td style="padding:7px 10px;text-align:center;">${r.n}</td><td style="padding:7px 10px;${mono};font-size:11px;color:#475569;">${esc(native)}</td>
      <td style="padding:7px 10px;width:150px;"><div style="height:7px;background:#E8E2D2;border-radius:9px;overflow:hidden"><div style="width:${share.toFixed(1)}%;height:100%;background:#C9830B"></div></div></td>
      <td style="padding:7px 10px;text-align:right;${mono};font-weight:700;">${fmt(r.total)}</td></tr>`;
  }).join('');
  const sections = m.grands.map(g => {
    const rows = g.houses.map((h, i) => {
      const hc = conf.filter(c => c.child_house_id === h.id);
      const sum = hc.reduce((a, c) => a + Number(c.amount_zar), 0);
      const b = m.byHouse[h.id];
      const st = R ? (sum > 0 ? 'PAID' : '-') : ({ full: 'PAID', part: 'PARTIAL', exempt: 'EXEMPT', await: 'PENDING', pending: 'PENDING' }[b.status]);
      const col = st === 'PAID' ? '#047857' : st === 'PARTIAL' ? '#B45309' : st === 'EXEMPT' ? '#6D4BC0' : '#9A3412';
      if (R && !hc.length) return '';
      const payers = showPayers && hc.length ? `<div style="font-size:10.5px;color:#52605E;margin-top:2px;">${hc.map(c => `${flag(c.region_code,11)} ${esc(c.payer_name)} · ${esc(c.method || '')} · ${fmtIn(c.amount, c.currency)}`).join('<br>')}</div>` : '';
      return `<tr style="background:${i % 2 ? '#FAF8F3' : '#FFFFFF'};border-bottom:1px solid #E5E7EB;"><td style="padding:7px 12px 7px 24px;vertical-align:top;"><div style="font-weight:700;font-size:12.5px;color:#102220;cursor:pointer" onclick="jumpToHouse('${h.id}')" title="Open ${esc(h.name)} in the ledger">↳ ${esc(h.name)}</div>${payers}</td>
        <td style="padding:7px 8px;text-align:center;vertical-align:top;font-size:10.5px;font-weight:700;color:${col};">${st}</td>
        <td style="padding:7px 14px;text-align:right;vertical-align:top;${mono};font-size:12.5px;font-weight:700;color:#072826;">${fmt(sum)}</td></tr>`;
    }).join('');
    if (!rows) return '';
    const sub = conf.filter(c => g.houses.some(h => h.id === c.child_house_id)).reduce((a, c) => a + Number(c.amount_zar), 0);
    return `<tbody><tr style="background:#072826;color:#fff;"><td style="padding:8px 12px;font-family:'Cinzel',serif;font-weight:700;font-size:13px;letter-spacing:.06em;"><span style="display:inline-block;width:9px;height:9px;border-radius:9px;background:${g.accent};margin-right:8px;"></span>${esc(g.name)} GRAND HOUSE</td>
      <td style="padding:8px;text-align:center;font-size:11px;color:#FBC558;">${R ? '' : `${g.paid} of ${g.counting} paid`}</td><td style="padding:8px 14px;text-align:right;font-size:11px;color:#FBC558;">AMOUNT (${S.cur})</td></tr>${rows}
      <tr style="background:#F3EFE6;border-top:1.5px solid #072826;border-bottom:2px solid #072826;"><td colspan="2" style="padding:6px 12px;text-align:right;font-size:11px;font-weight:800;text-transform:uppercase;color:#072826;">Subtotal, ${esc(g.name)}</td><td style="padding:6px 14px;text-align:right;${mono};font-weight:800;color:#072826;">${fmt(sub)}</td></tr></tbody>`;
  }).join('');
  const curName = { ZAR: 'South African Rand (ZAR)', USD: 'US Dollar (USD)', GBP: 'British Pound (GBP)' }[S.cur];
  sheet.innerHTML = `
    <div style="height:8px;background:linear-gradient(90deg,#072826 70%,#F4A91E 70%);"></div>
    <div style="padding:26px 32px 28px;">
      <div style="display:flex;justify-content:space-between;align-items:center;padding-bottom:14px;border-bottom:2px solid #072826;gap:14px;">
        <div style="display:flex;align-items:center;gap:14px;"><img src="${logo}" style="height:60px;width:auto;"/>
          <div><div style="font-family:'Cinzel',serif;font-size:17px;font-weight:800;color:#072826;letter-spacing:.04em;">CHARLES THATHA NCUBE FAMILY</div>
          <div style="font-size:11.5px;font-weight:700;color:#C9830B;text-transform:uppercase;letter-spacing:.13em;">${R ? `${esc(R.name)} Contributions Report` : 'Official Contribution & Treasury Statement'}</div></div></div>
        <div style="text-align:right;font-size:10.5px;color:#475569;line-height:1.55;"><div><b>Generated:</b> ${fmtDateTime(new Date().toISOString())}</div><div><b>Currency:</b> ${curName}</div><div><b>Prepared by:</b> ${esc(S.me.full_name)}</div>
          ${ev.status === 'sealed' ? `<div style="color:#B45309;font-weight:800;">🔒 SEALED ${fmtDate(ev.sealed_at)}</div>` : '<div style="color:#047857;font-weight:700;">● Event open, interim statement</div>'}</div>
      </div>
      <div style="margin-top:14px;padding:13px 15px;background:#FAF8F3;border-left:4px solid #F4A91E;">
        <div style="font-size:13px;font-weight:800;color:#072826;">${esc(ev.title)}</div>
        <div style="font-size:11.5px;color:#475569;margin-top:3px;">${esc(ev.purpose || '')}</div>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-top:11px;padding-top:9px;border-top:1px solid #E2D9C5;">
          <div><div style="${th}">${R ? esc(R.name) + ' total' : 'Total confirmed'}</div><div style="${mono};font-size:16px;font-weight:800;color:#072826;">${fmt(total)}</div></div>
          <div><div style="${th}">Clan target</div><div style="${mono};font-size:13.5px;font-weight:700;color:#334155;">${fmt(m.target)}</div></div>
          <div><div style="${th}">Houses settled</div><div style="${mono};font-size:13.5px;font-weight:700;color:#047857;">${m.paidHouses} / ${m.counting} (${m.pct}%)</div></div>
          <div><div style="${th}">Pledge per house</div><div style="${mono};font-size:13.5px;font-weight:700;color:#C9830B;">${fmt(m.pledge)}</div></div>
        </div>
      </div>
      ${!R && exemptList(ev.id).length ? `<div style="margin-top:10px;padding:10px 14px;background:#F3EEFB;border:1px solid #D8CBF0;border-left:4px solid #7C5CC4;border-radius:6px;">
        <div style="font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:.1em;color:#4C2F8F;">🕊️ Exempt from this event · ${exemptList(ev.id).length} house${exemptList(ev.id).length === 1 ? '' : 's'} (not counted in the target)</div>
        <div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:6px;">${exemptList(ev.id).map(x => `<span style="display:inline-block;padding:3px 9px;border-radius:99px;background:#fff;border:1px solid #D8CBF0;font-size:11px;color:#2E1A5E;"><b>${esc(x.h.name)}</b>${x.g ? ' · ' + esc(x.g.name) : ''}${x.reason ? ' · <i>' + esc(x.reason) + '</i>' : ''}</span>`).join('')}</div></div>` : ''}
      <div style="margin-top:14px;">
        <div style="font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:.1em;color:#072826;margin-bottom:6px;">Contributions by Country</div>
        <table style="width:100%;border-collapse:collapse;font-size:11.5px;color:#102220;"><thead><tr style="background:#F3EFE6;"><th style="padding:6px 10px;text-align:left;${th}">Country</th><th style="padding:6px 10px;${th}">Payments</th><th style="padding:6px 10px;text-align:left;${th}">Original currencies</th><th style="padding:6px 10px;${th}">Share</th><th style="padding:6px 10px;text-align:right;${th}">Total</th></tr></thead><tbody>${regionRows}</tbody>
        <tfoot><tr style="border-top:2px solid #072826;"><td colspan="4" style="padding:7px 10px;text-align:right;font-weight:800;">ALL COUNTRIES</td><td style="padding:7px 10px;text-align:right;${mono};font-weight:800;">${fmt(m.collected)}</td></tr></tfoot></table>
      </div>
      <table style="width:100%;border-collapse:collapse;margin-top:16px;">
        <thead><tr style="border-top:2px solid #072826;border-bottom:2px solid #072826;background:#F3EFE6;color:#072826;font-size:10.5px;text-transform:uppercase;letter-spacing:.06em;"><th style="padding:7px 12px;text-align:left;">Grand House / Children House${showPayers ? ' &amp; payers' : ''}</th><th style="padding:7px 8px;width:80px;">Status</th><th style="padding:7px 14px;text-align:right;width:130px;">Confirmed</th></tr></thead>
        ${sections}
        <tfoot><tr style="background:#072826;color:#fff;"><td colspan="2" style="padding:11px 14px;text-align:right;font-family:'Cinzel',serif;font-size:13.5px;font-weight:800;letter-spacing:.05em;">${R ? `TOTAL, ${esc(R.name.toUpperCase())}` : 'GRAND TOTAL CONFIRMED'} (${S.cur})</td>
          <td style="padding:11px 14px;text-align:right;${mono};font-size:15px;font-weight:800;color:#F4A91E;border-bottom:4px double #F4A91E;">${fmt(total)}</td></tr></tfoot>
      </table>
      ${ev.status === 'sealed' ? `<div style="margin-top:14px;padding:10px 12px;border:1px dashed #C9830B;background:#FFF9EA;font-size:10px;color:#6B4A10;${mono};word-break:break-all;">SEALED RECORD · SHA-256 ${esc(ev.seal_hash || '')}</div>` : ''}
      <div style="margin-top:18px;padding-top:11px;border-top:1px solid #CBD5E1;display:flex;justify-content:space-between;align-items:flex-end;font-size:10.5px;color:#475569;">
        <div><div><b>Confirmed by country administrators</b> · four-eyes verified</div><div style="margin-top:2px;">Thatha Descendants · Charles Thatha Ncube Family Solidarity Treasury</div></div>
        <div style="text-align:right;"><div style="width:180px;border-bottom:1px solid #64748B;height:18px;margin-bottom:3px;"></div><div style="font-size:9.5px;text-transform:uppercase;letter-spacing:.08em;">Clan Administrator signature</div></div>
      </div>
    </div><div style="height:6px;background:#072826;"></div>`;
}

const fileStamp = () => S.reportTab === 'paycontacts' ? `Thatha-Bank-Accounts-and-Contacts-${today()}` : S.reportTab === 'adoption' ? `Thatha-Portal-Adoption-${today()}` : `Thatha-${(S.reportRegion && S.reportRegion !== 'ALL') ? S.reportRegion + '-' : ''}Statement-${today()}`;
async function sheetCanvas() {
  if (!window.html2canvas) await loadVendor('html2canvas.min.js');
  const sheet = $('#report-sheet'); const z = sheet.style.zoom; sheet.style.zoom = 1;
  try { return await html2canvas(sheet, { scale: 2, backgroundColor: '#FFFFFF' }); } finally { sheet.style.zoom = z; }
}
async function exportPNG() {
  toast('Preparing high-resolution image…');
  const url = (await sheetCanvas()).toDataURL('image/png');
  if (hasDesktop) { const p = await desktop.savePNG(url, fileStamp() + '.png'); if (p) toast('Saved: ' + p.split(/[\\/]/).pop()); }
  else { const a = document.createElement('a'); a.download = fileStamp() + '.png'; a.href = url; a.click(); }
}
async function exportPDF() {
  toast('Preparing A4 PDF…');
  if (hasDesktop) { const p = await desktop.savePDF($('#report-sheet').innerHTML, fileStamp() + '.pdf'); if (p) toast('Saved: ' + p.split(/[\\/]/).pop()); return; }
  const [canvas] = await Promise.all([sheetCanvas(), window.jspdf ? null : loadVendor('jspdf.umd.min.js')]);
  const { jsPDF } = window.jspdf; const pdf = new jsPDF('p', 'mm', 'a4');
  const W = pdf.internal.pageSize.getWidth(), H = pdf.internal.pageSize.getHeight(), h = canvas.height * W / canvas.width;
  const img = canvas.toDataURL('image/jpeg', .92); let left = h, pos = 0;
  pdf.addImage(img, 'JPEG', 0, pos, W, h); left -= H;
  while (left > 0) { pos = left - h; pdf.addPage(); pdf.addImage(img, 'JPEG', 0, pos, W, h); left -= H; }
  pdf.save(fileStamp() + '.pdf');
}
function copyWhatsApp() {
  const ev = currentEvent(), m = eventMetrics(ev.id), rf = S.reportRegion || 'ALL';
  const conf = m.conf.filter(c => rf === 'ALL' || c.region_code === rf);
  const bar = '══════════════════════════', thin = '──────────────────────────';
  const L = [bar, '*THATHA DESCENDANTS*', '_Charles Thatha Ncube Family Treasury_', bar, `*Event:* ${ev.title}${ev.status === 'sealed' ? ' 🔒' : ''}`, `*Date:* ${fmtDate(today())}`, `*Pledge / house:* ${fmt(m.pledge)}`, thin,
    `*TOTAL CONFIRMED (${S.cur}):* *${fmt(m.collected)}* / ${fmt(m.target)} (${m.pct}%)`, `*Houses settled:* ${m.paidHouses} of ${m.counting}`, ...(exemptList(ev.id).length ? [`*🕊️ Exempt:* ${exemptList(ev.id).map(x => x.h.name + (x.reason ? ' (' + x.reason + ')' : '')).join(', ')}`] : []), thin, '*BY COUNTRY*'];
  m.regions.forEach(r => L.push(`${r.flag} ${r.name}: *${fmt(r.total)}* (${r.n} payment${r.n === 1 ? '' : 's'})`));
  L.push(bar);
  if (rf !== 'ALL') L.push(`*${region(rf).flag} ${region(rf).name.toUpperCase()} DETAIL*`, thin);
  m.grands.forEach(g => {
    const lines = g.houses.map(h => {
      const hc = conf.filter(c => c.child_house_id === h.id); const s = hc.reduce((a, c) => a + Number(c.amount_zar), 0);
      if (rf !== 'ALL' && !hc.length) return null;
      const b = m.byHouse[h.id]; const icon = rf !== 'ALL' ? '✅' : { full: '✅', part: '🟡', exempt: '🕊️', await: '⏳', pending: '⬜' }[b.status];
      if (b.status === 'exempt') return `${icon} ${h.name}: _exempt${b.reason && b.reason !== 'Exempt' ? ', ' + b.reason : ''}_`;
      return `${icon} ${h.name}: *${fmt(s)}*${hc.length ? ', ' + hc.map(c => `${region(c.region_code).flag}${c.method ? ' ' + c.method : ''}`).join(', ') : ''}`;
    }).filter(Boolean);
    if (!lines.length) return;
    L.push(`*▪ ${g.name}* (${g.paid}/${g.counting} paid)`, ...lines, `_Subtotal: ${fmt(conf.filter(c => g.houses.some(h => h.id === c.child_house_id)).reduce((a, c) => a + Number(c.amount_zar), 0))}_`, '');
  });
  L.push(bar, `_Confirmed payments only · ${m.pend.length} awaiting confirmation_`);
  const text = L.join('\n');
  (hasDesktop ? desktop.copyText(text) : navigator.clipboard.writeText(text)).then(() => toast('WhatsApp report copied, paste it into your group.')).catch(() => toast('Could not copy to clipboard.', true));
}
function exportCSV() {
  const ev = currentEvent(), rf = S.reportRegion || 'ALL';
  const rows = D().contributions.filter(c => c.event_id === ev.id && (rf === 'ALL' || c.region_code === rf));
  const cols = ['Grand House', 'Children House', 'Payer', 'Country', 'Amount', 'Currency', 'FX to ZAR', 'Amount ZAR', 'Method', 'Reference', 'Date paid', 'Status', 'Submitted by', 'Reviewed by', 'Reviewed at', 'Review note'];
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [cols.map(q).join(','), ...rows.map(c => [grandOf(c.child_house_id)?.name, house(c.child_house_id)?.name, c.payer_name, region(c.region_code).name, c.amount, c.currency, c.fx_to_zar, c.amount_zar, c.method, c.reference, c.paid_on, c.status, memberName(c.submitted_by), c.reviewed_by ? memberName(c.reviewed_by) : '', c.reviewed_at || '', c.review_note || ''].map(q).join(','))].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = fileStamp() + '.csv'; a.click();
  toast('CSV downloaded, opens in Excel or Google Sheets.');
}
