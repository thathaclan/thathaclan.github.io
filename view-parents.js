/* LIVING HOUSE PARENTS, a profile for the person a house is named after, and for every living person in the tree */
'use strict';

const HOUSE_PARENT_NOTE = 'I am the parent this house is named after';
const houseParent = (hid) => D().people.find(p => p.child_house_id === hid && p.is_house_founder) || null;
// joined = has a portal account · living = the family said so · passed · unknown = nobody has said yet (house parents only)
function lifeState(p) {
  if (!p) return 'none';
  if (p.is_deceased) return 'passed';
  if (linkedMember(p)) return 'joined';
  return p.is_house_founder && !p.life_confirmed ? 'unknown' : 'living';
}
const hasProfile = (p) => ['joined', 'living'].includes(lifeState(p));
function openPersonProfile(pid) {
  const p = person(pid); if (!p) return;
  const lm = linkedMember(p); if (lm) return openProfile(lm.id);
  S.personId = pid;
  if (S.view === 'person') { renderView(); $('#main').scrollTop = 0; } else go('person');
}

// ---------------- Is this parent still with us? ----------------
function askLiving(pid) {
  const p = person(pid); if (!p || !can.editTree(p.child_house_id)) return;
  const m = openModal(`<h3>Is ${esc(p.full_name)} still with us?</h3>
    <p class="mdesc">${esc(houseLabel(p.child_house_id))} is named after ${esc(p.full_name)}. If they are living, they get a profile of their own that the family can visit. Please answer only if you know.</p>
    <div class="parent-ask"><button class="btn btn-gold" data-yes>🌿 Yes, create their profile</button><button class="btn btn-ghost" data-no>🕯️ They have passed away</button><button class="btn btn-ghost" data-x>I am not sure</button></div>`);
  m.querySelector('[data-x]').onclick = () => closeModal(m);
  m.querySelector('[data-no]').onclick = () => { closeModal(m); personForm({ ...p, is_deceased: true }); };
  m.querySelector('[data-yes]').onclick = async (e) => {
    e.currentTarget.disabled = true;
    if (await act(() => S.api.savePerson({ ...p, life_confirmed: true }), `${p.full_name} now has a profile.`)) { document.querySelectorAll('.modal').forEach(x => closeModal(x)); openPersonProfile(pid); }
    else m.querySelector('[data-yes]').disabled = false;
  };
}
// The button for a house parent, wherever houses are listed
function parentAct(hid) {
  const p = houseParent(hid), st = lifeState(p);
  if (hasProfile(p)) return ["Parent's profile", `openPersonProfile('${p.id}')`];
  return st === 'unknown' && can.editTree(hid) ? ['Is the parent living?', `askLiving('${p.id}')`] : null;
}
const parentTag = (hid) => ({ joined: ' · 🌿 parent on the portal', living: ' · 🌿 parent living', passed: ' · 🕯️ parent remembered' })[lifeState(houseParent(hid))] || '';

// At the top of a house's family tree
function parentCard(hid) {
  const p = houseParent(hid), st = lifeState(p); if (!p || st === 'passed') return '';
  if (st === 'unknown' && !can.editTree(hid)) return '';
  const text = { joined: ['🌿 Parent of this house', 'On the family portal. Visit their profile and say hello.'], living: ['🌿 Parent of this house', 'Living, with a profile the family can visit.'], unknown: ['Parent of this house', `Is ${esc(p.full_name)} still with us? If so, give them a profile of their own.`] }[st];
  const [label, run] = parentAct(hid);
  return `<div class="card pad parent-card">${avatarHTML({ full_name: p.full_name, avatar_url: p.photo_url || linkedMember(p)?.avatar_url })}
    <div><small>${text[0]}</small><b>${esc(p.full_name)}</b><span>${text[1]}</span></div>
    <button class="btn btn-gold sm" onclick="${run}">${st === 'unknown' ? 'Answer' : label}</button></div>`;
}

