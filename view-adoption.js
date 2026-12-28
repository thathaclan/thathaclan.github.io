/* ADOPTION REPORT, who has joined the portal, who is still to come, and warm invitations */
'use strict';

const SITE_LINK = 'https://thathaclan.github.io';

// ---------------- Figures ----------------
function adoptionStats() {
  const d = D();
  const houses = activeHouses();
  const houseIds = new Set(houses.map(h => h.id));
  const members = d.members || [];
  const approved = members.filter(m => m.status === 'approved');
  const pending = members.filter(m => m.status === 'pending');
  const known = approved.concat(pending);
  const ageOf = (p) => p.birth_date ? (Date.now() - new Date(p.birth_date).getTime()) / 31557600000 : null;
  const people = (d.people || []).filter(p => houseIds.has(p.child_house_id));
  const alive = people.filter(p => !p.is_deceased);
  const children = alive.filter(p => { const a = ageOf(p); return a !== null && a < 18; });
  const adults = alive.filter(p => { const a = ageOf(p); return !(a !== null && a < 18); });
  const linked = new Set(known.map(m => m.person_id).filter(Boolean));
  const norm = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const nameTwin = (p) => known.find(m => !m.person_id && m.child_house_id === p.child_house_id && norm(m.full_name) === norm(p.full_name));
  const joinedAdults = adults.filter(p => linked.has(p.id));
  const maybe = adults.filter(p => !linked.has(p.id) && nameTwin(p)).map(p => ({ p, m: nameTwin(p) }));
  const notYet = adults.filter(p => !linked.has(p.id) && !nameTwin(p));

  const byHouse = houses.map(h => {
    const hm = approved.filter(m => m.child_house_id === h.id);
    const hp = pending.filter(m => m.child_house_id === h.id);
    const ha = adults.filter(p => p.child_house_id === h.id);
    const hj = ha.filter(p => linked.has(p.id) || nameTwin(p));
    return { h, g: grandOf(h.id), members: hm, pending: hp, adults: ha.length, joinedAdults: hj.length, notYet: notYet.filter(p => p.child_house_id === h.id), reached: hm.length > 0 };
  });
  const grands = d.grand.map(g => {
    const rows = byHouse.filter(r => r.h.grand_house_id === g.id).sort((a, b) => a.h.sort - b.h.sort);
    return { g, rows, reached: rows.filter(r => r.reached).length, total: rows.length, members: rows.reduce((a, r) => a + r.members.length, 0) };
  }).filter(x => x.total);
  const byRegion = d.regions.map(r => ({ r, n: approved.filter(m => m.region_code === r.code).length, p: pending.filter(m => m.region_code === r.code).length }));
  const countries = [...new Set(approved.map(m => m.region_code === 'OTHER' ? (m.country || 'other countries') : region(m.region_code).name))].filter(Boolean);

  // Cumulative sign-ups (approved members, by the day they registered)
  const days = {};
  approved.forEach(m => { const k = String(m.created_at || '').slice(0, 10); if (k) days[k] = (days[k] || 0) + 1; });
  const keys = Object.keys(days).sort();
  let run = 0; const timeline = keys.map(k => ({ day: k, n: (run += days[k]) }));
  const since7 = approved.filter(m => Date.now() - new Date(m.created_at).getTime() < 7 * 864e5).length;
  const since30 = approved.filter(m => Date.now() - new Date(m.created_at).getTime() < 30 * 864e5).length;

  const housesReached = byHouse.filter(r => r.reached).length;
  const adultsJoined = joinedAdults.length + maybe.length;
  return {
    approved, pending, houses, byHouse, grands, byRegion, countries, timeline, since7, since30,
    housesReached, housesTotal: houses.length, housesPct: houses.length ? Math.round(housesReached / houses.length * 100) : 0,
    adults: adults.length, adultsJoined, adultsPct: adults.length ? Math.round(adultsJoined / adults.length * 100) : 0,
    children: children.length, passed: people.length - alive.length, notYet, maybe,
    unplaced: approved.filter(m => !m.person_id).length
  };
}

