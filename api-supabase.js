/* =====================================================================
   SUPABASE BACKEND, shared live database for all users worldwide.
   Every rule (roles, approvals, sealing, four-eyes) is enforced by the
   database itself (see supabase/schema.sql); this file only calls it.
   ===================================================================== */
'use strict';

function createSupabaseApi(url, key, siteUrl) {
  const sb = window.supabase.createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  const listeners = new Set();
  let channel = null;
  let notifyTimer = null;
  const notify = (payload) => {
    // "Online" heartbeats only change last_seen: patch that in place instead of reloading everything
    if (payload && payload.table === 'profiles' && payload.eventType === 'UPDATE' && payload.new && typeof presenceOnly === 'function' && presenceOnly(payload.new)) return;
    clearTimeout(notifyTimer); notifyTimer = setTimeout(() => listeners.forEach(cb => cb()), 350);
  };
  const unwrap = ({ data, error }) => { if (error) throw new Error(friendly(error)); return data; };
  function friendly(e) {
    const m = e.message || String(e);
    if (/row-level security/i.test(m)) return 'You do not have permission to do that.';
    if (/stars_once_a_day/i.test(m)) return 'You have already appreciated this person today. Try again tomorrow.';
    if (/Invalid login credentials/i.test(m)) return 'Invalid e-mail or password.';
    if (/Email not confirmed/i.test(m)) return 'Please confirm your e-mail address first (check your inbox).';
    return m.replace(/^.*?ERROR:\s*/, '');
  }
  // The signed-in user's id is read from the local session (no network trip); the database still checks every request.
  const uid = async () => (await sb.auth.getSession()).data.session?.user?.id || null;

  const api = {
    mode: 'supabase',
    client: sb,
    async init() {
      sb.auth.onAuthStateChange(() => notify());
    },
    subscribe(cb) {
      listeners.add(cb);
      if (!channel) {
        channel = sb.channel('thatha-live');
        ['regions', 'app_settings', 'contributions', 'events', 'event_exemptions', 'people', 'profiles', 'announcements', 'grand_houses', 'child_houses', 'tributes', 'messages', 'message_reactions', 'board_posts', 'board_comments', 'board_reactions', 'board_comment_reactions', 'stories', 'media', 'profile_photos', 'stars', 'achievements', 'endorsements', 'poll_votes', 'profile_views', 'payment_accounts']
          .forEach(t => channel.on('postgres_changes', { event: '*', schema: 'public', table: t }, notify));
        channel.subscribe((status) => { api.realtimeStatus = status; listeners.forEach(cb2 => cb2({ realtime: status })); });
      }
      return () => listeners.delete(cb);
    },

    async sessionUid() { return (await sb.auth.getSession()).data.session?.user?.id || null; },
    async session() { return (await sb.auth.getSession()).data.session?.user?.id || null; },
    async signIn(email, password) { unwrap(await sb.auth.signInWithPassword({ email: email.trim(), password })); },
    async signUp(f) {
      const data = unwrap(await sb.auth.signUp({
        email: f.email.trim(), password: f.password,
        options: { emailRedirectTo: siteUrl || undefined, data: { full_name: f.full_name, phone: f.phone, region_code: f.region_code, country: f.country, city: f.city, child_house_id: f.child_house_id, relationship_note: f.relationship_note } }
      }));
      return { needsConfirm: !data.session };
    },
    async signOut() { await sb.auth.signOut(); },
    async resetPassword(email) { unwrap(await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: siteUrl || undefined })); },
    async changePassword(pw) { unwrap(await sb.auth.updateUser({ password: pw })); },
    async changeEmail(email) { unwrap(await sb.auth.updateUser({ email }, { emailRedirectTo: siteUrl || location.origin + location.pathname })); },
    async signOutEverywhere() { await sb.auth.signOut({ scope: 'global' }); },
    async sessionInfo() { const { data } = await sb.auth.getUser(); const u = data?.user; return u ? { email: u.email, new_email: u.new_email || null, last_sign_in_at: u.last_sign_in_at, created_at: u.created_at } : null; },
    async myProfile() {
      const id = await uid(); if (!id) return null;
      return unwrap(await sb.from('profiles').select('*').eq('id', id).maybeSingle());
    },

    async loadAll(meIn) {
      // Everything is requested at once; only the member list depends on the role, so it waits for the profile alone.
      const q = (t, sel = '*', mod) => { let x = sb.from(t).select(sel); if (mod) x = mod(x); return x.then(unwrap); };
      const soft = p => p.catch(() => []);
      const meP = meIn !== undefined ? Promise.resolve(meIn) : api.myProfile();
      const base = Promise.all([
        q('regions', '*', x => x.order('sort')), q('grand_houses', '*', x => x.order('sort')), q('child_houses', '*', x => x.order('sort'))
      ]);
      const rest = Promise.all([
        q('app_settings', '*', x => x.maybeSingle()).catch(() => null),
        soft(q('people', '*', x => x.order('birth_date', { nullsFirst: true }))),
        soft(q('events', '*', x => x.order('start_date', { ascending: false }))),
        soft(q('event_exemptions')),
        soft(q('contributions', '*', x => x.order('created_at', { ascending: false }))),
        soft(q('announcements', '*', x => x.order('created_at', { ascending: false }).limit(50))),
        soft(q('audit_log', '*', x => x.order('at', { ascending: false }).limit(500))),
        soft(q('tributes', '*', x => x.order('created_at', { ascending: false }).limit(3000))),
        soft(q('messages', '*', x => x.order('created_at', { ascending: false }).limit(3000))),
        soft(q('board_posts', '*', x => x.order('created_at', { ascending: false }).limit(300))),
        soft(q('board_comments', '*', x => x.order('created_at', { ascending: false }).limit(4000)).then(r => r.reverse())),
        soft(q('board_reactions')),
        soft(q('media', '*', x => x.order('created_at', { ascending: false }).limit(1500))),
        soft(q('profile_photos', '*', x => x.order('created_at', { ascending: false }).limit(2000))),
        soft(sb.rpc('family_connections').then(unwrap)),
        soft(q('stars', '*', x => x.order('created_at', { ascending: false }).limit(5000))),
        soft(q('achievements', '*', x => x.order('achieved_at', { ascending: false }))),
        soft(sb.rpc('member_scores').then(unwrap)),
        soft(q('endorsements')),
        soft(q('poll_votes')),
        soft(q('profile_views', '*', x => x.order('at', { ascending: false }).limit(500))),
        soft(q('payment_accounts', '*', x => x.order('sort').order('created_at'))),
        soft(q('board_comment_reactions', '*', x => x.order('created_at', { ascending: false }))),
        soft(q('message_reactions', '*', x => x.order('created_at', { ascending: false }))),
        soft(q('stories', '*', x => x.order('created_at', { ascending: false }).limit(1000))),
        soft(q('story_views', '*', x => x.order('at', { ascending: false }).limit(5000)))
      ]);
      const members = meP.then(me => {
        if (me?.status !== 'approved') return me ? [me] : [];
        const rank = { member: 1, house_rep: 2, country_admin: 3, clan_admin: 4, super_user: 5 }[me?.role] || 0;
        return rank >= 2 ? q('profiles', '*', x => x.order('full_name')) : q('member_directory', '*', x => x.order('full_name'));
      });
      const [me, [regions, grand, houses]] = await Promise.all([meP, base]);
      if (me?.status !== 'approved') { rest.catch(() => {}); members.catch(() => {}); return { settings: null, regions, grand, houses, people: [], events: [], exemptions: [], contributions: [], announcements: [], members: me ? [me] : [], audit: [], tributes: [], messages: [], posts: [], comments: [], reactions: [], commentReactions: [], messageReactions: [], stories: [], storyViews: [], media: [], pphotos: [], connections: [], stars: [], achievements: [], scores: [], endorsements: [], votes: [], views: [], payAccounts: [] }; }
      const [[settings, people, events, exemptions, contributions, announcements, audit, tributes, messages, posts, comments, reactions, media, pphotos, connections, stars, achievements, scores, endorsements, votes, views, payAccounts, commentReactions, messageReactions, stories, storyViews], mem] = await Promise.all([rest, members]);
      return { settings, regions, grand, houses, people, events, exemptions, contributions, announcements, members: mem, audit, tributes, messages, posts, comments, reactions, commentReactions, messageReactions, stories, storyViews, media, pphotos, connections, stars, achievements, scores, endorsements, votes, views, payAccounts };
    },

    async updateMyProfile(patch) { const id = await uid(); return unwrap(await sb.from('profiles').update(patch).eq('id', id).select().single()); },
    async adminUpdateMember(id, o) {
      return unwrap(await sb.rpc('admin_update_member', { p_id: id, p_status: o.status || null, p_role: o.role || null, p_admin_region: o.admin_region || null, p_child_house_id: o.child_house_id || null, p_note: o.note || null }));
    },

    async memberAuthInfo(id) { return unwrap(await sb.rpc('member_auth_info', { p_id: id })); },
    async adminConfirmEmail(id) { return unwrap(await sb.rpc('admin_confirm_email', { p_id: id })); },
    async authFlags() { return unwrap(await sb.rpc('managed_auth_flags')) || []; },
    async adminEditMember(id, patch) { return unwrap(await sb.rpc('admin_edit_member', { p_id: id, p: patch })); },

    async savePerson(p) {
      const row = { ...p }; delete row.created_at; delete row.updated_at; delete row.created_by; delete row.updated_by;
      if (p.id) return unwrap(await sb.from('people').update(row).eq('id', p.id).select().single());
      delete row.id; return unwrap(await sb.from('people').insert(row).select().single());
    },
    async deletePerson(id) { unwrap(await sb.from('people').delete().eq('id', id)); },
    // Birthdays & remembrance: wishes, candles and memories
    async addTribute(t) { return unwrap(await sb.from('tributes').insert({ person_id: t.person_id, occasion: t.occasion, occ_year: t.occ_year, kind: t.kind, message: t.message || null }).select().single()); },
    async deleteTribute(id) { unwrap(await sb.from('tributes').delete().eq('id', id)); },
    // Profile picture history & gallery
    async deleteProfilePhoto(id) { unwrap(await sb.from('profile_photos').delete().eq('id', id)); },
    async addMedia(m) { return unwrap(await sb.from('media').insert({ ref: m.ref, kind: m.kind, caption: m.caption || null, person_id: m.person_id || null, people_in: m.people_in || null, taken_on: m.taken_on || null }).select().single()); },
    async updateMedia(id, caption) { unwrap(await sb.from('media').update({ caption: caption || null }).eq('id', id)); },
    async deleteMedia(id) {
      const row = unwrap(await sb.from('media').select('ref').eq('id', id).maybeSingle());
      unwrap(await sb.from('media').delete().eq('id', id));
      if (row?.ref) { const [b, ...r] = row.ref.split(':'); await sb.storage.from(b).remove([r.join(':')]).catch(() => {}); }
    },
    // Private messages
    async sendMessage(to, body, attachment_ref, x = {}) { return unwrap(await sb.from('messages').insert({ recipient_id: to, body: body || '', attachment_ref: attachment_ref || null, ...(x.reply_to ? { reply_to: x.reply_to } : {}), ...(x.sticker ? { sticker: x.sticker } : {}) }).select().single()); },
    async reactMessage(message_id, emoji) {
      const member_id = await uid();
      if (emoji) unwrap(await sb.from('message_reactions').upsert({ message_id, member_id, emoji }, { onConflict: 'message_id,member_id' }));
      else unwrap(await sb.from('message_reactions').delete().eq('message_id', message_id).eq('member_id', member_id));
    },
    async touchPresence() { await sb.rpc('touch_presence'); },
    async viewProfile(id) { await sb.from('profile_views').insert({ viewed_id: id }).then(() => {}, () => {}); },
    async endorse(member, skill, on) {
      if (on) unwrap(await sb.from('endorsements').insert({ member_id: member, skill }));
      else unwrap(await sb.from('endorsements').delete().eq('member_id', member).eq('skill', skill).eq('endorser_id', await uid()));
    },
    async vote(post_id, option) {
      const me = await uid();
      unwrap(await sb.from('poll_votes').upsert({ post_id, member_id: me, option }, { onConflict: 'post_id,member_id' }));
    },
    async markRead(from) { return unwrap(await sb.rpc('mark_messages_read', { p_from: from })); },
    // How to pay (administrators publish; everyone reads)
    async savePayAccount(x) {
      const row = { ...x }; delete row.created_at; delete row.updated_at; delete row.created_by;
      if (x.id) return unwrap(await sb.from('payment_accounts').update(row).eq('id', x.id).select().single());
      delete row.id; return unwrap(await sb.from('payment_accounts').insert(row).select().single());
    },
    async deletePayAccount(id) { unwrap(await sb.from('payment_accounts').delete().eq('id', id)); },
    // Stars of appreciation
    async giveStars(o) { return unwrap(await sb.from('stars').insert({ receiver_id: o.to, stars: o.stars, reason: o.reason, note: o.note || null, context: o.context || null }).select().single()); },
    async deleteStar(id) { unwrap(await sb.from('stars').delete().eq('id', id)); },
    // Family wall
    async addPost(p) { return unwrap(await sb.from('board_posts').insert({ body: p.body, media_ref: p.media_ref || null, ...(p.poster_ref ? { poster_ref: p.poster_ref } : {}), poll: p.poll || null, kind: p.kind || 'post', pinned: !!p.pinned, send_email: !!p.send_email, audience: p.audience || 'ALL' }).select().single()); },
    async updatePost(id, patch) { unwrap(await sb.from('board_posts').update(patch).eq('id', id)); },
    async deletePost(id) {
      const row = unwrap(await sb.from('board_posts').select('*').eq('id', id).maybeSingle());
      unwrap(await sb.from('board_posts').delete().eq('id', id));
      // Give back the file space, unless the picture or video is also in the member's gallery
      if (row && row.kind !== 'activity' && row.media_ref && !(unwrap(await sb.from('media').select('id').eq('ref', row.media_ref).limit(1)) || []).length) await api.removeFiles([row.media_ref, row.poster_ref]);
    },
    async removeFiles(refs) { const paths = refs.filter(r => /^media:/.test(r || '')).map(r => r.slice(6)); if (paths.length) await sb.storage.from('media').remove(paths).catch(() => {}); },
    // Stories: 24 hours, or kept on the profile
    async addStory(s) { return unwrap(await sb.from('stories').insert({ kind: s.kind, ref: s.ref || null, poster_ref: s.poster_ref || null, body: s.body || null, bg: s.bg || null }).select().single()); },
    async keepStory(id, kept) { unwrap(await sb.from('stories').update({ kept }).eq('id', id)); },
    async deleteStory(id) {
      const row = unwrap(await sb.from('stories').select('ref,poster_ref').eq('id', id).maybeSingle());
      unwrap(await sb.from('stories').delete().eq('id', id));
      if (row) await api.removeFiles([row.ref, row.poster_ref]);
    },
    async viewStory(story_id) { unwrap(await sb.from('story_views').upsert({ story_id }, { onConflict: 'story_id,viewer_id', ignoreDuplicates: true })); },
    async reactStory(story_id, emoji) { unwrap(await sb.from('story_views').update({ emoji }).eq('story_id', story_id).eq('viewer_id', await uid())); },
    async mediaSpace() { return unwrap(await sb.rpc('media_storage_bytes')); },
    async addComment(post_id, body, parent_id = null, x = {}) { return unwrap(await sb.from('board_comments').insert({ post_id, body, parent_id, ...x }).select().single()); },
    async updateComment(id, body) { if (!unwrap(await sb.from('board_comments').update({ body }).eq('id', id).select('id')).length) throw new Error('You can only edit your own comments.'); },
    async reactComment(comment_id, emoji) {
      const member_id = await uid();
      if (emoji) unwrap(await sb.from('board_comment_reactions').upsert({ comment_id, member_id, emoji }, { onConflict: 'comment_id,member_id' }));
      else unwrap(await sb.from('board_comment_reactions').delete().eq('comment_id', comment_id).eq('member_id', member_id));
    },
    async deleteComment(id) { unwrap(await sb.from('board_comments').delete().eq('id', id)); },
    async react(post_id, emoji, on) {
      if (on) unwrap(await sb.from('board_reactions').insert({ post_id, emoji }));
      else unwrap(await sb.from('board_reactions').delete().eq('post_id', post_id).eq('emoji', emoji).eq('member_id', await uid()));
    },

    async saveEvent(e) {
      const row = { title: e.title, purpose: e.purpose, kind: e.kind, pledge_per_house: e.pledge_per_house, start_date: e.start_date, due_date: e.due_date || null, in_memory_of: e.in_memory_of || null };
      if (e.id) return unwrap(await sb.from('events').update(row).eq('id', e.id).select().single());
      return unwrap(await sb.from('events').insert(row).select().single());
    },
    async deleteEvent(id) { unwrap(await sb.from('events').delete().eq('id', id)); },
    async setExemption(eventId, houseId, reason) {
      if (reason === null || reason === undefined) unwrap(await sb.from('event_exemptions').delete().eq('event_id', eventId).eq('child_house_id', houseId));
      else unwrap(await sb.from('event_exemptions').upsert({ event_id: eventId, child_house_id: houseId, reason }));
    },
    async sealEvent(id, note) { return unwrap(await sb.rpc('seal_event', { p_id: id, p_note: note || null })); },
    async unsealEvent(id, reason) { return unwrap(await sb.rpc('unseal_event', { p_id: id, p_reason: reason })); },
    async verifySeal(id) { return unwrap(await sb.rpc('verify_seal', { p_id: id })); },

    async submitContribution(c) {
      const row = { event_id: c.event_id, child_house_id: c.child_house_id, payer_name: c.payer_name, region_code: c.region_code, amount: c.amount, currency: c.currency, fx_to_zar: c.fx_to_zar, method: c.method, reference: c.reference, paid_on: c.paid_on, notes: c.notes, proof_url: c.proof_url || null, submitted_by: await uid() };
      return unwrap(await sb.from('contributions').insert(row).select().single());
    },
    async updateContribution(id, patch) {
      const allowed = ['child_house_id', 'payer_name', 'region_code', 'amount', 'currency', 'fx_to_zar', 'method', 'reference', 'paid_on', 'notes', 'proof_url'];
      const row = Object.fromEntries(Object.entries(patch).filter(([k]) => allowed.includes(k)));
      return unwrap(await sb.from('contributions').update(row).eq('id', id).select().single());
    },
    async deleteContribution(id) { unwrap(await sb.from('contributions').delete().eq('id', id)); },
    async reviewContribution(id, decision, note, fx) { return unwrap(await sb.rpc('review_contribution', { p_id: id, p_decision: decision, p_note: note || null, p_fx: fx || null })); },

    async saveGrandHouse(g) { unwrap(await sb.from('grand_houses').upsert(g)); },
    async saveChildHouse(h, life = {}) {
      const exists = unwrap(await sb.from('child_houses').select('id').eq('id', h.id)).length > 0;
      unwrap(await sb.from('child_houses').upsert(h));
      if (!exists) unwrap(await sb.from('people').insert({ child_house_id: h.id, full_name: h.name.replace(/\s*House$/i, ''), is_house_founder: true, ...life }));
    },
    async saveAnnouncement(a) {
      if (a.id) unwrap(await sb.from('announcements').update({ title: a.title, body: a.body, pinned: a.pinned }).eq('id', a.id));
      else unwrap(await sb.from('announcements').insert({ title: a.title, body: a.body, pinned: !!a.pinned }));
    },
    async deleteAnnouncement(id) { unwrap(await sb.from('announcements').delete().eq('id', id)); },
    async updateSettings(patch) { unwrap(await sb.from('app_settings').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', 1)); },
    async noticeStatus() { return unwrap(await sb.rpc('notice_status')); },
    async sendTestNotice() { return unwrap(await sb.rpc('send_test_notice')); },

    async uploadFile(bucket, file) {
      const id = await uid();
      const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
      const path = `${id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      unwrap(await sb.storage.from(bucket).upload(path, file, { upsert: false, contentType: file.type }));
      return `${bucket}:${path}`;
    },
    // Sign many pictures in one request per storage bucket instead of one request per picture.
    async fileUrls(refs) {
      const out = {}, byBucket = {};
      for (const ref of refs) { const [b, ...r] = ref.split(':'); (byBucket[b] = byBucket[b] || []).push([ref, r.join(':')]); }
      await Promise.all(Object.entries(byBucket).map(async ([b, list]) => {
        const res = unwrap(await sb.storage.from(b).createSignedUrls(list.map(x => x[1]), 3600)) || [];
        list.forEach(([ref, path], i) => { const hit = res.find(x => x.path === path) || res[i]; if (hit && hit.signedUrl && !hit.error) out[ref] = hit.signedUrl; });
      }));
      return out;
    },
    async fileUrl(ref) {
      if (!ref || !ref.includes(':') || ref.startsWith('data:') || ref.startsWith('http')) return ref;
      const [bucket, ...rest] = ref.split(':');
      const data = unwrap(await sb.storage.from(bucket).createSignedUrl(rest.join(':'), 3600));
      return data.signedUrl;
    }
  };
  return api;
}
