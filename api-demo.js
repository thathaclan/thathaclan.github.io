/* =====================================================================
   DEMO BACKEND, same interface as the Supabase backend, stored in this
   browser. Mirrors the database rules so every role can be tried safely.
   ===================================================================== */
'use strict';

function createDemoApi() {
  const KEY = 'thatha_demo_db_v2';
  const SESSION = 'thatha_demo_session';
  const PASS = 'demo1234';
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Math.random().toString(36).slice(2) + Date.now());
  const now = () => new Date().toISOString();
  const today = () => new Date().toISOString().slice(0, 10);
  const RANK = { member: 1, house_rep: 2, country_admin: 3, clan_admin: 4, super_user: 5 };
  let db = null;
  const listeners = new Set();

  async function sha256(t) {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  }
  const fail = (m) => { throw new Error(m); };
  const save = () => { localStorage.setItem(KEY, JSON.stringify(db)); listeners.forEach(cb => cb()); };
  const me = () => { const id = localStorage.getItem(SESSION); return db.profiles.find(p => p.id === id) || null; };
  const approved = () => { const m = me(); return m && m.status === 'approved' ? m : null; };
  const hasRank = (r) => { const m = approved(); return !!m && RANK[m.role] >= RANK[r]; };
  const audit = (action, entity, entity_id, details) => {
    const m = me();
    db.audit.unshift({ id: db.audit.length + 1, at: now(), actor: m?.id || null, actor_name: m?.full_name || 'system', action, entity, entity_id: String(entity_id ?? ''), details });
  };
  const eventOf = (id) => db.events.find(e => e.id === id);
  const assertOpen = (eventId) => { if (eventOf(eventId)?.status === 'sealed') fail('This event is sealed and cannot be altered.'); };

  // ---------------- seed ----------------
  async function seed() {
    db = { settings: { super_user_email: SUPER_USER_EMAIL, clan_name: 'Charles Thatha Ncube', base_currency: 'ZAR' },
      regions: DEFAULT_REGIONS.map(r => ({ ...r })), grand: [], houses: [], people: [], profiles: [], events: [], exemptions: [], contributions: [], announcements: [], audit: [], tributes: [] };
    DEFAULT_GRAND.forEach(([id, name, accent, kids], gi) => {
      db.grand.push({ id, name, accent, sort: gi + 1 });
      kids.forEach((k, ki) => {
        const [hid, n] = k.split(':');
        db.houses.push({ id: hid, grand_house_id: id, name: `${n} House`, sort: ki + 1, archived: false });
        db.people.push({ id: uid(), child_house_id: hid, parent_id: null, full_name: n, is_house_founder: true, is_deceased: false, gender: null, birth_date: null, death_date: null, birth_place: '', resting_place: '', notes: '', photo_url: '', created_at: now(), updated_at: now() });
      });
    });
    const P = (email, full_name, role, region_code, child_house_id, status = 'approved', admin_region = null, extra = {}) =>
      db.profiles.push({ id: uid(), email, full_name, role, region_code, child_house_id, status, admin_region, phone: '', country: DEFAULT_REGIONS.find(r => r.code === region_code)?.name || '', city: '', created_at: now(), approved_at: status === 'approved' ? now() : null, ...extra });
    P(SUPER_USER_EMAIL, 'Vuselelo Dube', 'super_user', 'SA', null);
    P('clan.admin@thatha.demo', 'Nomathemba Masiane', 'clan_admin', 'SA', 'julia-grace');
    P('sa.admin@thatha.demo', 'Demo SA Administrator', 'country_admin', 'SA', 'paul-charles', 'approved', 'SA');
    P('uk.admin@thatha.demo', 'Demo UK Administrator', 'country_admin', 'UK', 'eliz-job', 'approved', 'UK');
    P('zw.admin@thatha.demo', 'Demo Zimbabwe Administrator', 'country_admin', 'ZW', 'esth-ruth', 'approved', 'ZW');
    P('rep@thatha.demo', 'Demo House Representative', 'house_rep', 'SA', 'julia-michael');
    P('member@thatha.demo', 'Demo Member (UK)', 'member', 'UK', 'julia-michael', 'approved', null, { city: 'London' });
    P('pending@thatha.demo', 'Demo Applicant (Zimbabwe)', 'member', 'ZW', 'paul-zeus', 'pending', null, { city: 'Bulawayo', relationship_note: 'Grandchild of Zeus' });

    // Some family-tree depth for Michael House
    const founder = db.people.find(p => p.child_house_id === 'julia-michael' && p.is_house_founder);
    Object.assign(founder, { birth_date: '1938-04-12', death_date: '2011-08-30', is_deceased: true, resting_place: 'Bulawayo', gender: 'male' });
    const kid1 = { id: uid(), child_house_id: 'julia-michael', parent_id: founder.id, full_name: 'Sibusiso Ncube', gender: 'male', birth_date: '1964-02-01', is_deceased: false, created_at: now(), updated_at: now() };
    const kid2 = { id: uid(), child_house_id: 'julia-michael', parent_id: founder.id, full_name: 'Nokuthula Ncube', gender: 'female', birth_date: '1968-09-17', death_date: '2026-11-20', is_deceased: true, resting_place: 'Johannesburg', created_at: now(), updated_at: now() };
    const gk = { id: uid(), child_house_id: 'julia-michael', parent_id: kid1.id, full_name: 'Thandi Ncube', gender: 'female', birth_date: '1992-05-05', is_deceased: false, created_at: now(), updated_at: now() };
    db.people.push(kid1, kid2, gk);
    // Dates around today so the Birthdays & Remembrance page has something to show
    const md = (days, y) => { const d = new Date(); d.setDate(d.getDate() + days); return `${y}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    gk.birth_date = md(0, 1992);
    kid1.birth_date = md(9, 1964);
    Object.assign(founder, { birth_date: md(5, 1938), death_date: md(-2, 2011), burial_date: md(4, 2011) });
    db.people.filter(p => p.is_house_founder && !p.is_deceased).slice(3, 9).forEach((p, i) => { p.birth_date = md(2 + i * 6, 1950 + i * 3); });

    const su = db.profiles[0];
    const past = { id: uid(), title: 'Easter Family Gathering 2026', purpose: 'Contribution towards the family Easter gathering and the patriarch\'s memorial service.', kind: 'celebration', pledge_per_house: 300, start_date: '2026-03-01', due_date: '2026-04-01', status: 'open', created_by: su.id, created_at: '2026-03-01T08:00:00Z', updated_at: now() };
    const cur = { id: uid(), ...DEFAULT_EVENT, in_memory_of: kid2.id, start_date: '2026-11-22', due_date: '2026-12-15', status: 'open', created_by: su.id, created_at: now(), updated_at: now() };
    db.events.push(past, cur);
    db.exemptions.push({ event_id: cur.id, child_house_id: 'julia-michael', reason: 'Bereaved house' });

    const C = (ev, house, payer, region, amount, currency, method, status, by, rev) => db.contributions.push({
      id: uid(), event_id: ev.id, child_house_id: house, payer_name: payer, region_code: region, amount, currency,
      fx_to_zar: FX_FALLBACK_TO_ZAR[currency], amount_zar: Math.round(amount * FX_FALLBACK_TO_ZAR[currency] * 100) / 100,
      method, reference: '', paid_on: today(), notes: '', proof_url: '', status, submitted_by: by, reviewed_by: rev, reviewed_at: rev ? now() : null, review_note: '', created_at: now(), updated_at: now() });
    const byEmail = (e) => db.profiles.find(p => p.email === e).id;
    // Past event: fully confirmed, then sealed
    db.houses.forEach((h, i) => { if (i % 3 !== 2) C(past, h.id, h.name.replace(' House', '') + ' family', ['SA', 'UK', 'ZW', 'OTHER'][i % 4], 300 / FX_FALLBACK_TO_ZAR[['ZAR', 'GBP', 'USD', 'USD'][i % 4]], ['ZAR', 'GBP', 'USD', 'USD'][i % 4], ['EFT / Bank Transfer', 'Wise', 'EcoCash', 'PayPal'][i % 4], 'confirmed', su.id, byEmail('clan.admin@thatha.demo')); });
    db.contributions.forEach(c => { c.amount = Math.round(c.amount * 100) / 100; if (c.event_id === past.id) c.fx_to_zar = Math.round(300 / c.amount * 1e6) / 1e6; c.amount_zar = Math.round(c.amount * c.fx_to_zar * 100) / 100; if (c.event_id === past.id) c.amount_zar = Math.max(c.amount_zar, 300); });
    // Current event
    C(cur, 'julia-grace', 'Grace family', 'SA', 750, 'ZAR', 'PayShap', 'confirmed', byEmail('clan.admin@thatha.demo'), byEmail('sa.admin@thatha.demo'));
    C(cur, 'eliz-job', 'Demo UK Administrator', 'UK', 25, 'GBP', 'UK Faster Payments', 'confirmed', byEmail('uk.admin@thatha.demo'), byEmail('clan.admin@thatha.demo'));
    C(cur, 'paul-zeus', 'Zeus family', 'ZW', 30, 'USD', 'EcoCash', 'confirmed', byEmail('zw.admin@thatha.demo'), su.id);
    C(cur, 'julia-lucian', 'Lucian family', 'UK', 22, 'GBP', 'Wise', 'submitted', byEmail('member@thatha.demo'), null);
    C(cur, 'nya-sophie', 'Sophie family', 'OTHER', 30, 'USD', 'PayPal', 'submitted', byEmail('rep@thatha.demo'), null);
    C(cur, 'esth-ruth', 'Ruth family', 'ZW', 15, 'USD', 'InnBucks', 'submitted', byEmail('member@thatha.demo'), null);

    db.announcements.push({ id: uid(), title: 'Welcome to the Thatha Descendants portal', body: 'Register, wait for approval, then record your house\'s contributions and help complete the family tree. Payments are confirmed by the administrator for your country.', pinned: true, created_by: su.id, created_at: now() });

    // A lively family wall and some conversations for the demo
    const ids = db.profiles.filter(p => p.status === 'approved').map(p => p.id);
    const ago = (h) => new Date(Date.now() - h * 3600e3).toISOString();
    db.messages = []; db.posts = []; db.comments = []; db.reactions = []; db.media = []; db.pphotos = [];
    const say = (a, b, body, h) => db.messages.push({ id: uid(), sender_id: ids[a], recipient_id: ids[b], body, created_at: ago(h), read_at: h > 30 ? ago(h - 1) : null });
    [[1, 0, 'Hello Vuselelo, thank you for setting up the family portal 🙏🏾', 50], [0, 1, 'Pleasure! Please help me get the Grace House tree complete.', 49], [1, 0, 'Will do this weekend.', 48], [2, 0, 'Morning cousin, the UK contributions are coming in.', 30], [0, 2, 'Great news, thank you!', 29], [3, 1, 'Can we meet about the December gathering?', 12], [1, 3, 'Yes, Saturday works.', 11], [4, 0, 'Uncle, I have added my children to the tree.', 3], [5, 2, 'Hi, how do I record a payment from London?', 2]]
      .forEach(([a, b, t, h]) => { if (ids[a] && ids[b]) say(a, b, t, h); });
    const post = (a, body, h, extra = {}) => { const p = { id: uid(), author_id: ids[a], kind: 'post', audience: 'ALL', body, media_ref: null, pinned: false, send_email: false, created_at: ago(h), edited_at: null, ...extra }; db.posts.push(p); return p; };
    const n1 = post(0, 'Family meeting: Saturday 20 December at 10:00, Grace House in Bulawayo and on WhatsApp video. All houses please send one representative. 🙏🏾', 40, { kind: 'notice', pinned: true, send_email: true });
    const p1 = post(1, 'So proud of our family, 30 houses contributed to the Easter gathering! Let us do even better this time. 💛', 20);
    const p2 = post(4, 'Does anyone have old photos of Gogo Julia? I would love to add them to the family tree.', 6);
    db.comments.push({ id: uid(), post_id: p2.id, author_id: ids[1], body: 'I have a few from 1985, will scan them this week!', created_at: ago(5) }, { id: uid(), post_id: p1.id, author_id: ids[2], body: 'The UK side is ready 🇬🇧', created_at: ago(18) }, { id: uid(), post_id: n1.id, author_id: ids[3], body: 'Paulos House will be there.', created_at: ago(30) });
    // A short thread, so replies and their reactions can be seen in the demo
    { const c1 = db.comments[0], r = (a, parent, body, h) => { const c = { id: uid(), post_id: p2.id, parent_id: parent.id, author_id: ids[a], body, created_at: ago(h), edited_at: null }; db.comments.push(c); return c; };
      const r1 = r(4, c1, 'Thank you so much, that would mean the world to us.', 4.5), r2 = r(0, r1, 'Please add them to the Memories page as well. 🙏🏾', 4); r(1, r2, 'I will do that on Saturday.', 3);
      db.commentReactions = [[c1, 0, '❤️'], [c1, 4, '🙏'], [r1, 1, '👍']].map(([c, i, e]) => ({ comment_id: c.id, member_id: ids[i], emoji: e, created_at: now() })); }
    [[p1, 0, '❤️'], [p1, 2, '🎉'], [p1, 3, '👍'], [n1, 1, '🙏'], [n1, 2, '👍'], [p2, 0, '❤️']].forEach(([p, i, e]) => ids[i] && db.reactions.push({ post_id: p.id, member_id: ids[i], emoji: e, created_at: now() }));
    db.profiles.forEach((p, i) => { p.last_seen = i % 3 === 0 ? now() : new Date(Date.now() - (i + 1) * 3 * 3600e3).toISOString(); });
    db.profiles[0].skills = ['IT & computers', 'Project management', 'Family history']; if (db.profiles[1]) db.profiles[1].skills = ['Accounting', 'Cooking', 'Event planning'];
    db.endorsements = ids[1] && ids[2] ? [{ endorser_id: ids[1], member_id: ids[0], skill: 'IT & computers', created_at: now() }, { endorser_id: ids[2], member_id: ids[0], skill: 'IT & computers', created_at: now() }, { endorser_id: ids[0], member_id: ids[1], skill: 'Event planning', created_at: now() }] : [];
    const poll = post(2, 'Where should we hold the 2027 family gathering?', 8, { poll: { options: ['Bulawayo', 'Johannesburg', 'Durban', 'Online'] } });
    db.votes = [[0, 0], [1, 0], [3, 1], [4, 3]].filter(([i]) => ids[i]).map(([i, o]) => ({ post_id: poll.id, member_id: ids[i], option: o, created_at: now() }));
    db.payAccounts = [{ id: uid(), event_id: null, region_code: 'SA', kind: 'bank', label: 'Thatha Family Fund (South Africa)', bank_name: 'FNB', account_name: 'Thatha Descendants Family Fund', account_number: '62 000 000 000', branch_code: '250 655', swift: null, currency: 'ZAR', reference_hint: 'Your Children House name, e.g. GRACE', contact_name: null, contact_phone: null, instructions: 'Send proof of payment through "Record my payment".', active: true, sort: 1, created_at: now(), updated_at: now() },
      { id: uid(), event_id: null, region_code: 'UK', kind: 'bank', label: 'UK collection account', bank_name: 'Monzo', account_name: 'Demo UK Administrator', account_number: '12345678', branch_code: '04-00-04', swift: null, currency: 'GBP', reference_hint: 'House name + THATHA', contact_name: null, contact_phone: null, instructions: null, active: true, sort: 2, created_at: now(), updated_at: now() },
      { id: uid(), event_id: null, region_code: 'ZW', kind: 'mobile', label: 'EcoCash (Zimbabwe)', bank_name: 'EcoCash', account_name: 'Demo Zimbabwe Administrator', account_number: '+263 77 000 0000', branch_code: null, swift: null, currency: 'USD', reference_hint: 'House name', contact_name: null, contact_phone: null, instructions: null, active: true, sort: 3, created_at: now(), updated_at: now() },
      { id: uid(), event_id: null, region_code: null, kind: 'cash', label: 'Cash at the family gathering', bank_name: null, account_name: null, account_number: null, branch_code: null, swift: null, currency: null, reference_hint: null, contact_name: 'Nomathemba Masiane', contact_phone: '+27 82 000 0000', instructions: 'Hand cash to the Clan Administrator, who will record it and give you a receipt.', active: true, sort: 4, created_at: now(), updated_at: now() }];
    [[1, `👋🏾 ${db.profiles[1]?.full_name} joined the family portal. Say hello and welcome them!`, 70], [3, '🌳 added Lindiwe to the Charles House family tree.', 26], [2, '🕯️ lit a candle in memory of Nokuthula Ncube.', 9]].forEach(([i, b, h]) => ids[i] && db.posts.push({ id: uid(), author_id: ids[i], kind: 'activity', activity_ref: 'seed' + i, audience: 'ALL', body: b, media_ref: null, pinned: false, send_email: false, created_at: ago(h), edited_at: null }));
    db.stars = [];
    const td = (d) => new Date(Date.now() - d * 864e5).toISOString().slice(0, 10);
    [[1, 0, 5, 'organiser', 'Thank you for building this portal for all of us!', 2], [2, 0, 5, 'helpful', null, 1], [3, 1, 4, 'kind', 'Always checks on everyone', 3], [0, 1, 5, 'faithful', null, 1], [4, 2, 5, 'helpful', 'Helped me record my payment', 0], [5, 0, 4, 'wisdom', null, 0]]
      .forEach(([g, r, n, why, note, d]) => ids[g] && ids[r] && db.stars.push({ id: uid(), giver_id: ids[g], receiver_id: ids[r], stars: n, reason: why, note, context: null, created_at: new Date(Date.now() - d * 864e5).toISOString(), given_on: td(d) }));
    db.achievements = []; ids.forEach(id => demoCheck(id, true));
    db.profiles.forEach(p => { if (p.id === ids[0]) Object.assign(p, { bio: 'Keeper of the family portal. IT engineer in Boksburg, father, and proud grandson of Charles Thatha Ncube.', occupation: 'IT engineer' }); });

    // Seal the past event with the same logic the database uses
    localStorage.setItem(SESSION, byEmail('clan.admin@thatha.demo'));
    await api.sealEvent(past.id, 'Closed after the Easter gathering.');
    localStorage.removeItem(SESSION);
    save();
  }

  // Same news feed the database writes (supabase/activity.sql)
  function demoActivity(author, body, ref, media) {
    const a = db.profiles.find(p => p.id === author); if (!a || a.status !== 'approved') return;
    db.posts = db.posts || []; if (ref && db.posts.some(p => p.activity_ref === ref)) return;
    db.posts.unshift({ id: uid(), author_id: author, kind: 'activity', activity_ref: ref, audience: 'ALL', body, media_ref: media || null, pinned: false, send_email: false, created_at: now(), edited_at: null });
  }
  // What a star is for (a short version of star_about in supabase/star-reasons.sql)
  function demoStarAbout(context, to) {
    const [k, id] = String(context || '').split(':');
    if (k === 'goal') return (db.achievements || []).some(a => a.member_id === to && a.code === id) ? 'their family milestone: ' + GOALS[id][1] : null;
    if (k === 'comment') return (db.comments || []).some(c => c.id === id && c.author_id === to) ? 'their comment on the Family Wall' : null;
    const p = k === 'post' && (db.posts || []).find(x => x.id === id && x.author_id === to); if (!p) return null;
    if (p.kind === 'notice') return 'their family notice';
    if (p.kind === 'achievement') return 'their family milestone: ' + p.body.split('!')[0].split(db.profiles.find(x => x.id === to).full_name + ' ').pop();
    return p.kind === 'post' && p.body ? 'their post on the Family Wall' : 'what they shared on the Family Wall';
  }
  function demoConnections() {
    const priv = new Set(db.profiles.filter(p => p.prefs?.private_connections).map(p => p.id)), m = {};
    (db.messages || []).forEach(x => { if (priv.has(x.sender_id) || priv.has(x.recipient_id)) return; const [a, b] = [x.sender_id, x.recipient_id].sort(); const k = a + '|' + b; m[k] = (m[k] || 0) + 1; });
    return Object.entries(m).map(([k, n]) => { const [a, b] = k.split('|'); return { a, b, n }; });
  }
  // Same points, rating and goals as the database (supabase/gamification.sql)
  function demoScores() {
    const day = (t) => String(t).slice(0, 10);
    return db.profiles.filter(p => p.status === 'approved').map(p => {
      const id = p.id, cnt = (arr, f) => (arr || []).filter(f).length;
      const posts = cnt(db.posts, x => x.author_id === id && x.kind === 'post'), comments = cnt(db.comments, x => x.author_id === id);
      const perDay = {}; (db.messages || []).filter(x => x.sender_id === id).forEach(x => { perDay[day(x.created_at)] = (perDay[day(x.created_at)] || 0) + 1; });
      const messages = Object.values(perDay).reduce((a, n) => a + Math.min(n, 50), 0);
      const tributes = cnt(db.tributes, x => x.author_id === id), media = cnt(db.media, x => x.owner_id === id);
      const got = (db.stars || []).filter(x => x.receiver_id === id), stars_received = got.reduce((a, x) => a + x.stars, 0);
      const star_givers = new Set(got.map(x => x.giver_id)).size, rating = got.length ? Math.round(got.reduce((a, x) => a + x.stars, 0) / got.length * 10) / 10 : null;
      const stars_sent = cnt(db.stars, x => x.giver_id === id);
      const close = new Set(); (db.messages || []).forEach(x => { if (x.sender_id === id) close.add(x.recipient_id); if (x.recipient_id === id) close.add(x.sender_id); });
      const events = new Set(db.contributions.filter(c => c.submitted_by === id && c.status === 'confirmed').map(c => c.event_id)).size;
      const points = posts * 5 + comments * 2 + messages + tributes * 3 + media * 2 + stars_received + stars_sent + close.size * 10 + events * 20 + cnt(db.endorsements, x => x.member_id === id) * 2 + cnt(db.votes, x => x.member_id === id);
      return { member_id: id, points, posts, comments, messages, tributes, media, stars_received, star_givers, rating, stars_sent, close_family: close.size, events };
    });
  }
  const GOALS = { first_post: ['✍🏾', 'shared their first post on the family wall'], first_message: ['💬', 'sent their first private message'], close_5: ['🤝🏾', 'now has 5 close family members'], close_15: ['🫶🏾', 'now has 15 close family members'], stars_10: ['⭐', 'received 10 stars of appreciation'], stars_50: ['🌟', 'received 50 stars of appreciation'], rated_high: ['🏅', 'is rated 4.5 stars or more by 5 family members'], storyteller: ['📖', 'has shared 10 posts with the family'], photographer: ['📸', 'has added 10 family photos and videos'], remembrancer: ['🕯️', 'has left 10 birthday wishes, candles and memories'], giver: ['🎁', 'has contributed to 3 family events'], appreciator: ['💛', 'has given stars of appreciation 10 times'], points_100: ['🌱', 'reached 100 activity points · Growing roots'], points_300: ['🌿', 'reached 300 activity points · Connector'], points_1000: ['🌳', 'reached 1,000 activity points · Family pillar'] };
  function demoCheck(id, quiet) {
    const s = demoScores().find(x => x.member_id === id); if (!s) return;
    db.achievements = db.achievements || [];
    const earned = { first_post: s.posts >= 1, first_message: s.messages >= 1, close_5: s.close_family >= 5, close_15: s.close_family >= 15, stars_10: s.stars_received >= 10, stars_50: s.stars_received >= 50, rated_high: s.star_givers >= 5 && s.rating >= 4.5, storyteller: s.posts >= 10, photographer: s.media >= 10, remembrancer: s.tributes >= 10, giver: s.events >= 3, appreciator: s.stars_sent >= 10, points_100: s.points >= 100, points_300: s.points >= 300, points_1000: s.points >= 1000 };
    Object.entries(earned).forEach(([code, ok]) => {
      if (!ok || db.achievements.some(a => a.member_id === id && a.code === code)) return;
      db.achievements.unshift({ member_id: id, code, achieved_at: now() });
      if (!quiet) { const name = db.profiles.find(p => p.id === id)?.full_name; (db.posts = db.posts || []).unshift({ id: uid(), author_id: id, kind: 'achievement', audience: 'ALL', body: `${GOALS[code][0]} ${name} ${GOALS[code][1]}! Congratulate them with a star or a comment.`, media_ref: null, pinned: false, send_email: false, created_at: now(), edited_at: null }); }
    });
  }
  function load() {
    try { db = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) { db = null; }
    // Mirrors supabase/regions-au.sql: Australia is its own country
    if (db && db.regions && !db.regions.some(r => r.code === 'AU')) {
      db.regions.push({ code: 'AU', name: 'Australia', currency: 'AUD', flag: '🇦🇺', sort: 4 });
      db.regions.forEach(r => { if (r.code === 'OTHER') r.sort = 5; });
      (db.profiles || []).forEach(p => { if (p.region_code === 'OTHER' && /australia/i.test(p.country || '')) p.region_code = 'AU'; });
    }
  }

  // ---------------- API ----------------
  const demoCanManage = (a, t) => {
    if (!a || a.status !== 'approved') return false;
    if (a.role === 'super_user') return true;
    if (a.role === 'clan_admin') return !['clan_admin', 'super_user'].includes(t.role);
    if (a.role === 'country_admin') return t.region_code === a.admin_region && RANK[t.role] < 3;
    if (a.role === 'house_rep') return t.child_house_id === a.child_house_id && t.role === 'member';
    return false;
  };
  // Mirrors supabase/rename.sql: name corrections carry through to the house, payers and linked member
  const reEsc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const wordRe = (w, flags) => new RegExp('(^|[^\\p{L}\\p{N}])' + reEsc(w) + '(?=$|[^\\p{L}\\p{N}])', flags);
  const renameWord = (txt, o, n) => (!txt || !o || o === n) ? txt : txt.replace(wordRe(o, 'giu'), (m, pre) => pre + n);
  const demoRenamePayers = (hid, o, n) => { const ok = [o, o + ' family', o + ' house', 'the ' + o + ' family'].map(x => x.toLowerCase());
    db.contributions.filter(c => c.child_house_id === hid && ok.includes(String(c.payer_name || '').trim().toLowerCase()) && eventOf(c.event_id)?.status !== 'sealed').forEach(c => { c.payer_name = renameWord(c.payer_name, o, n); }); };
  function demoRenamePerson(p, before) {
    if (!before || before === p.full_name) return;
    if (p.is_house_founder) {
      const h = db.houses.find(x => x.id === p.child_house_id);
      if (h && wordRe(before, 'iu').test(h.name)) { const was = h.name; h.name = renameWord(h.name, before, p.full_name); audit('child_houses.update', 'child_houses', h.id, { name: { from: was, to: h.name } }); }
      demoRenamePayers(p.child_house_id, before, p.full_name);
    }
    db.profiles.filter(m => m.person_id === p.id && String(m.full_name).trim().toLowerCase() === before.trim().toLowerCase()).forEach(m => { m.full_name = p.full_name; });
  }
  function demoRenameHouse(hid, beforeName, afterName) {
    const o = beforeName.replace(/\s*House$/i, '').trim(), n = afterName.replace(/\s*House$/i, '').trim(); if (o === n) return;
    db.people.filter(x => x.child_house_id === hid && x.is_house_founder && x.full_name.trim().toLowerCase() === o.toLowerCase()).forEach(x => { x.full_name = n; });
    demoRenamePayers(hid, o, n);
  }
  const api = {
    mode: 'demo',
    async init() { load(); if (!db) await seed(); window.addEventListener('storage', (e) => { if (e.key === KEY) { load(); listeners.forEach(cb => cb()); } }); },
    demoAccounts: () => db.profiles.filter(p => p.email.endsWith('.demo') || p.email === SUPER_USER_EMAIL).map(p => ({ email: p.email, name: p.full_name, role: p.role, status: p.status })),
    async resetDemo() { localStorage.removeItem(KEY); localStorage.removeItem(SESSION); await seed(); },
    subscribe(cb) { listeners.add(cb); return () => listeners.delete(cb); },

    async session() { return me()?.id || null; },
    async signIn(email, password) {
      const p = db.profiles.find(x => x.email.toLowerCase() === String(email).trim().toLowerCase());
      if (!p || (password !== PASS && password !== p._pw)) fail('Invalid e-mail or password. (Demo password: demo1234)');
      localStorage.setItem(SESSION, p.id);
    },
    async signUp(f) {
      if (db.profiles.some(x => x.email.toLowerCase() === f.email.toLowerCase())) fail('An account with this e-mail already exists.');
      if ((f.password || '').length < 8) fail('Password must be at least 8 characters.');
      const isSuper = f.email.toLowerCase() === db.settings.super_user_email.toLowerCase();
      const p = { id: uid(), email: f.email.trim(), _pw: f.password, full_name: f.full_name, phone: f.phone, region_code: f.region_code, country: f.country, city: f.city, child_house_id: f.child_house_id || null, relationship_note: f.relationship_note, role: isSuper ? 'super_user' : 'member', status: isSuper ? 'approved' : 'pending', created_at: now() };
      db.profiles.push(p);
      audit('profiles.insert', 'profiles', p.id, { new: { full_name: p.full_name, region_code: p.region_code, child_house_id: p.child_house_id } });
      localStorage.setItem(SESSION, p.id); save();
      return { needsConfirm: false };
    },
    async signOut() { localStorage.removeItem(SESSION); },
    async resetPassword() { return true; },
    async changePassword(pw) { const m = me(); if (!m) fail('Not signed in.'); if (pw.length < 8) fail('Password must be at least 8 characters.'); m._pw = pw; save(); },
    async myProfile() { return me(); },
    async changeEmail() { fail('Changing your e-mail only works on the live portal, not in Demo mode.'); },
    async signOutEverywhere() { localStorage.removeItem(SESSION); },
    async sessionInfo() { const m = me(); return m ? { email: m.email, new_email: null, last_sign_in_at: new Date().toISOString(), created_at: m.created_at } : null; },

    async loadAll() {
      const m = me();
      const appr = m && m.status === 'approved';
      return {
        settings: db.settings, regions: db.regions, grand: db.grand, houses: db.houses,
        people: appr ? db.people : [], events: appr ? db.events : [], exemptions: appr ? db.exemptions : [],
        contributions: appr ? db.contributions : [], announcements: appr ? db.announcements : [], tributes: appr ? (db.tributes || (db.tributes = [])) : [],
        messages: appr ? (db.messages || []).filter(x => x.sender_id === m.id || x.recipient_id === m.id) : [],
        posts: appr ? (db.posts || []) : [], comments: appr ? (db.comments || []) : [], reactions: appr ? (db.reactions || []) : [], commentReactions: appr ? (db.commentReactions || []) : [],
        stories: appr ? (db.stories || []).filter(x => x.kept || x.author_id === m.id || new Date(x.expires_at) > new Date()) : [],
        storyViews: appr ? (db.storyViews || []).filter(v => v.viewer_id === m.id || (db.stories || []).some(x => x.id === v.story_id && x.author_id === m.id)) : [],
        messageReactions: appr ? (db.messageReactions || []).filter(r => (db.messages || []).some(x => x.id === r.message_id && (x.sender_id === m.id || x.recipient_id === m.id))) : [],
        media: appr ? (db.media || []) : [], pphotos: appr ? (db.pphotos || []) : [],
        connections: appr ? demoConnections() : [],
        endorsements: appr ? (db.endorsements || []) : [], votes: appr ? (db.votes || []) : [], views: appr ? (db.views || []).filter(v => v.viewed_id === m.id || v.viewer_id === m.id) : [],
        stars: appr ? (db.stars || []) : [],
        payAccounts: appr ? (db.payAccounts || []).filter(x => x.active || hasRank('country_admin')) : [], achievements: appr ? (db.achievements || []) : [], scores: appr ? demoScores() : [],
        members: appr ? (hasRank('house_rep') ? db.profiles : db.profiles.map(({ email, phone, _pw, ...rest }) => rest)) : (m ? [m] : []),
        audit: hasRank('house_rep') ? db.audit.slice(0, 500) : appr ? db.audit.filter(a => /^event\.(un)?sealed$/.test(a.action)) : []
      };
    },

    async updateMyProfile(patch) {
      const m = me(); if (!m) fail('Not signed in.');
      ['role', 'status', 'admin_region', 'email', 'approved_by', 'approved_at'].forEach(k => { if (k in patch && patch[k] !== m[k]) fail('Role, status and approval can only be changed by an administrator.'); });
      if (m.status === 'approved' && 'child_house_id' in patch && patch.child_house_id !== m.child_house_id) fail('Ask an administrator to move you to a different Children House.');
      if (patch.avatar_url && patch.avatar_url !== m.avatar_url) { db.pphotos = (db.pphotos || []).filter(x => !(x.member_id === m.id && x.ref === patch.avatar_url)); db.pphotos.unshift({ id: uid(), member_id: m.id, ref: patch.avatar_url, created_at: now() }); }
      if (patch.bio && patch.bio.length > 800) fail('Keep the "about me" under 800 characters.');
      if (patch.skills && patch.skills.length > 12) fail('Add at most 12 skills.');
      Object.assign(m, patch, { updated_at: now() });
      audit('profiles.update', 'profiles', m.id, patch); save(); return m;
    },

    async adminUpdateMember(id, o) {
      const a = approved(); if (!a) fail('Not authorised.');
      const t = db.profiles.find(p => p.id === id); if (!t) fail('Member not found.');
      if (a.role === 'clan_admin' && ['clan_admin', 'super_user'].includes(t.role) && t.id !== a.id) fail('Only the Super User can manage administrators at this level.');
      if (a.role === 'country_admin') { if (t.region_code !== a.admin_region) fail('You can only manage members in your own country.'); if (RANK[t.role] >= 3) fail('You cannot manage another administrator.'); }
      if (a.role === 'house_rep') { if (t.child_house_id !== a.child_house_id) fail('You can only manage members of your own house.'); if (t.role !== 'member') fail('You cannot manage another representative.'); }
      if (a.role === 'member') fail('Not authorised.');
      if (o.role && o.role !== t.role) {
        if (t.id === a.id) fail('You cannot change your own role.');
        if (['clan_admin', 'super_user'].includes(o.role) && a.role !== 'super_user') fail('Only the Super User can appoint this role.');
        if (o.role === 'country_admin' && RANK[a.role] < 4) fail('Only the Clan Administrator can appoint country administrators.');
        if (o.role === 'house_rep' && RANK[a.role] < 3) fail('Only administrators can appoint house representatives.');
      }
      if (o.child_house_id && o.child_house_id !== t.child_house_id && RANK[a.role] < 3) fail('Only administrators can move members between houses.');
      if (o.status && t.id === a.id && o.status !== t.status) fail('You cannot change your own status.');
      const before = { role: t.role, status: t.status, admin_region: t.admin_region, child_house_id: t.child_house_id };
      if (o.status === 'approved' && t.status !== 'approved') { t.approved_by = a.id; t.approved_at = now(); setTimeout(() => { demoActivity(t.id, `👋🏾 ${t.full_name} joined the family portal${t.child_house_id ? ' from ' + (db.houses.find(h => h.id === t.child_house_id)?.name || '') : ''}. Say hello and welcome them!`, 'joined:' + t.id); save(); }, 0); }
      if (o.status) t.status = o.status;
      if (o.role) t.role = o.role;
      t.admin_region = t.role === 'country_admin' ? (o.admin_region || t.admin_region || t.region_code) : null;
      if (o.child_house_id) t.child_house_id = o.child_house_id;
      if (o.note) t.status_note = o.note;
      audit('profiles.update', 'profiles', t.id, { from: before, to: { role: t.role, status: t.status, admin_region: t.admin_region, child_house_id: t.child_house_id } });
      save(); return t;
    },

    // Demo: pending registrations start with an unconfirmed e-mail so the flow can be tried
    async memberAuthInfo(id) {
      const a = me(), t = db.profiles.find(x => x.id === id); if (!t) fail('Member not found.');
      if (a.id !== id && !demoCanManage(a, t)) fail('Not authorised.');
      const conf = 'email_confirmed_at' in t ? t.email_confirmed_at : (t.status === 'pending' ? null : t.created_at);
      return { email: t.email, email_confirmed_at: conf, last_sign_in_at: t.last_sign_in_at || (t.status === 'approved' ? t.approved_at || t.created_at : null), pending_email: t.pending_email || null, created_at: t.created_at };
    },
    async adminConfirmEmail(id) {
      const a = me(), t = db.profiles.find(x => x.id === id); if (!t) fail('Member not found.');
      if (a.id === id) fail('Ask another administrator to confirm your own e-mail.');
      if (!demoCanManage(a, t)) fail('You cannot manage this member.');
      const info = await this.memberAuthInfo(id); let did = 'none';
      if (info.pending_email) { t.email = info.pending_email; t.pending_email = null; t.email_confirmed_at = t.email_confirmed_at || now(); did = 'email_change'; }
      else if (!info.email_confirmed_at) { t.email_confirmed_at = now(); did = 'confirmed'; }
      if (did !== 'none') { audit('profiles.email_confirmed', 'profiles', id, { member: t.full_name, email: t.email, what: did }); save(); }
      return { ...(await this.memberAuthInfo(id)), did };
    },
    async authFlags() {
      const a = me(); const out = [];
      for (const t of db.profiles) if (demoCanManage(a, t)) { const i = await this.memberAuthInfo(t.id); out.push({ id: t.id, email_confirmed: !!i.email_confirmed_at, pending_email: i.pending_email, last_sign_in_at: i.last_sign_in_at }); }
      return out;
    },
    async adminEditMember(id, p) {
      const a = me(); if (!a) fail('Not signed in.');
      const t = db.profiles.find(x => x.id === id); if (!t) fail('Member not found.');
      const self = t.id === a.id;
      if (!self) {
        if (a.status !== 'approved') fail('Not authorised.');
        if (a.role === 'clan_admin' && ['clan_admin', 'super_user'].includes(t.role)) fail('Only the Super User can manage administrators at this level.');
        if (a.role === 'country_admin') { if (t.region_code !== a.admin_region) fail('You can only manage members in your own country.'); if (RANK[t.role] >= 3) fail('You cannot manage another administrator.'); }
        if (a.role === 'house_rep') { if (t.child_house_id !== a.child_house_id) fail('You can only manage members of your own house.'); if (t.role !== 'member') fail('You cannot manage another representative.'); }
        if (a.role === 'member') fail('Not authorised.');
      }
      if ('full_name' in p && !String(p.full_name || '').trim()) fail('A name is required.');
      if ('region_code' in p && p.region_code !== t.region_code && !self && ['country_admin', 'house_rep'].includes(a.role)) fail('Ask a Clan Administrator to move a member to another country.');
      let house = t.child_house_id, pid = t.person_id;
      if (p.create_person) {
        if (!house) fail('Place the member in a Children House first.');
        const cp = p.create_person;
        if (cp.parent_id && db.people.find(x => x.id === cp.parent_id)?.child_house_id !== house) fail('A parent must belong to the same Children House.');
        const row = { id: uid(), child_house_id: house, parent_id: cp.parent_id || null, full_name: (p.full_name || t.full_name).trim(), gender: cp.gender || null, birth_date: cp.birth_date || null, is_deceased: false, created_at: now(), created_by: a.id, updated_at: now() };
        db.people.push(row); audit('people.insert', 'people', row.id, { name: row.full_name, house }); pid = row.id;
      } else if ('person_id' in p) {
        if (!p.person_id) pid = null;
        else {
          const per = db.people.find(x => x.id === p.person_id); if (!per) fail('That person is not in the family tree.');
          if (db.profiles.some(x => x.person_id === per.id && x.id !== t.id)) fail(`${per.full_name} is already linked to another registered member.`);
          if (per.child_house_id !== house) { if (!house || (!self && RANK[a.role] >= 3)) house = per.child_house_id; else fail('That person belongs to another Children House. An administrator can move the member first.'); }
          pid = per.id;
        }
      }
      if (p.life) {
        if (!pid) fail('Link the member to a tree card first.');
        const L = p.life, per = db.people.find(x => x.id === pid);
        if (L.death_date && L.birth_date && L.death_date < L.birth_date) fail('Date of death cannot be before date of birth.');
        const dead = !!L.is_deceased || !!L.death_date;
        Object.assign(per, { is_deceased: dead, death_date: dead ? L.death_date || null : null, resting_place: dead ? (L.resting_place || '').trim() || null : null, life_confirmed: !dead && !!per.life_confirmed, updated_at: now(), updated_by: a.id });
        if ('birth_date' in L) per.birth_date = L.birth_date || null;
        if ('gender' in L) per.gender = L.gender || null;
        audit('people.update', 'people', per.id, { name: per.full_name, life: dead ? 'deceased' : 'alive' });
      }
      const before = { ...t };
      ['full_name', 'phone', 'city', 'country', 'relationship_note'].forEach(k => { if (k in p) t[k] = String(p[k] || '').trim() || (k === 'full_name' ? t[k] : null); });
      if ('region_code' in p) t.region_code = p.region_code;
      if (p.clear_avatar) t.avatar_url = null;
      t.child_house_id = house; t.person_id = pid; t.updated_at = now();
      audit('profiles.update', 'profiles', t.id, { edited: Object.keys(p), by: a.full_name, from: { person_id: before.person_id, child_house_id: before.child_house_id } });
      save(); return t;
    },

    async savePerson(p) {
      const a = approved(); if (!a) fail('Not authorised.');
      const house = p.child_house_id;
      if (!(hasRank('country_admin') || house === a.child_house_id)) fail('You can only edit the family tree of your own house.');
      if (p.parent_id) { const par = db.people.find(x => x.id === p.parent_id); if (!par || par.child_house_id !== house) fail('A parent must belong to the same Children House.'); if (par.id === p.id) fail('A person cannot be their own parent.'); }
      if (p.death_date && p.birth_date && p.death_date < p.birth_date) fail('Date of death cannot be before date of birth.');
      if (p.burial_date && ((p.death_date && p.burial_date < p.death_date) || (p.birth_date && p.burial_date < p.birth_date))) fail('The burial date cannot be before the date of passing.');
      const row = { ...p, is_deceased: !!(p.is_deceased || p.death_date), updated_at: now(), updated_by: a.id };
      if (row.is_deceased) row.life_confirmed = false;
      if (p.id) { const i = db.people.findIndex(x => x.id === p.id); if (i < 0) fail('Person not found.'); const before = db.people[i].full_name; db.people[i] = { ...db.people[i], ...row }; demoRenamePerson(db.people[i], before); audit('people.update', 'people', p.id, { name: row.full_name }); save(); return db.people[i]; }
      row.id = uid(); row.created_at = now(); row.created_by = a.id; db.people.push(row);
      demoActivity(a.id, `🌳 added ${row.full_name} to the ${db.houses.find(h => h.id === house)?.name || 'family'} family tree${row.is_deceased ? ' (in loving memory 🕯️)' : ''}.`, 'person:' + row.id);
      audit('people.insert', 'people', row.id, { name: row.full_name, house }); save(); return row;
    },
    async savePayAccount(x) {
      const a = approved(); if (!a) fail('Not authorised.');
      const ok = hasRank('clan_admin') || (a.role === 'country_admin' && x.region_code === a.admin_region);
      if (!ok) fail(a.role === 'country_admin' ? 'You can only publish payment details for your own country.' : 'Only administrators can publish payment details.');
      if (!String(x.label || '').trim()) fail('Give the account a name.');
      db.payAccounts = db.payAccounts || [];
      if (x.id) { const r = db.payAccounts.find(p => p.id === x.id); Object.assign(r, x, { updated_at: now() }); audit('payment_accounts.update', 'payment_accounts', x.id, { label: x.label }); save(); return r; }
      const row = { active: true, sort: 0, ...x, id: uid(), created_by: a.id, created_at: now(), updated_at: now() }; db.payAccounts.push(row);
      audit('payment_accounts.insert', 'payment_accounts', row.id, { label: row.label }); save(); return row;
    },
    async deletePayAccount(id) {
      const a = approved(); const r = (db.payAccounts || []).find(p => p.id === id); if (!r) return;
      if (!(hasRank('clan_admin') || (a?.role === 'country_admin' && r.region_code === a.admin_region))) fail('Only administrators can remove payment details.');
      db.payAccounts = db.payAccounts.filter(p => p.id !== id); audit('payment_accounts.delete', 'payment_accounts', id, { label: r.label }); save();
    },
    async giveStars(o) {
      const a = approved(); if (!a) fail('Not authorised.');
      if (o.to === a.id) fail('You cannot give yourself stars.');
      if (!(o.stars >= 1 && o.stars <= 5)) fail('Choose 1 to 5 stars.');
      if (!db.profiles.some(p => p.id === o.to && p.status === 'approved')) fail('That person is not an approved member.');
      db.stars = db.stars || []; const today = new Date().toISOString().slice(0, 10);
      if (db.stars.some(x => x.giver_id === a.id && x.receiver_id === o.to && x.given_on === today)) fail('You have already appreciated this person today. Try again tomorrow.');
      if (db.stars.filter(x => x.giver_id === a.id && x.given_on === today).length >= 20) fail('You have sent 20 appreciations today. Thank you for your generosity; try again tomorrow.');
      const about = demoStarAbout(o.context, o.to), note = (o.note || '').trim() || null;
      if (!about && (note || '').length < 3) fail('Please say in a few words what you are thanking them for.');
      const row = { id: uid(), giver_id: a.id, receiver_id: o.to, stars: o.stars, reason: about ? 'moment' : 'words', note, context: about ? o.context : null, about, created_at: now(), given_on: today };
      db.stars.unshift(row);
      demoActivity(a.id, `${'⭐'.repeat(o.stars)} appreciated ${db.profiles.find(p => p.id === o.to)?.full_name}${about ? ' for ' + about : ''}${note ? '\n“' + note + '”' : ''}`, 'star:' + row.id);
      demoCheck(o.to); demoCheck(a.id); save(); return row;
    },
    async deleteStar(id) { const a = approved(); const x = (db.stars || []).find(s => s.id === id); if (!x) return; if (x.giver_id !== a?.id && !hasRank('clan_admin')) fail('Not authorised.'); db.stars = db.stars.filter(s => s.id !== id); save(); },
    async deleteProfilePhoto(id) { const a = approved(); const x = (db.pphotos || []).find(p => p.id === id); if (!x) return; if (x.member_id !== a?.id && !hasRank('clan_admin')) fail('Not authorised.'); db.pphotos = db.pphotos.filter(p => p.id !== id); save(); },
    async addMedia(x) { const a = approved(); if (!a) fail('Not authorised.'); db.media = db.media || []; const row = { id: uid(), owner_id: a.id, ref: x.ref, kind: x.kind, caption: x.caption || null, person_id: x.person_id || null, people_in: x.people_in || null, taken_on: x.taken_on || null, created_at: now() }; db.media.unshift(row);
      if (row.person_id) { const pp = db.people.find(q => q.id === row.person_id); setTimeout(() => { if (!(db.posts || []).some(q => q.media_ref === row.ref)) { demoActivity(a.id, `📸 shared a memory of ${pp?.full_name || 'a loved one'}${row.caption ? ': ' + row.caption : ''}${row.people_in ? '\nWith: ' + row.people_in : ''}`, 'media:' + row.id, row.ref); save(); } }, 50); }
      else demoActivity(a.id, `${row.kind === 'video' ? '🎬 added a video to their gallery' : row.kind === 'audio' ? '🎙️ added a recording to their gallery' : '📷 added photos to their gallery'}${row.caption ? ': ' + row.caption : ''}.`, 'gallery:' + a.id + ':' + now().slice(0, 13), row.ref); demoCheck(a.id); save(); return row; },
    async updateMedia(id, caption) { const a = approved(); const x = (db.media || []).find(p => p.id === id); if (!x || x.owner_id !== a?.id) fail('Not authorised.'); x.caption = caption || null; save(); },
    async deleteMedia(id) { const a = approved(); const x = (db.media || []).find(p => p.id === id); if (!x) return; if (x.owner_id !== a?.id && !hasRank('clan_admin')) fail('Not authorised.'); db.media = db.media.filter(p => p.id !== id); save(); },
    async touchPresence() { const m = me(); if (m) { m.last_seen = now(); save(); } },
    async viewProfile(id) { const a = approved(); if (!a || id === a.id) return; db.views = db.views || []; const day = now().slice(0, 10); if (!db.views.some(v => v.viewer_id === a.id && v.viewed_id === id && v.day === day)) { db.views.unshift({ viewer_id: a.id, viewed_id: id, day, at: now() }); save(); } },
    async endorse(member, skill, on) {
      const a = approved(); if (!a) fail('Not authorised.'); if (member === a.id) fail('You cannot endorse yourself.');
      const t = db.profiles.find(p => p.id === member); if (!t || !(t.skills || []).includes(skill)) fail('That skill is not on their profile.');
      db.endorsements = (db.endorsements || []).filter(e => !(e.endorser_id === a.id && e.member_id === member && e.skill === skill));
      if (on) db.endorsements.push({ endorser_id: a.id, member_id: member, skill, created_at: now() }); save();
    },
    async vote(post_id, option) { const a = approved(); if (!a) fail('Not authorised.'); db.votes = (db.votes || []).filter(v => !(v.post_id === post_id && v.member_id === a.id)); db.votes.push({ post_id, member_id: a.id, option, created_at: now() }); save(); },
    async sendMessage(to, body, attachment_ref, x = {}) {
      const a = approved(); if (!a) fail('Not authorised.');
      if (!String(body || '').trim() && !attachment_ref) fail('Write a message first.');
      if (to === a.id) fail('You cannot message yourself.');
      if (!db.profiles.some(p => p.id === to && p.status === 'approved')) fail('That person is not an approved member.');
      db.messages = db.messages || []; const row = { id: uid(), sender_id: a.id, recipient_id: to, body: body || '', attachment_ref: attachment_ref || null, reply_to: x.reply_to || null, sticker: x.sticker || null, created_at: now(), read_at: null }; db.messages.unshift(row); demoCheck(a.id); demoCheck(to); save(); return row;
    },
    async reactMessage(message_id, emoji) {
      const a = approved(); const x = (db.messages || []).find(m => m.id === message_id); if (!a || !x || ![x.sender_id, x.recipient_id].includes(a.id)) fail('Not authorised.');
      db.messageReactions = (db.messageReactions || []).filter(r => !(r.message_id === message_id && r.member_id === a.id));
      if (emoji) db.messageReactions.push({ message_id, member_id: a.id, emoji, created_at: now() }); save();
    },
    async markRead(from) { const a = approved(); let n = 0; (db.messages || []).forEach(x => { if (x.recipient_id === a?.id && x.sender_id === from && !x.read_at) { x.read_at = now(); n++; } }); save(); return n; },
    async addPost(p) {
      const a = approved(); if (!a) fail('Not authorised.');
      if (!String(p.body || '').trim()) fail('Write something first.');
      if ((p.kind === 'notice' || p.pinned || p.send_email) && !hasRank('country_admin')) fail('Only administrators can post notices.');
      db.posts = db.posts || []; if (p.poll && !(p.poll.options?.length >= 2 && p.poll.options.length <= 6)) fail('A poll needs 2 to 6 options.');
      const row = { id: uid(), author_id: a.id, kind: p.kind || 'post', audience: p.audience || 'ALL', body: p.body, poll: p.poll || null, media_ref: p.media_ref || null, poster_ref: p.poster_ref || null, pinned: !!p.pinned, send_email: !!p.send_email, created_at: now(), edited_at: null };
      db.posts.unshift(row); if (row.kind === 'post') demoCheck(a.id); save(); return row;
    },
    async updatePost(id, patch) {
      const a = approved(); const x = (db.posts || []).find(p => p.id === id); if (!x) fail('Post not found.');
      if (x.author_id !== a?.id && !hasRank('country_admin')) fail('Not authorised.');
      if (!hasRank('country_admin')) { delete patch.pinned; delete patch.kind; }
      if ('body' in patch && patch.body !== x.body) patch.edited_at = now();
      Object.assign(x, patch); save();
    },
    async deletePost(id) { const a = approved(); const x = (db.posts || []).find(p => p.id === id); if (!x) return; if (x.author_id !== a?.id && !hasRank('clan_admin')) fail('Not authorised.'); db.posts = db.posts.filter(p => p.id !== id); db.comments = (db.comments || []).filter(c => c.post_id !== id); db.reactions = (db.reactions || []).filter(r => r.post_id !== id); save(); },
    async addStory(s) {
      const a = approved(); if (!a) fail('Not authorised.'); if (s.kind === 'text' ? !String(s.body || '').trim() : !s.ref) fail('Add something to your story first.');
      const row = { id: uid(), author_id: a.id, kind: s.kind, ref: s.ref || null, poster_ref: s.poster_ref || null, body: s.body || null, bg: s.bg || null, kept: false, created_at: now(), expires_at: new Date(Date.now() + 864e5).toISOString() };
      db.stories = [row, ...(db.stories || [])]; save(); return row;
    },
    async keepStory(id, kept) { const a = approved(); const x = (db.stories || []).find(s => s.id === id); if (!x || x.author_id !== a?.id) fail('Not authorised.'); x.kept = kept; save(); },
    async deleteStory(id) { const a = approved(); const x = (db.stories || []).find(s => s.id === id); if (!x) return; if (x.author_id !== a?.id && !hasRank('clan_admin')) fail('Not authorised.'); db.stories = db.stories.filter(s => s.id !== id); db.storyViews = (db.storyViews || []).filter(v => v.story_id !== id); save(); },
    async viewStory(id) { const a = approved(); if (!a) return; db.storyViews = db.storyViews || []; if (!db.storyViews.some(v => v.story_id === id && v.viewer_id === a.id)) { db.storyViews.push({ story_id: id, viewer_id: a.id, emoji: null, at: now() }); save(); } },
    async reactStory(id, emoji) { const a = approved(); const v = (db.storyViews || []).find(x => x.story_id === id && x.viewer_id === a?.id); if (v) { v.emoji = emoji; save(); } },
    async addComment(post_id, body, parent_id = null, x = {}) {
      const a = approved(); if (!a) fail('Not authorised.'); if (!String(body || '').trim()) fail('Write a comment first.');
      db.comments = db.comments || [];
      if (parent_id && !db.comments.some(c => c.id === parent_id && c.post_id === post_id)) fail('The comment you are replying to is no longer there.');
      const row = { id: uid(), post_id, parent_id, author_id: a.id, body, sticker: x.sticker || null, media_ref: x.media_ref || null, created_at: now(), edited_at: null }; db.comments.push(row); demoCheck(a.id); save(); return row;
    },
    async updateComment(id, body) {
      const a = approved(); const x = (db.comments || []).find(c => c.id === id); if (!x) fail('Comment not found.');
      if (x.author_id !== a?.id) fail('You can only edit your own comments.'); if (!String(body || '').trim()) fail('The comment cannot be empty.');
      if (x.body !== body) { x.body = body; x.edited_at = now(); save(); }
    },
    async deleteComment(id) {
      const a = approved(); const x = (db.comments || []).find(p => p.id === id); if (!x) return;
      if (x.author_id !== a?.id && !hasRank('clan_admin')) fail('Not authorised.');
      const gone = new Set([id]); let n; do { n = gone.size; db.comments.forEach(c => { if (gone.has(c.parent_id)) gone.add(c.id); }); } while (gone.size > n);
      db.comments = db.comments.filter(c => !gone.has(c.id)); db.commentReactions = (db.commentReactions || []).filter(r => !gone.has(r.comment_id)); save();
    },
    async reactComment(comment_id, emoji) {
      const a = approved(); if (!a) fail('Not authorised.');
      db.commentReactions = (db.commentReactions || []).filter(r => !(r.comment_id === comment_id && r.member_id === a.id));
      if (emoji) db.commentReactions.push({ comment_id, member_id: a.id, emoji, created_at: now() }); save();
    },
    async react(post_id, emoji, on) { const a = approved(); if (!a) fail('Not authorised.'); db.reactions = (db.reactions || []).filter(r => !(r.post_id === post_id && r.member_id === a.id && r.emoji === emoji)); if (on) db.reactions.push({ post_id, member_id: a.id, emoji, created_at: now() }); save(); },
    async addTribute(t) {
      const a = approved(); if (!a) fail('Not authorised.');
      db.tributes = db.tributes || [];
      if (t.kind !== 'candle' && !String(t.message || '').trim()) fail('Write a few words first.');
      if (t.kind === 'candle' && db.tributes.some(x => x.kind === 'candle' && x.person_id === t.person_id && x.occasion === t.occasion && x.occ_year === t.occ_year && x.author_id === a.id)) fail('You have already lit a candle this year.');
      const row = { id: uid(), person_id: t.person_id, occasion: t.occasion, occ_year: t.occ_year, kind: t.kind, message: t.message || null, author_id: a.id, created_at: now() };
      db.tributes.unshift(row);
      { const who = db.people.find(q => q.id === t.person_id)?.full_name || 'a family member';
        demoActivity(a.id, t.kind === 'wish' ? `🎂 wished ${who} a happy birthday: “${String(t.message).slice(0, 200)}”` : t.kind === 'candle' ? `🕯️ lit a candle in memory of ${who}.` : `🤍 shared a memory of ${who}: “${String(t.message).slice(0, 200)}”`, 'tribute:' + row.id); }
      demoCheck(a.id); save(); return row;
    },
    async deleteTribute(id) {
      const a = approved(); const t = (db.tributes || []).find(x => x.id === id); if (!t) return;
      if (t.author_id !== a?.id && !hasRank('clan_admin')) fail('Not authorised.');
      db.tributes = db.tributes.filter(x => x.id !== id); save();
    },
    async deletePerson(id) {
      const a = approved(); const p = db.people.find(x => x.id === id); if (!a || !p) fail('Not authorised.');
      if (!(hasRank('clan_admin') || (hasRank('house_rep') && p.child_house_id === a.child_house_id && !p.is_house_founder))) fail('Only the house representative or Clan Administrator can remove people.');
      db.people.forEach(x => { if (x.parent_id === id) x.parent_id = null; });
      db.people = db.people.filter(x => x.id !== id);
      audit('people.delete', 'people', id, { name: p.full_name }); save();
    },

    async saveEvent(e) {
      if (!hasRank('clan_admin')) fail('Only the Clan Administrator or Super User can manage events.');
      if (e.id) {
        const ev = eventOf(e.id); if (!ev) fail('Event not found.');
        if (ev.status === 'sealed') fail('This event is sealed and cannot be altered.');
        const { status, seal_hash, snapshot, sealed_at, sealed_by, ...rest } = e;
        Object.assign(ev, rest, { updated_at: now() }); audit('events.update', 'events', ev.id, rest); save(); return ev;
      }
      const ev = { ...e, id: uid(), status: 'open', created_by: me().id, created_at: now(), updated_at: now() };
      db.events.push(ev); audit('events.insert', 'events', ev.id, { title: ev.title });
      demoActivity(ev.created_by, `📅 opened a new family event: ${ev.title}${ev.purpose ? '\n' + ev.purpose : ''}. Every contribution counts.`, 'event:' + ev.id);
      save(); return ev;
    },
    async deleteEvent(id) {
      if (!hasRank('super_user')) fail('Only the Super User can delete events.');
      const ev = eventOf(id); if (ev.status === 'sealed') fail('A sealed event can never be deleted.');
      if (db.contributions.some(c => c.event_id === id)) fail('This event has contributions; seal it instead of deleting it.');
      db.events = db.events.filter(x => x.id !== id); db.exemptions = db.exemptions.filter(x => x.event_id !== id);
      audit('events.delete', 'events', id, { title: ev.title }); save();
    },
    async setExemption(eventId, houseId, reason) {
      if (!hasRank('clan_admin')) fail('Only the Clan Administrator can set exemptions.');
      assertOpen(eventId);
      db.exemptions = db.exemptions.filter(x => !(x.event_id === eventId && x.child_house_id === houseId));
      if (reason !== null && reason !== undefined) db.exemptions.push({ event_id: eventId, child_house_id: houseId, reason });
      audit('event_exemptions.' + (reason == null ? 'delete' : 'insert'), 'event_exemptions', eventId, { house: houseId, reason }); save();
    },

    async sealEvent(id, note) {
      if (!hasRank('clan_admin')) fail('Only the Clan Administrator or Super User can seal an event.');
      const ev = eventOf(id); if (!ev) fail('Event not found.'); if (ev.status === 'sealed') fail('This event is already sealed.');
      const pending = db.contributions.filter(c => c.event_id === id && c.status === 'submitted').length;
      if (pending) fail(`${pending} payment(s) still await confirmation. Confirm or reject them before sealing.`);
      const conf = db.contributions.filter(c => c.event_id === id && c.status === 'confirmed');
      const sum = (arr) => Math.round(arr.reduce((a, c) => a + Number(c.amount_zar), 0) * 100) / 100;
      const group = (k) => conf.reduce((o, c) => { o[c[k]] = Math.round(((o[c[k]] || 0) + Number(c.amount_zar)) * 100) / 100; return o; }, {});
      const snap = { event: { id: ev.id, title: ev.title, purpose: ev.purpose, kind: ev.kind, pledge_per_house: ev.pledge_per_house, start_date: ev.start_date, due_date: ev.due_date },
        sealed_at: now(), sealed_by: me().full_name, total_zar: sum(conf), by_region: group('region_code'), by_house: group('child_house_id'),
        houses: db.houses.filter(h => !h.archived).map(h => ({ id: h.id, name: h.name, grand: db.grand.find(g => g.id === h.grand_house_id)?.name })),
        exemptions: db.exemptions.filter(x => x.event_id === id).map(x => ({ house: x.child_house_id, reason: x.reason })),
        contributions: conf.map(c => ({ id: c.id, house: c.child_house_id, payer: c.payer_name, region: c.region_code, amount: c.amount, currency: c.currency, fx: c.fx_to_zar, amount_zar: c.amount_zar, method: c.method, reference: c.reference, paid_on: c.paid_on, confirmed_by: db.profiles.find(p => p.id === c.reviewed_by)?.full_name })) };
      Object.assign(ev, { status: 'sealed', sealed_at: now(), sealed_by: me().id, seal_note: note || null, snapshot: snap, seal_hash: await sha256(JSON.stringify(snap)) });
      audit('event.sealed', 'events', id, { title: ev.title, seal_hash: ev.seal_hash, total_zar: snap.total_zar, note });
      save(); return ev;
    },
    async unsealEvent(id, reason) {
      if (!hasRank('super_user')) fail('Only the Super User can unseal an event.');
      if (!reason || reason.trim().length < 10) fail('Give a clear reason (at least 10 characters) for unsealing.');
      const ev = eventOf(id); if (ev.status !== 'sealed') fail('This event is not sealed.');
      audit('event.unsealed', 'events', id, { title: ev.title, reason, previous_seal_hash: ev.seal_hash, previous_sealed_at: ev.sealed_at });
      Object.assign(ev, { status: 'open', sealed_at: null, sealed_by: null, seal_hash: null, snapshot: null, seal_note: 'Unsealed: ' + reason });
      save(); return ev;
    },
    async verifySeal(id) { const ev = eventOf(id); return !!ev?.snapshot && (await sha256(JSON.stringify(ev.snapshot))) === ev.seal_hash; },

    async submitContribution(c) {
      const a = approved(); if (!a) fail('Your account must be approved first.');
      assertOpen(c.event_id);
      if (!(Number(c.amount) > 0)) fail('Enter an amount greater than zero.');
      const row = { ...c, id: uid(), amount: Number(c.amount), fx_to_zar: Number(c.fx_to_zar) || 1, status: 'submitted', submitted_by: a.id, reviewed_by: null, reviewed_at: null, review_note: null, created_at: now(), updated_at: now() };
      row.amount_zar = Math.round(row.amount * row.fx_to_zar * 100) / 100;
      db.contributions.push(row); audit('contributions.insert', 'contributions', row.id, { payer: row.payer_name, amount: row.amount, currency: row.currency, region: row.region_code }); save(); return row;
    },
    async updateContribution(id, patch) {
      const a = approved(); const c = db.contributions.find(x => x.id === id); if (!a || !c) fail('Not authorised.');
      assertOpen(c.event_id);
      if (c.submitted_by !== a.id && !hasRank('clan_admin')) fail('You can only edit your own submissions.');
      if (c.status !== 'submitted') fail('This contribution has been reviewed. An administrator must reopen it before it can be edited.');
      const { status, reviewed_by, reviewed_at, review_note, submitted_by, event_id, ...rest } = patch;
      Object.assign(c, rest, { updated_at: now() }); c.amount_zar = Math.round(Number(c.amount) * Number(c.fx_to_zar) * 100) / 100;
      audit('contributions.update', 'contributions', id, rest); save(); return c;
    },
    async deleteContribution(id) {
      const a = approved(); const c = db.contributions.find(x => x.id === id); if (!a || !c) fail('Not authorised.');
      assertOpen(c.event_id);
      if (!((c.submitted_by === a.id && c.status === 'submitted') || hasRank('clan_admin'))) fail('You can only withdraw your own unconfirmed submissions.');
      db.contributions = db.contributions.filter(x => x.id !== id); audit('contributions.delete', 'contributions', id, { payer: c.payer_name, amount: c.amount }); save();
    },
    async reviewContribution(id, decision, note, fx) {
      const a = approved(); const c = db.contributions.find(x => x.id === id); if (!a) fail('Not authorised.'); if (!c) fail('Contribution not found.');
      assertOpen(c.event_id);
      if (!(['super_user', 'clan_admin'].includes(a.role) || (a.role === 'country_admin' && a.admin_region === c.region_code))) fail(`Only the administrator for ${c.region_code} can review this payment.`);
      if (c.submitted_by === a.id && a.role !== 'super_user') fail('Four-eyes rule: another administrator must confirm a payment you submitted.');
      if (decision === 'submitted' && RANK[a.role] < 4) fail('Only the Clan Administrator can reopen a reviewed payment.');
      if (decision === 'rejected' && !(note || '').trim()) fail('Please give a reason when rejecting a payment.');
      const from = c.status;
      c.status = decision; if (fx) c.fx_to_zar = Number(fx); c.amount_zar = Math.round(c.amount * c.fx_to_zar * 100) / 100;
      c.reviewed_by = decision === 'submitted' ? null : a.id; c.reviewed_at = decision === 'submitted' ? null : now(); c.review_note = note || null;
      audit('contributions.update', 'contributions', id, { status: { from, to: decision }, note });
      if (decision === 'confirmed' && from !== 'confirmed') demoActivity(c.submitted_by, `🎁 ${db.houses.find(h => h.id === c.child_house_id)?.name || 'A house'} contributed to ${eventOf(c.event_id)?.title || 'the family event'}. Thank you!`, 'paid:' + c.child_house_id + ':' + c.event_id);
      save(); return c;
    },

    async saveGrandHouse(g) {
      if (!hasRank('clan_admin')) fail('Not authorised.');
      const i = db.grand.findIndex(x => x.id === g.id);
      if (i >= 0) db.grand[i] = { ...db.grand[i], ...g }; else db.grand.push({ sort: db.grand.length + 1, ...g });
      audit('grand_houses.' + (i >= 0 ? 'update' : 'insert'), 'grand_houses', g.id, g); save();
    },
    async saveChildHouse(h, life = {}) {
      if (!hasRank('country_admin')) fail('Not authorised.');
      const i = db.houses.findIndex(x => x.id === h.id);
      if (i >= 0 && !hasRank('clan_admin') && (h.grand_house_id !== db.houses[i].grand_house_id || !!h.archived !== !!db.houses[i].archived)) fail('Only a Clan Administrator can move or archive a house.');
      const beforeName = i >= 0 ? db.houses[i].name : null;
      if (i >= 0) db.houses[i] = { ...db.houses[i], ...h };
      else {
        db.houses.push({ archived: false, sort: db.houses.filter(x => x.grand_house_id === h.grand_house_id).length + 1, ...h });
        db.people.push({ id: uid(), child_house_id: h.id, parent_id: null, full_name: h.name.replace(/\s*House$/i, ''), is_house_founder: true, is_deceased: false, ...life, created_at: now(), updated_at: now() });
      }
      if (beforeName && h.name && beforeName !== h.name) demoRenameHouse(h.id, beforeName, h.name);
      audit('child_houses.' + (i >= 0 ? 'update' : 'insert'), 'child_houses', h.id, h); save();
    },
    async saveAnnouncement(a) {
      if (!hasRank('country_admin')) fail('Not authorised.');
      if (a.id) { Object.assign(db.announcements.find(x => x.id === a.id), a); }
      else db.announcements.unshift({ ...a, id: uid(), created_by: me().id, created_at: now() });
      audit('announcements.insert', 'announcements', a.id || '', { title: a.title }); save();
    },
    async deleteAnnouncement(id) { if (!hasRank('country_admin')) fail('Not authorised.'); db.announcements = db.announcements.filter(x => x.id !== id); save(); },
    async updateSettings(patch) { if (!hasRank('super_user')) fail('Not authorised.'); Object.assign(db.settings, patch); audit('app_settings.update', 'app_settings', 1, patch); save(); },
    async noticeStatus() { if (!hasRank('clan_admin')) fail('Not authorised.'); return { demo: true, key_set: false, sent_24h: 0, recent: [] }; },
    async sendTestNotice() { fail('E-mail notices only run on the live portal, not in Demo mode.'); },

    async uploadFile(bucket, file) {
      if (file.size > 1.5 * 1024 * 1024) fail('In demo mode files must be under 1.5 MB.');
      return await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
    },
    async fileUrl(path) { return path; }
  };
  return api;
}