// ---------------- Report view ----------------
function renderAdoptionView(el) {
  const st = adoptionStats();
  S.adoptStats = st;
  el.innerHTML = `
  <div class="view-head">
    <div><div class="eyebrow">Family portal adoption</div><h1 class="h-display">Reports</h1>
      <p class="sub">Who has joined the portal so far, which houses and family members we still hope to welcome, and ready-made invitations to send with love.</p></div>
    <div class="head-actions">${reportTabs()}</div>
  </div>
  <div class="toolbar">
    <div class="t-muted" style="font-size:12.5px">Live figures · ${fmtDateTime(new Date().toISOString())}</div>
    <div class="head-actions">
      <button class="btn btn-gold sm shine" onclick="exportPNG()">Save WhatsApp PNG</button>
      <button class="btn btn-ghost sm" onclick="exportPDF()">Save A4 PDF</button>
      <button class="btn btn-ok sm" onclick="shareAdoptionWhatsApp()">Share on WhatsApp</button>
      <button class="btn btn-ghost sm" onclick="copyAdoptionSummary()">Copy summary</button>
    </div>
  </div>
  <div class="sheet-stage"><div id="report-sheet"></div></div>
  <div id="adopt-invite"></div>`;
  renderAdoptionSheet(st);
  renderInvitePanel(st);
}