// ---------------- All house parents, Grand House by Grand House ----------------
function parentsByState() {
  const out = { joined: [], living: [], passed: [], unknown: [] };
  activeHouses().forEach(h => { const p = houseParent(h.id); if (p) out[lifeState(p)].push({ h, p }); });
  return out;
}
function houseParentsModal() {
  const all = parentsByState(), n = all.joined.length + all.living.length;
  const row = ({ h, p }) => {
    const a = parentAct(h.id), st = lifeState(p);
    return `<div class="adopt-row"><div><b>${esc(p.full_name)}</b><small>${esc(h.name)} · ${{ joined: '🌿 on the portal', living: '🌿 living', passed: '🕯️ passed away', unknown: 'not confirmed yet' }[st]}</small></div>${a ? `<button class="btn ${st === 'unknown' ? 'btn-gold' : 'btn-ghost'} xs" data-run="${st}" data-p="${p.id}">${st === 'unknown' ? 'Answer' : 'Profile'}</button>` : ''}</div>`;
  };
  const m = openModal(`<div class="modal-head"><h3>House parents</h3><button class="x" data-x aria-label="Close">✕</button></div>
    <p class="mdesc">Every house is named after a parent. Those still with us can have a profile of their own. ${n} ${n === 1 ? 'has' : 'have'} a profile, and ${all.unknown.length} still need the family to say.</p>
    <div class="parent-groups">${D().grand.map(g => { const hs = housesOf(g.id).map(h => ({ h, p: houseParent(h.id) })).filter(x => x.p); return hs.length ? `<div><div class="section-title"><span>${esc(g.name)}</span></div><div class="adopt-list">${hs.map(row).join('')}</div></div>` : ''; }).join('')}</div>
    <div class="modal-actions">${all.unknown.length ? '<button class="btn btn-ok" data-wa>Ask the family on WhatsApp</button>' : ''}<button class="btn btn-ghost" data-x>Close</button></div>`, { wide: true });
  m.querySelectorAll('[data-x]').forEach(b => b.onclick = () => closeModal(m));
  m.querySelector('[data-wa]')?.addEventListener('click', () => openWhatsApp(parentsText()));
  m.querySelectorAll('[data-run]').forEach(b => b.onclick = () => { closeModal(m); b.dataset.run === 'unknown' ? askLiving(b.dataset.p) : openPersonProfile(b.dataset.p); });
}
function parentsText() {
  const un = new Set(parentsByState().unknown.map(x => x.h.id));
  return ['*🌿 The parents of our houses*', '', 'Family, we would love every parent who is still with us to have a profile on our portal. Please help us with these houses. Is the parent still living?', '',
    ...D().grand.map(g => { const l = housesOf(g.id).filter(h => un.has(h.id)); return l.length ? `*${g.name}*: ${l.map(h => houseParent(h.id).full_name).join(', ')}` : ''; }).filter(Boolean),
    '', `You can also answer for your own house on its family tree: ${portalURL()}`, '', 'Thank you, family 🤎'].join('\n');
}