function reportTabs() {
  const t = S.reportTab || 'money';
  const tab = (id, label) => `<button class="${t === id ? 'on' : ''}" onclick="S.reportTab='${id}';renderView()">${label}</button>`;
  return `<div class="seg">${tab('money', 'Statement')}${tab('overview', 'Overview')}${tab('cards', 'Share cards')}${tab('summaries', 'WhatsApp summaries')}${tab('adoption', 'Adoption &amp; invitations')}${tab('paycontacts', 'Bank accounts &amp; contacts')}</div>`;
}
async function renderAdoptionSheet(st) {
  const sheet = $('#report-sheet'); if (!sheet) return;
  const logo = await logoDataUrl();
  const mono = "font-family:'JetBrains Mono',monospace";
  const th = 'font-size:9.5px;text-transform:uppercase;color:#64748B;font-weight:700;letter-spacing:.05em;';
  const kpi = (label, value, sub, color = '#072826') => `<div style="padding:12px 14px;background:#FAF8F3;border:1px solid #EAE3D2;border-radius:10px;">
      <div style="${th}">${label}</div><div style="${mono};font-size:24px;font-weight:800;color:${color};line-height:1.15;margin-top:3px;">${value}</div><div style="font-size:10.5px;color:#64748B;margin-top:2px;">${sub}</div></div>`;
  const ring = (pct, label, sub) => {
    const r = 42, c = 2 * Math.PI * r, off = c * (1 - Math.min(100, pct) / 100);
    return `<div style="display:flex;align-items:center;gap:14px;">
      <svg width="110" height="110" viewBox="0 0 110 110"><circle cx="55" cy="55" r="${r}" fill="none" stroke="#EDE6D6" stroke-width="12"/>
        <circle cx="55" cy="55" r="${r}" fill="none" stroke="#C9830B" stroke-width="12" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" transform="rotate(-90 55 55)"/>
        <text x="55" y="61" text-anchor="middle" style="font:800 21px 'JetBrains Mono',monospace;fill:#072826">${pct}%</text></svg>
      <div><div style="font-size:13px;font-weight:800;color:#072826;">${label}</div><div style="font-size:11px;color:#475569;margin-top:3px;max-width:170px;">${sub}</div></div></div>`;
  };
  // Growth chart
  const tl = st.timeline;
  const growth = (() => {
    if (!tl.length) return '<div style="font-size:11px;color:#94A3B8;padding:30px 0;text-align:center;">The first sign-ups will appear here.</div>';
    const W = 340, H = 120, pad = 22;
    const pts = tl.length === 1 ? [{ ...tl[0] }, { ...tl[0] }] : tl;
    const max = Math.max(...pts.map(p => p.n), 1);
    const x = (i) => pad + (pts.length === 1 ? 0 : i * (W - pad * 2) / (pts.length - 1));
    const y = (n) => H - pad - (n / max) * (H - pad * 2);
    const line = pts.map((p, i) => `${x(i).toFixed(1)},${y(p.n).toFixed(1)}`).join(' ');
    const area = `${x(0)},${H - pad} ${line} ${x(pts.length - 1)},${H - pad}`;
    return `<svg width="100%" viewBox="0 0 ${W} ${H}" style="display:block">
      <line x1="${pad}" y1="${H - pad}" x2="${W - pad}" y2="${H - pad}" stroke="#E2D9C5"/>
      <polygon points="${area}" fill="rgba(201,131,11,.14)"/><polyline points="${line}" fill="none" stroke="#C9830B" stroke-width="2.5" stroke-linejoin="round"/>
      <circle cx="${x(pts.length - 1)}" cy="${y(pts[pts.length - 1].n)}" r="4" fill="#072826"/>
      <text x="${x(pts.length - 1) - 4}" y="${y(pts[pts.length - 1].n) - 8}" text-anchor="end" style="font:800 11px 'JetBrains Mono',monospace;fill:#072826">${pts[pts.length - 1].n}</text>
      <text x="${pad}" y="${H - 6}" style="font:600 9px sans-serif;fill:#64748B">${fmtDate(tl[0].day)}</text>
      <text x="${W - pad}" y="${H - 6}" text-anchor="end" style="font:600 9px sans-serif;fill:#64748B">${fmtDate(tl[tl.length - 1].day)}</text></svg>`;
  })();
  const maxR = Math.max(1, ...st.byRegion.map(x => x.n + x.p));
  const regionBars = st.byRegion.map(({ r, n, p }) => `<div style="display:grid;grid-template-columns:138px 1fr 54px;align-items:center;gap:8px;margin:5px 0;font-size:11.5px;">
      <div style="font-weight:700;color:#102220;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${flag(r.code)} ${esc(r.name)}</div>
      <div style="height:12px;background:#EFE9DB;border-radius:9px;overflow:hidden;display:flex;"><div style="width:${(n / maxR * 100).toFixed(1)}%;background:#072826;"></div><div style="width:${(p / maxR * 100).toFixed(1)}%;background:#F4C66A;"></div></div>
      <div style="${mono};font-weight:800;text-align:right;color:#072826;">${n}${p ? `<span style="color:#B45309;font-weight:700;"> +${p}</span>` : ''}</div></div>`).join('');
  const grandRows = st.grands.map(({ g, rows, reached, total, members }) => {
    const pct = total ? Math.round(reached / total * 100) : 0;
    const chips = rows.map(r => `<span style="display:inline-block;margin:2px 3px 2px 0;padding:2px 7px;border-radius:99px;font-size:9.5px;font-weight:700;${r.reached ? 'background:#E3F4EC;color:#047857;border:1px solid #A7DCC3;' : 'background:#FFF4E5;color:#9A3412;border:1px dashed #F2B77A;'}">${r.reached ? '✓' : '○'} ${esc(r.h.name)}${r.members.length ? ' · ' + r.members.length : ''}</span>`).join('');
    return `<tr style="border-bottom:1px solid #EEE7D8;vertical-align:top;">
      <td style="padding:8px 10px;width:150px;"><div style="font-weight:800;color:#072826;font-size:12px;">${esc(g.name)}</div><div style="font-size:10px;color:#64748B;margin-top:2px;">${members} member${members === 1 ? '' : 's'} joined</div></td>
      <td style="padding:8px 10px;width:150px;"><div style="height:9px;background:#EFE9DB;border-radius:9px;overflow:hidden;margin-top:4px;"><div style="width:${pct}%;height:100%;background:linear-gradient(90deg,#C9830B,#F4A91E);"></div></div>
        <div style="${mono};font-size:10.5px;font-weight:700;color:#334155;margin-top:4px;">${reached}/${total} houses · ${pct}%</div></td>
      <td style="padding:8px 10px;">${chips}</td></tr>`;
  }).join('');
  const notReached = st.byHouse.filter(r => !r.reached);
  sheet.innerHTML = `
    <div style="height:8px;background:linear-gradient(90deg,#072826 70%,#F4A91E 70%);"></div>
    <div style="padding:26px 32px 28px;">
      <div style="display:flex;justify-content:space-between;align-items:center;padding-bottom:14px;border-bottom:2px solid #072826;gap:14px;">
        <div style="display:flex;align-items:center;gap:14px;"><img src="${logo}" style="height:60px;width:auto;"/>
          <div><div style="font-family:'Cinzel',serif;font-size:17px;font-weight:800;color:#072826;letter-spacing:.04em;">CHARLES THATHA NCUBE FAMILY</div>
          <div style="font-size:11.5px;font-weight:700;color:#C9830B;text-transform:uppercase;letter-spacing:.13em;">Family Portal · Adoption Report</div></div></div>
        <div style="text-align:right;font-size:10.5px;color:#475569;line-height:1.55;"><div><b>Generated:</b> ${fmtDateTime(new Date().toISOString())}</div><div><b>Prepared by:</b> ${esc(S.me.full_name)}</div><div><b>Portal:</b> thathaclan.github.io</div></div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:16px;">
        ${kpi('Members joined', st.approved.length, `+${st.since7} this week · +${st.since30} in 30 days`)}
        ${kpi('Waiting to be welcomed', st.pending.length, 'registered, awaiting approval', '#B45309')}
        ${kpi('Houses represented', `${st.housesReached}<span style="font-size:14px;color:#64748B;">/${st.housesTotal}</span>`, `${st.housesTotal - st.housesReached} still to reach`, '#047857')}
        ${kpi('Countries', st.countries.length, esc(st.countries.slice(0, 4).join(' · ') || '-'))}
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-top:16px;align-items:center;padding:14px 16px;border:1px solid #EAE3D2;border-radius:12px;">
        ${ring(st.housesPct, 'Houses reached', `${st.housesReached} of our ${st.housesTotal} children houses have at least one member on the portal.`)}
        ${ring(st.adultsPct, 'Adults in the tree who joined', `${st.adultsJoined} of ${st.adults} living adults recorded in the family tree.`)}
      </div>

      <div style="display:grid;grid-template-columns:1.1fr 1fr;gap:18px;margin-top:16px;">
        <div><div style="font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:.1em;color:#072826;margin-bottom:6px;">Growth, members joined over time</div>${growth}</div>
        <div><div style="font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:.1em;color:#072826;margin-bottom:6px;">Members by country</div>${regionBars}
          <div style="font-size:9.5px;color:#64748B;margin-top:6px;"><span style="display:inline-block;width:9px;height:9px;background:#072826;border-radius:2px;"></span> joined &nbsp; <span style="display:inline-block;width:9px;height:9px;background:#F4C66A;border-radius:2px;"></span> waiting for approval</div></div>
      </div>

      <div style="margin-top:18px;">
        <div style="font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:.1em;color:#072826;margin-bottom:6px;">Every house, who has joined</div>
        <table style="width:100%;border-collapse:collapse;color:#102220;"><thead><tr style="background:#F3EFE6;"><th style="padding:6px 10px;text-align:left;${th}">Grand house</th><th style="padding:6px 10px;text-align:left;${th}">Reach</th><th style="padding:6px 10px;text-align:left;${th}">Children houses (✓ joined · ○ still to reach)</th></tr></thead>
        <tbody>${grandRows}</tbody></table>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:16px;">
        <div style="padding:12px 14px;background:#FFF9EC;border:1px solid #F2DDAE;border-radius:10px;">
          <div style="font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:.1em;color:#9A3412;">Houses we still hope to welcome (${notReached.length})</div>
          <div style="font-size:11px;color:#334155;margin-top:6px;line-height:1.6;">${notReached.length ? notReached.map(r => `${esc(r.h.name)} <span style="color:#94A3B8">(${esc(r.g?.name || '')})</span>`).join(' · ') : 'Every house is represented, thank you, family! 🤎'}</div>
        </div>
        <div style="padding:12px 14px;background:#F2F7F5;border:1px solid #CFE3DA;border-radius:10px;">
          <div style="font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:.1em;color:#047857;">The family tree at a glance</div>
          <div style="font-size:11px;color:#334155;margin-top:6px;line-height:1.7;">
            <b>${st.adultsJoined}</b> adults have joined · <b>${st.notYet.length}</b> adults not yet registered${st.maybe.length ? ` · <b>${st.maybe.length}</b> may already be registered (to link)` : ''}<br>
            <b>${st.children}</b> children and <b>${st.passed}</b> loved ones who have passed away are kept in the tree, they need no account.${st.unplaced ? `<br><b>${st.unplaced}</b> member${st.unplaced === 1 ? '' : 's'} still to be placed in the tree.` : ''}</div>
        </div>
      </div>

      <div style="margin-top:16px;padding:14px 16px;background:#072826;border-radius:12px;color:#F6E7C1;display:flex;gap:16px;align-items:center;">
        <div style="font-size:26px;">🤎</div>
        <div style="font-size:11.5px;line-height:1.6;"><b style="color:#F4A91E;font-size:12.5px;">An open invitation to every descendant of Charles Thatha Ncube</b><br>
          Join us at <b style="color:#fff;">thathaclan.github.io</b>, tap <b>Register</b>, choose your house, and an administrator will welcome you in. If you would like help, any family member listed above will gladly assist. <i>Umuntu ngumuntu ngabantu.</i></div>
      </div>

      <div style="margin-top:16px;padding-top:10px;border-top:1px solid #CBD5E1;font-size:10px;color:#64748B;display:flex;justify-content:space-between;">
        <div>Thatha Descendants · Family portal adoption report</div><div>Children under 18 and those who have passed away are not counted as "not yet joined".</div>
      </div>
    </div><div style="height:6px;background:#072826;"></div>`;
}

// ---------------- Invitations ----------------
const firstName = (n) => String(n || '').trim().split(/\s+/)[0] || '';
const listCountries = (arr) => arr.length <= 1 ? (arr[0] || 'across the world') : arr.slice(0, -1).join(', ') + ' and ' + arr[arr.length - 1];

const INVITES = {
  family: {
    label: 'Family group', who: 'For the family WhatsApp group',
    text: (st) => `Dear family 🤎

We are gently bringing the whole Charles Thatha Ncube family together in one place, our family tree, our family news, and the way we support one another in good times and in hard times. It is private, for the family only.

So far ${st.approved.length} of us have joined${st.countries.length ? `, from ${listCountries(st.countries)}` : ''}, and ${st.housesReached} of our ${st.housesTotal} houses are represented. Every name that joins makes our tree stronger, and we would truly love yours to be there too.

It takes about two minutes:
1️⃣ Open ${SITE_LINK}
2️⃣ Tap *Register* and choose your house
3️⃣ An administrator will welcome you in

If anything is unclear, or you would like someone to sit with you and help, please just reply here. It would be an honour to help.

_Umuntu ngumuntu ngabantu_, we are who we are because of each other. 🙏🏾`
  },
  elders: {
    label: 'Our elders', who: 'Respectful invitation for elders',
    text: () => `Greetings to our dear elders 🙏🏾

With great respect, we would like to share that the family has made a private place where the story of the Charles Thatha Ncube family is kept: our family tree, our family news, and how we stand together in times of need.

Your wisdom and your memories are the roots of this tree. We would be humbled to have you with us, and to have your help adding the names of those who came before us, whom only you remember.

There is nothing difficult to do. One of the younger family members can sit with you and register you at ${SITE_LINK} in a few minutes, or simply let us know, and we will gladly arrange it.

Thank you for everything you have given this family. 🤎`
  },
  house: {
    label: 'A house to reach', who: 'For a house with no one on the portal yet', needs: 'house',
    text: (st, x) => `Hello to our family of ${x.house} 🤎

We are bringing every house of the Charles Thatha Ncube family together on our family portal, and ${x.house} is very close to our hearts. No one from ${x.house} has joined yet, and the family does not feel complete without you.

Could one or two of you register at ${SITE_LINK}? Choose "${x.house}" as your house when you sign up. Once you are in, you can help add your branch to the family tree, so that our children and grandchildren will always know where they belong.

If you would like help, or would be willing to be the contact person for ${x.house}, please let us know, we are here for you. 🙏🏾`
  },
  personal: {
    label: 'Personal note', who: 'To one family member, from you', needs: 'person',
    text: (st, x) => `Hi ${x.first} 🤎

I hope you and your loved ones are well. I wanted to personally invite you to our family portal, where we keep the Charles Thatha Ncube family tree, our family news, and how we support one another.

You are already part of our family tree${x.house ? ` in ${x.house}` : ''}, and it would mean a lot to have you there yourself. It only takes a couple of minutes at ${SITE_LINK}${x.house ? `, choose "${x.house}" as your house when you register` : ''}.

If you get stuck at any point, just reply to me and I will gladly help.

With love,
${firstName(S.me?.full_name)}`
  },
  almost: {
    label: 'Almost there', who: 'For someone who registered and is waiting', needs: 'pending',
    text: (st, x) => `Hi ${x.first} 🤎

Thank you so much for registering on the Thatha Descendants family portal, it truly warms our hearts. Your registration has reached us, and you will be welcomed in very soon.

If you have not yet clicked the link in the confirmation e-mail, please check your inbox (and the Spam folder). If it has not arrived, just let us know and we will confirm it for you.

We are so glad you are here. 🙏🏾`
  },
  thanks: {
    label: 'Thank you', who: 'Thank those who joined, and ask them to share',
    text: (st) => `A heartfelt thank you 🤎

To each of the ${st.approved.length} family members who have joined the Thatha Descendants portal so far${st.countries.length ? `, from ${listCountries(st.countries)}` : ''}, thank you. ${st.housesReached} of our ${st.housesTotal} houses are now represented, and our family tree grows richer with every name.

If you know a cousin, an aunt, an uncle or a grandparent who has not joined yet, would you kindly share this link with them: ${SITE_LINK}
A personal word from you means more than any message we could send.

Together we are stronger. 🙏🏾`
  }
};