// ---------------- Profile page of someone in the tree who has no account ----------------
VIEW_RENDER.person = (el) => {
  const p = person(S.personId);
  if (!p) { el.innerHTML = '<div class="card pad"><div class="empty">This person could not be found in the family tree.</div></div>'; return; }
  const h = house(p.child_house_id), edit = can.editTree(p.child_house_id), lm = linkedMember(p), st = lifeState(p);
  const kids = D().people.filter(x => x.parent_id === p.id), grandkids = kids.flatMap(k => D().people.filter(x => x.parent_id === k.id));
  const parent = person(p.parent_id), mem = memoriesOf(p.id), age = p.birth_date ? (Date.now() - new Date(p.birth_date)) / 31557600000 : null;
  const first = esc(p.full_name.split(' ')[0]), adult = age === null || age >= 18;
  const free = !lm && st === 'living';
  const chips = (list) => `<div class="cel-chips">${list.map(x => `<button class="chip" onclick="${hasProfile(x) ? `openPersonProfile('${x.id}')` : `personForm(person('${x.id}'))`}">${x.is_deceased ? '🕯️ ' : ''}${esc(x.full_name)}</button>`).join('')}</div>`;
  el.innerHTML = `
  <div class="prof-banner"><div class="prof-banner-shade"></div></div>
  <div class="prof-head">
    <div class="prof-avatar">${avatarHTML({ full_name: p.full_name, avatar_url: p.photo_url || lm?.avatar_url }, 'xl')}</div>
    <div class="prof-id"><h1>${esc(p.full_name)}</h1>
      <div class="prof-sub">${p.is_house_founder ? `<span class="chip ok">🌿 Parent of ${esc(h?.name || 'this house')}</span>` : ''}${st === 'passed' ? '<span class="chip ghost">🕯️ In loving memory</span>' : ''}${free ? '<span class="chip ghost">No portal account yet</span>' : ''}${p.occupation ? `<span class="chip ghost">💼 ${esc(p.occupation)}</span>` : ''}</div>
      <p>${esc(houseLabel(p.child_house_id))}${p.lives_in ? ' · ' + esc(p.lives_in) : ''}</p></div>
    <div class="prof-actions">
      ${lm ? `<button class="btn btn-gold" onclick="openProfile('${lm.id}')">Open portal profile</button>` : ''}
      ${edit ? `<button class="btn btn-gold" onclick="personForm(person('${p.id}'))">Edit profile</button>` : ''}
      ${free && adult ? `<button class="btn btn-ok" onclick="openWhatsApp(parentInviteText('${p.id}'))">Invite to the portal</button>` : ''}
      ${free && adult && !S.me.person_id && S.me.child_house_id === p.child_house_id ? `<button class="btn btn-ghost" onclick="claimPerson('${p.id}')">This is me</button>` : ''}
      ${free && adult && can.rep() && linkable(p).length ? `<button class="btn btn-ghost" onclick="linkAccountModal('${p.id}')">Link their account</button>` : ''}
      <button class="btn btn-ghost" onclick="openHouseTree('${p.child_house_id}')">In the family tree</button>
      <button class="btn btn-ghost" onclick="memoriesModal('${p.id}')">📸 Memories${mem.length ? ` (${mem.length})` : ''}</button>
    </div>
  </div>
  <div class="grid-auto">
    <div class="card pad c7"><div class="section-title"><span>About</span></div>
      <p class="prof-bio">${p.notes ? linkify(p.notes) : `<span class="t-muted">${edit ? `Tell the family about ${first}, press "Edit profile".` : 'No introduction yet.'}</span>`}</p>
      <div class="kv">${[['House', houseLabel(p.child_house_id)], p.lives_in && ['Lives in', p.lives_in], p.occupation && ['Work', p.occupation], p.birth_date && ['Birthday', fmtDate(p.birth_date, { day: 'numeric', month: 'long' })], p.birth_place && ['Born in', p.birth_place], parent && ['Child of', parent.full_name]].filter(Boolean).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</div></div>
    <div class="card pad c5"><div class="section-title"><span>Children</span><em>${kids.length}</em></div>${kids.length ? chips(kids) : '<div class="t-muted" style="font-size:12.5px">No children recorded yet.</div>'}
      ${grandkids.length ? `<div class="section-title" style="margin-top:18px"><span>Grandchildren</span><em>${grandkids.length}</em></div>${chips(grandkids)}` : ''}
      ${edit ? `<button class="btn btn-ghost sm" style="margin-top:14px" onclick="personForm({child_house_id:'${p.child_house_id}',parent_id:'${p.id}'})">+ Add child</button>` : ''}</div>
  </div>`;
};
function parentInviteText(pid) {
  const p = person(pid), h = house(p.child_house_id)?.name;
  return `🤎 *${p.full_name}*, your family has made a place for you on our portal.\n\nYour profile is ready${h ? ` in the ${h}` : ''}. Join us to add your photo, tell your story and stay close to everyone:\n${portalURL()}\n\nTap Register and choose ${h || 'your house'}.${p.is_house_founder ? ' Then tick "This house is named after me".' : ''} We will welcome you in. If you would like help, ask any of us.`;
}
async function claimPerson(pid) {
  const p = person(pid);
  if (!(await confirmBox(`Are you ${p.full_name}?`, 'Your account will be linked to this place in the family tree.', 'Yes, this is me'))) return;
  if (await act(() => S.api.updateMyProfile({ person_id: pid }), 'Linked: this person is you.')) openProfile(S.me.id);
}
// Members of the same house, not placed in the tree yet, whom this administrator may manage
const linkable = (p) => D().members.filter(x => x.status === 'approved' && !x.person_id && x.child_house_id === p.child_house_id && can.manageMember(x));
function linkAccountModal(pid) {
  const p = person(pid);
  const m = openModal(`<h3>Link ${esc(p.full_name)}'s account</h3><p class="mdesc">If ${esc(p.full_name)} has already registered, choose their account. Their portal profile then becomes their profile everywhere.</p>
    <div class="form-grid" style="margin-top:14px"><label class="field full"><span>Member</span><select name="mid"><option value="">Choose…</option>${linkable(p).map(x => `<option value="${x.id}">${esc(x.full_name)}</option>`).join('')}</select></label></div>
    <div class="modal-actions"><button class="btn btn-ghost" data-x>Cancel</button><button class="btn btn-gold" data-ok>Link account</button></div>`);
  m.querySelector('[data-x]').onclick = () => closeModal(m);
  m.querySelector('[data-ok]').onclick = async () => {
    const id = m.querySelector('[name=mid]').value; if (!id) return toast('Choose the member.', true);
    if (await act(() => S.api.adminEditMember(id, { person_id: pid }), `Linked to ${p.full_name}.`)) { closeModal(m); openProfile(id); }
  };
}
// Someone who registered as the parent of their house: offer to link them once they are approved
async function offerParentLink(id) {
  const x = member(id), p = x && houseParent(x.child_house_id);
  if (!p || x.person_id || !String(x.relationship_note || '').startsWith(HOUSE_PARENT_NOTE) || linkedMember(p) || p.is_deceased) return;
  if (await confirmBox(`Is this ${p.full_name}, the parent of ${house(x.child_house_id).name}?`, `<b>${esc(x.full_name)}</b> registered as the parent this house is named after. Linking makes this their profile in the family tree.`, 'Yes, link them')) await act(() => S.api.adminEditMember(id, { person_id: p.id }), `${x.full_name} is linked as the parent of the house.`);
}