function renderInvitePanel(st) {
  const box = $('#adopt-invite'); if (!box) return;
  const admin = can.rank() >= 2;
  const k = S.inviteKind || 'family';
  const ctx = S.inviteCtx || {};
  const tpl = INVITES[k];
  const ready = !tpl.needs || (ctx.kind === tpl.needs && (ctx.house || ctx.first));
  const msg = ready ? tpl.text(st, ctx) : '';
  const notReached = st.byHouse.filter(r => !r.reached);
  const byHouseNotYet = st.byHouse.filter(r => r.notYet.length);
  box.innerHTML = `
  <div class="adopt-grid">
    <div class="card pad adopt-msg">
      <div class="section-title"><span>Invitations</span><em>warm, humble and ready to send</em></div>
      <div class="seg adopt-kinds">${Object.entries(INVITES).filter(([key]) => key !== 'almost' || admin).map(([key, v]) => `<button class="${key === k ? 'on' : ''}" onclick="pickInvite('${key}')">${v.label}</button>`).join('')}</div>
      <div class="t-muted" style="font-size:12px;margin:10px 0 8px">${esc(tpl.who)}${tpl.needs && ready ? `, <b>${esc(ctx.house && tpl.needs === 'house' ? ctx.house : ctx.name || '')}</b>` : ''}</div>
      ${ready ? `<textarea id="invite-text" class="adopt-text" rows="14" aria-label="Invitation message">${esc(msg)}</textarea>
      <div class="link-row" style="border:0;padding-top:0">
        <button class="btn btn-gold sm" onclick="inviteSend('wa')">Send on WhatsApp</button>
        <button class="btn btn-ghost sm" onclick="inviteSend('copy')">Copy</button>
        <button class="btn btn-ghost sm" onclick="inviteSend('mail')">E-mail</button>
        <span class="t-muted" style="font-size:11.5px;align-self:center">You can edit the words before sending.</span>
      </div>`
      : `<div class="empty" style="padding:26px 10px">${tpl.needs === 'house' ? 'Choose a house from <b>Houses we still hope to welcome</b> →' : tpl.needs === 'person' ? 'Choose a person from <b>Family members not yet joined</b> below.' : 'Choose someone from <b>Waiting to be welcomed</b> →'}</div>`}
    </div>

    <div class="adopt-side">
      <div class="card pad">
        <div class="section-title"><span>Houses we still hope to welcome</span><em>${notReached.length}</em></div>
        ${notReached.length ? `<div class="adopt-list">${notReached.map(r => `<div class="adopt-row"><div><b>${esc(r.h.name)}</b><small>${esc(r.g?.name || '')}${r.adults ? ` · ${r.adults} adult${r.adults === 1 ? '' : 's'} in the tree` : ''}</small></div>
          <button class="btn btn-ghost xs" onclick="pickInvite('house',{house:${esc(JSON.stringify(r.h.name))}})">Invite</button></div>`).join('')}</div>`
        : '<div class="empty">Every house is represented 🤎</div>'}
      </div>
      ${admin && st.pending.length ? `<div class="card pad" style="margin-top:14px">
        <div class="section-title"><span>Waiting to be welcomed</span><em>${st.pending.length}</em></div>
        <div class="adopt-list">${st.pending.map(m => `<div class="adopt-row"><div><b>${esc(m.full_name)}</b><small>${esc(houseLabel(m.child_house_id))} · ${timeAgo(m.created_at)}</small></div>
          <span style="display:flex;gap:4px"><button class="btn btn-ghost xs" onclick="pickInvite('almost',{name:${esc(JSON.stringify(m.full_name))},first:${esc(JSON.stringify(firstName(m.full_name)))}})">Message</button><button class="btn btn-ok xs" onclick="S.membersTab='pending';go('members')">Review</button></span></div>`).join('')}</div>
      </div>` : ''}
    </div>
  </div>

  <div class="card pad" style="margin-top:16px">
    <div class="section-title"><span>Family members not yet joined</span><em>${st.notYet.length} living adults in the family tree</em></div>
    <p class="t-muted" style="font-size:12.5px;margin:-4px 0 12px">Children under 18 and loved ones who have passed away are not listed, they are kept in the tree and need no account. Tap <b>Invite</b> for a personal message you can send.</p>
    ${byHouseNotYet.length ? `<div class="adopt-houses">${byHouseNotYet.map(r => `<details class="adopt-house" ${byHouseNotYet.length <= 4 ? 'open' : ''}><summary><b>${esc(r.h.name)}</b> <span class="t-muted">${esc(r.g?.name || '')}</span><span class="chip ${r.reached ? 'ok' : 'warn'}">${r.notYet.length} to invite</span></summary>
        <div class="adopt-people">${r.notYet.sort((a, b) => a.full_name.localeCompare(b.full_name)).map(p => `<div class="adopt-row"><div>${avatarHTML({ full_name: p.full_name, avatar_url: p.photo_url }, 'xs')} <b>${esc(p.full_name)}</b>${p.parent_id ? `<small>child of ${esc(person(p.parent_id)?.full_name || '')}</small>` : ''}</div>
          <button class="btn btn-ghost xs" onclick="pickInvite('personal',{name:${esc(JSON.stringify(p.full_name))},first:${esc(JSON.stringify(firstName(p.full_name)))},house:${esc(JSON.stringify(r.h.name))}})">Invite</button></div>`).join('')}</div></details>`).join('')}</div>`
    : '<div class="empty">Everyone recorded in the tree has joined, wonderful! 🤎</div>'}
  </div>

  ${admin && st.maybe.length ? `<div class="card pad" style="margin-top:16px">
    <div class="section-title"><span>May already be registered</span><em>${st.maybe.length} to link</em></div>
    <p class="t-muted" style="font-size:12.5px;margin:-4px 0 12px">These tree cards have the same name as a member in the same house who is not linked to the tree yet. Link them so they are not invited twice.</p>
    <div class="adopt-list">${st.maybe.map(({ p, m }) => `<div class="adopt-row"><div><b>${esc(p.full_name)}</b><small>${esc(house(p.child_house_id)?.name || '')} · member account: ${esc(m.full_name)}</small></div>
      <button class="btn btn-ghost xs" onclick="memberModal('${m.id}','tree')">Link in Manage</button></div>`).join('')}</div>
  </div>` : ''}`;
}

function pickInvite(kind, ctx) {
  S.inviteKind = kind;
  const need = INVITES[kind].needs || null;
  if (ctx) S.inviteCtx = { ...ctx, kind: need };
  else if (!S.inviteCtx || S.inviteCtx.kind !== need) S.inviteCtx = {};
  renderInvitePanel(S.adoptStats || adoptionStats());
  $('#adopt-invite')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function inviteSend(how) {
  const text = $('#invite-text')?.value || '';
  if (!text.trim()) return;
  if (how === 'copy') return (hasDesktop ? desktop.copyText(text) : navigator.clipboard.writeText(text)).then(() => toast('Message copied, paste it wherever you like.')).catch(() => toast('Could not copy to clipboard.', true));
  const url = how === 'wa' ? 'https://wa.me/?text=' + encodeURIComponent(text)
    : 'mailto:?subject=' + encodeURIComponent('An invitation to our family portal, Thatha Descendants') + '&body=' + encodeURIComponent(text.replace(/[*_]/g, ''));
  window.open(url, '_blank', 'noopener');
}

function adoptionSummaryText() {
  const st = S.adoptStats || adoptionStats();
  const bar = '══════════════════════════';
  const L = [bar, '*THATHA DESCENDANTS*', '_Family portal, who has joined_', bar,
    `👥 *${st.approved.length}* members joined${st.since7 ? ` (+${st.since7} this week)` : ''}`,
    `⏳ *${st.pending.length}* waiting to be welcomed`,
    `🏠 *${st.housesReached}/${st.housesTotal}* houses represented (${st.housesPct}%)`,
    `🌳 *${st.adultsJoined}/${st.adults}* adults in the family tree have joined`,
    st.countries.length ? `🌍 ${listCountries(st.countries)}` : '', '', '*BY COUNTRY*',
    ...st.byRegion.map(({ r, n }) => `${r.flag || ''} ${r.name}: *${n}*`), '', '*HOUSES WE STILL HOPE TO WELCOME*'];
  const nr = st.byHouse.filter(r => !r.reached);
  L.push(nr.length ? nr.map(r => `○ ${r.h.name}`).join('\n') : 'Every house is represented, thank you! 🤎');
  L.push('', bar, `Join us 🤎 ${SITE_LINK}`, '_Tap Register, choose your house, we will welcome you in._');
  return L.filter(x => x !== '').join('\n').replace(/\n\*BY/, '\n\n*BY').replace(/\n\*HOUSES/, '\n\n*HOUSES');
}
function shareAdoptionWhatsApp() { window.open('https://wa.me/?text=' + encodeURIComponent(adoptionSummaryText()), '_blank', 'noopener'); }
function copyAdoptionSummary() {
  const text = adoptionSummaryText();
  (hasDesktop ? desktop.copyText(text) : navigator.clipboard.writeText(text)).then(() => toast('Summary copied, paste it into the family group.')).catch(() => toast('Could not copy to clipboard.', true));
}
