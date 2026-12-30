/* FAMILY TREE, lineage architecture + multi-generation house trees */
'use strict';

VIEW_RENDER.lineage = (el) => {
  if (S.houseTree && house(S.houseTree)) return renderHouseTree(el, S.houseTree);
  S.houseTree = null;
  const ev = currentEvent();
  const m = ev ? eventMetrics(ev.id) : null, admin = can.editHouses();
  const people = D().people;
  const deceased = people.filter(p => p.is_deceased).length;
  el.innerHTML = `
  <div class="view-head">
    <div><div class="eyebrow">Lineage Architecture</div><h1 class="h-display">The Charles Thatha Ncube Family Tree</h1>
      <p class="sub">Seven Founding Grand Houses from Julia to Nyasha and every Children House beneath them. Click a Grand House to see its houses, or a Children House to open its family tree and add people.</p></div>
    <div class="head-actions">${admin ? '<button class="btn btn-gold sm" onclick="addPerson()">+ Add person</button><button class="btn btn-ghost sm" onclick="childForm()">+ Add house</button>' : S.me.child_house_id ? '<button class="btn btn-gold sm" onclick="addPerson(S.me.child_house_id)">+ Add person to my house</button>' : ''}${eventPicker('Status for')}<button class="btn btn-ghost sm" onclick="houseParentsModal()">House parents</button><button class="btn btn-ghost sm" onclick="treeCSV()">Family tree CSV</button></div>
  </div>
  <div class="ft-stats" style="margin-bottom:18px">
    <div class="ft-stat"><b>${D().grand.length}</b><span>Grand Houses</span></div>
    <div class="ft-stat"><b>${activeHouses().length}</b><span>Children Houses</span></div>
    <div class="ft-stat"><b>${people.length}</b><span>People recorded</span></div>
    <div class="ft-stat"><b>${deceased}</b><span>In loving memory</span></div>
  </div>
  <div class="tree-legend" style="margin-bottom:10px"><span><i class="lg-paid"></i>Paid</span><span><i class="lg-part"></i>Partial</span><span><i class="lg-pend"></i>Outstanding</span><span><i class="lg-exempt"></i>Exempt</span><span>🕯️ deceased recorded</span></div>
  <div id="tree-stage" class="card tree-stage">
    <svg id="tree-svg" class="tree-svg"></svg>
    <div class="tree-apex-wrap"><div id="tree-apex" class="tree-apex"><div class="apex-halo"></div>
      <img data-brand-logo src="logo.png" alt=""/>
      <div class="apex-name shine-text">CHARLES THATHA NCUBE</div>
      <div class="apex-sub">Founding Patriarch · ${D().grand.length} Grand Houses · <b>${activeHouses().length}</b> Descendant Houses</div></div></div>
    <div id="tree-nodes-grid" class="tree-grid" style="--cols:${Math.max(1, D().grand.length)}">${D().grand.map((g, i) => {
      const gm = m?.grands.find(x => x.id === g.id);
      const C = 2 * Math.PI * 25, pct = gm?.pct || 0;
      return `<div class="gnode-col" data-col="${g.id}">
        <div class="gnode ${gm?.complete ? 'complete' : ''}" data-node="${g.id}" style="--acc:${g.accent};animation-delay:${80 + i * 45}ms" onclick="grandHouseModal('${g.id}')" title="See the houses of ${esc(g.name)}">
          <div class="gring"><svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="25" fill="none" stroke="var(--track)" stroke-width="5"/>
            <circle class="fg" cx="30" cy="30" r="25" fill="none" stroke="${g.accent}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C - pct / 100 * C).toFixed(1)}" style="filter:drop-shadow(0 0 4px ${g.accent})"/></svg><b>${pct}%</b></div>
          <div class="gname">${esc(g.name)}</div>
          <div class="gamt">${fmt(gm?.collected || 0)}</div>
          <div class="gpill">${gm ? `${gm.paid}/${gm.counting} paid` : `${housesOf(g.id).length} houses`}</div>
        </div>
        <div class="kids">${housesOf(g.id).map((h, k) => {
          const st = m?.byHouse[h.id]?.status || 'pending';
          const hp = people.filter(p => p.child_house_id === h.id);
          const dead = hp.filter(p => p.is_deceased).length;
          return `<div class="kid ${['full', 'part', 'exempt'].includes(st) ? st : ''}" data-h="${h.id}" style="animation-delay:${200 + i * 35 + k * 15}ms" onclick="openHouseTree('${h.id}')" title="Open ${esc(h.name)} family tree">
            <i class="kd"></i><span>${esc(h.name.replace(/\s*House$/i, ''))}</span><em>${hp.length > 1 ? hp.length : ''}${dead ? '🕯️' : ''}</em></div>`;
        }).join('')}${admin ? `<button class="kid-add" onclick="childForm(null,'${g.id}')">+ Add house</button>` : ''}</div>
      </div>`;
    }).join('')}</div>
  </div>`;
  const stage = $('#tree-stage', el);
  $$('.gnode-col', el).forEach(c => { c.onmouseenter = () => focusBranch(c.dataset.col); c.onmouseleave = () => focusBranch(null); });
  stage.onscroll = () => drawConnectors(false);
  requestAnimationFrame(() => drawConnectors(true));
  if (!stage._ro) { stage._ro = new ResizeObserver(() => drawConnectors(false)); stage._ro.observe(stage); }
};

function drawConnectors(animateIn) {
  const stage = $('#tree-stage'), svg = $('#tree-svg'), apex = $('#tree-apex');
  if (!stage || !svg || !apex || !stage.offsetParent) return;
  const sr = stage.getBoundingClientRect();
  const W = stage.scrollWidth, H = stage.scrollHeight;
  svg.setAttribute('width', W); svg.setAttribute('height', H); svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.style.width = W + 'px'; svg.style.height = H + 'px';
  const rel = (e) => { const r = e.getBoundingClientRect(); return { l: r.left - sr.left + stage.scrollLeft, t: r.top - sr.top + stage.scrollTop, w: r.width, h: r.height }; };
  const a = rel(apex), ax = a.l + a.w / 2, ay = a.t + a.h;
  const nodes = $$('.gnode', stage); if (!nodes.length) return;
  const busY = ay + (rel(nodes[0]).t - ay) * .5, R = 18, motion = !reduceMotion();
  let out = `<defs><linearGradient id="wireGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFE7A3"/><stop offset=".5" stop-color="#F4A91E"/><stop offset="1" stop-color="#FFE7A3"/></linearGradient></defs>`;
  nodes.forEach((n, i) => {
    const id = n.dataset.node, acc = getComputedStyle(n).getPropertyValue('--acc').trim() || '#F4A91E';
    const r = rel(n), nx = r.l + r.w / 2, ny = r.t;
    let d;
    if (Math.abs(nx - ax) < 2) d = `M${ax} ${ay} V${ny}`;
    else { const dir = nx > ax ? 1 : -1; d = `M${ax} ${ay} V${busY - R} Q${ax} ${busY} ${ax + dir * R} ${busY} H${nx - dir * R} Q${nx} ${busY} ${nx} ${busY + R} V${ny}`; }
    const kids = $$('.kid', n.parentElement);
    let kp = '';
    if (kids.length) {
      const k0 = rel(kids[0]), spineX = k0.l - 11, nb = r.t + r.h, lk = rel(kids[kids.length - 1]), end = lk.t + lk.h / 2;
      const sd = `M${nx} ${nb} V${nb + 10} Q${nx} ${nb + 16} ${nx - 6} ${nb + 16} H${spineX + 6} Q${spineX} ${nb + 16} ${spineX} ${nb + 22} V${end}`;
      kp += `<path class="wire" d="${sd}" stroke-width="1.6"/>` ;
      kids.forEach(k => {
        const kr = rel(k), cy = kr.t + kr.h / 2;
        const cls = k.classList.contains('full') ? 'full' : k.classList.contains('part') ? 'part' : '';
        kp += `<path class="kid-wire ${cls}" d="M${spineX} ${cy - 6} Q${spineX} ${cy} ${spineX + 6} ${cy} H${kr.l}"/><circle cx="${kr.l}" cy="${cy}" r="2.4" fill="${cls === 'full' ? '#34D399' : cls === 'part' ? '#F4A91E' : 'rgba(244,169,30,.5)'}"/>`;
      });
    }
    out += `<g class="branch" data-branch="${id}"><path id="br-${id}" class="wire" d="${d}"/>${kp}
      <circle class="joint" cx="${nx}" cy="${ny}" r="5" style="stroke:${acc}"/></g>`;
  });
  out += `<circle class="joint" cx="${ax}" cy="${ay}" r="7"/><circle cx="${ax}" cy="${busY}" r="4" fill="#F4A91E"/>`;
  svg.innerHTML = out;
}
function focusBranch(id) {
  const svg = $('#tree-svg'); if (!svg) return;
  svg.classList.toggle('focus', !!id);
  $$('g.branch', svg).forEach(g => g.classList.toggle('hot', g.dataset.branch === id));
  $$('.gnode-col').forEach(c => c.classList.toggle('hot', c.dataset.col === id));
}
// The same quick buttons under every house, wherever houses are listed
function houseActs(hid) {
  const b = (label, run, cls = 'btn-ghost') => `<button class="btn ${cls} xs" onclick="event.stopPropagation();${run}">${label}</button>`;
  return `<div class="house-acts">${can.editTree(hid) ? b('+ Add person', `addPerson('${hid}')`, 'btn-gold') : ''}${b('Open tree', `openHouseTree('${hid}')`)}${parentAct(hid) ? b(...parentAct(hid)) : ''}${can.editHouses() ? b('Edit', `childForm('${hid}')`) : ''}</div>`;
}
// Add someone to a house (asked first when not given); they start as a child of the house founder, which can be changed
function addPerson(hid) {
  if (hid) return personForm({ child_house_id: hid, parent_id: D().people.find(p => p.child_house_id === hid && p.is_house_founder)?.id || null });
  const m = openModal(`<h3>Add a family member</h3><p class="mdesc">Which house do they belong to?</p>
    <div class="form-grid" style="margin-top:14px"><label class="field full"><span>Children House</span><select name="hid">${houseOptions('', { emptyLabel: 'Select house…' })}</select></label></div>
    <div class="modal-actions"><button class="btn btn-ghost" data-x>Cancel</button><button class="btn btn-gold" data-ok>Continue</button></div>`);
  m.querySelector('[data-x]').onclick = () => closeModal(m);
  m.querySelector('[data-ok]').onclick = () => { const v = m.querySelector('[name=hid]').value; if (!v) return toast('Choose the house.', true); closeModal(m); addPerson(v); };
}
// A Grand House on the tree: its Children Houses, each one opens its family tree
function grandHouseModal(gid) {
  const g = D().grand.find(x => x.id === gid); if (!g) return;
  const m = openModal(`<h3>${esc(g.name)} Grand House</h3><p class="mdesc">Choose a house to open its family tree. You can add people there if you belong to that house or are an administrator.</p>
    <div class="pay-list" style="margin-top:12px">${housesOf(gid).map(h => { const n = D().people.filter(p => p.child_house_id === h.id).length;
      return `<div class="pay house-row" data-house="${h.id}"><div><div class="who">${esc(h.name)}</div><div class="meta">${n} ${n === 1 ? 'person' : 'people'} in the tree${parentTag(h.id)}</div></div>${can.editTree(h.id) ? houseActs(h.id) : '<span class="t-gold">Open tree</span>'}</div>`; }).join('') || '<div class="empty">No houses here yet.</div>'}</div>
    <div class="modal-actions">${can.editHouses() ? '<button class="btn btn-gold" data-addh style="margin-right:auto">+ Add house</button>' : ''}<button class="btn btn-ghost" data-x>Close</button></div>`);
  m.querySelector('[data-x]').onclick = () => closeModal(m);
  m.querySelector('[data-addh]')?.addEventListener('click', () => { closeModal(m); childForm(null, gid); });
  m.querySelectorAll('.house-acts button').forEach(b => b.addEventListener('click', () => closeModal(m)));
  m.querySelectorAll('[data-house]').forEach(b => b.onclick = () => { closeModal(m); openHouseTree(b.dataset.house); });
}
function openHouseTree(hid) { S.houseTree = hid; if (S.view === 'lineage') { renderView(); $('#main').scrollTop = 0; } else go('lineage'); }
function closeHouseTree() { S.houseTree = null; renderView(); }

// ---------------- House family tree ----------------
function renderHouseTree(el, hid) {
  const h = house(hid), g = grandOf(hid);
  const people = D().people.filter(p => p.child_house_id === hid);
  const kidsOf = (id) => people.filter(p => (p.parent_id || null) === id).sort((a, b) => (b.is_house_founder - a.is_house_founder) || (a.birth_date || '9999').localeCompare(b.birth_date || '9999'));
  const roots = kidsOf(null);
  const depth = (p, d = 1) => Math.max(d, ...kidsOf(p.id).map(k => depth(k, d + 1)));
  const gens = roots.length ? Math.max(...roots.map(r => depth(r))) : 0;
  const deceased = people.filter(p => p.is_deceased).sort((a, b) => (b.death_date || '').localeCompare(a.death_date || ''));
  const edit = can.editTree(hid);
  const regs = D().members.filter(x => x.child_house_id === hid && x.status === 'approved');
  const ev = currentEvent(); const b = ev ? eventMetrics(ev.id).byHouse[hid] : null;
  const node = (p) => `<li>${personCard(p, edit)}${kidsOf(p.id).length ? `<ul>${kidsOf(p.id).map(node).join('')}</ul>` : ''}</li>`;
  el.innerHTML = `
  <div class="view-head">
    <div><button class="btn btn-ghost sm" onclick="closeHouseTree()" style="margin-bottom:10px">← Lineage architecture</button>
      <div class="eyebrow"><span class="dot" style="background:${g?.accent};color:${g?.accent}"></span> ${esc(g?.name || '')} Grand House</div>
      <h1 class="h-display">${esc(h.name)} · Family Tree</h1>
      <p class="sub">${edit ? 'You can add relatives, record births, mark loved ones who have passed away and add dates. Changes are logged.' : 'Only members of this house and administrators can edit this tree.'}</p></div>
    <div class="head-actions">
      ${edit ? `<button class="btn btn-gold shine" onclick="addPerson('${hid}')">+ Add person</button>` : ''}
      ${can.editHouses() ? `<button class="btn btn-ghost" onclick="childForm('${hid}')">Edit house</button><button class="btn btn-ghost" onclick="childForm(null,'${h.grand_house_id}')">+ Add house</button>` : ''}
      <button class="btn btn-ghost" onclick="jumpToHouse('${hid}')">House contributions</button>
      <button class="btn btn-ghost" onclick="openWhatsApp(summaryText('house',{house:'${hid}'}))">Share statement</button>
    </div>
  </div>
  <div class="ft-stats" style="margin-bottom:18px">
    <div class="ft-stat"><b>${people.length}</b><span>People</span></div>
    <div class="ft-stat"><b>${people.length - deceased.length}</b><span>Living</span></div>
    <div class="ft-stat"><b>${gens}</b><span>Generations</span></div>
    <div class="ft-stat"><b>${b ? fmt(b.confirmed) : '-'}</b><span>${ev ? 'Given · ' + esc(ev.title.slice(0, 22)) : 'Contribution'}</span></div>
  </div>
  ${parentCard(hid)}
  <div class="card ft-wrap ${reduceMotion() ? '' : 'ft-glow'}"><div class="ft"><ul>${roots.map(node).join('') || '<li><div class="empty">No people recorded yet.</div></li>'}</ul></div></div>
  <div class="grid-auto" style="margin-top:18px">
    <div class="card pad c7"><div class="section-title"><span>🕯️ In Loving Memory</span><em>${deceased.length} remembered</em></div>
      ${deceased.length ? `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px;margin-top:12px">${deceased.map(p => `
        <div class="ann" style="cursor:pointer;margin:0" onclick="personForm(person('${p.id}'))"><h4>🕯️ ${esc(p.full_name)}</h4>
        <p class="mono" style="font-size:11.5px">${p.birth_date ? fmtDate(p.birth_date) : '?'}, ${p.death_date ? fmtDate(p.death_date) : 'date unknown'}</p>
        ${p.resting_place ? `<small>Resting place: ${esc(p.resting_place)}</small>` : ''}</div>`).join('')}</div>` : '<div class="empty">No one recorded as deceased in this house.</div>'}
    </div>
    <div class="card pad c5"><div class="section-title"><span>Registered members of this house</span><em>${regs.length}</em></div>
      <div style="margin-top:10px" class="space-y-2">${regs.map(x => `<div class="person-cell ${can.rank() >= 2 ? 'clickable' : ''}" ${can.rank() >= 2 ? `onclick="memberModal('${x.id}')"` : ''}>${avatarHTML(x)}<div><b style="font-size:13px">${esc(x.full_name)}</b><div class="t-muted" style="font-size:11px">${flag(x.region_code)} ${esc(x.city || region(x.region_code).name)} · ${esc(ROLES[x.role]?.label)}</div></div></div>`).join('') || '<div class="empty">No registered members yet.</div>'}</div>
    </div>
  </div>`;
}
function personCard(p, edit) {
  const yrs = p.birth_date || p.death_date ? `${year(p.birth_date) || '?'} – ${p.is_deceased ? (year(p.death_date) || '†') : ''}` : (p.is_deceased ? '†' : '');
  const isMe = S.me?.person_id === p.id;
  return `<div class="pcard ${p.is_house_founder ? 'founder' : ''} ${p.is_deceased ? 'deceased' : ''}" onclick="personForm(person('${p.id}'))">
    ${isMe ? '<span class="me-tag">YOU</span>' : ''}${p.is_deceased ? '<span class="rip">🕯️</span>' : ''}
    <div class="pava" ${(p.photo_url || linkedMember(p)?.avatar_url) ? `data-img="${esc(p.photo_url || linkedMember(p).avatar_url)}"` : ''} ${p.photo_url && linkedMember(p)?.avatar_url ? `data-img-alt="${esc(linkedMember(p).avatar_url)}"` : ''}>${initials(p.full_name)}</div>
    ${linkedMember(p) && !isMe ? '<span class="reg-dot" title="Registered on the portal"></span>' : ''}
    <div class="pname">${esc(p.full_name)}</div>
    ${yrs ? `<div class="pyears">${yrs}</div>` : ''}
    ${p.is_house_founder ? '<span class="memo">House founder</span>' : p.is_deceased ? '<span class="memo">In loving memory</span>' : ''}
  </div>${edit ? `<button class="add-child" title="Add a child of ${esc(p.full_name)}" onclick="event.stopPropagation();personForm({child_house_id:'${p.child_house_id}',parent_id:'${p.id}'})">+</button>` : ''}`;
}
function personForm(p) {
  if (!p) return;
  const isNew = !p.id;
  const edit = can.editTree(p.child_house_id);
  const others = D().people.filter(x => x.child_house_id === p.child_house_id && x.id !== p.id);
  // Exclude descendants from parent choices to prevent loops
  const desc = new Set(); const walk = (id) => D().people.filter(x => x.parent_id === id).forEach(x => { desc.add(x.id); walk(x.id); }); if (p.id) walk(p.id);
  const parentOpts = `<option value="">- No parent recorded (top of house) -</option>` + others.filter(x => !desc.has(x.id)).map(x => `<option value="${x.id}" ${x.id === p.parent_id ? 'selected' : ''}>${esc(x.full_name)}${x.birth_date ? ' (' + year(x.birth_date) + ')' : ''}</option>`).join('');
  const dis = edit ? '' : 'disabled';
  const mine = S.me.child_house_id === p.child_house_id && p.id && S.me.person_id !== p.id;
  const m = openModal(`<h3>${p.is_deceased ? '🕯️ ' : ''}${isNew ? 'Add a family member' : esc(p.full_name)}</h3>
    <p class="mdesc">${esc(houseLabel(p.child_house_id))}${p.is_house_founder ? ' · House founder' : ''}</p>
    ${!isNew && edit && lifeState(p) === 'unknown' ? `<div class="banner info" style="margin:12px 0 0"><span>Is ${esc(p.full_name)} still with us?</span> <button type="button" class="btn btn-gold xs" data-living>Answer</button></div>` : ''}
    <div class="form-grid" style="margin-top:14px">
      <label class="field full"><span>Full name</span><input name="full_name" value="${esc(p.full_name || '')}" ${dis} required></label>
      <label class="field"><span>Gender</span><select name="gender" ${dis}><option value="">-</option>${['female', 'male', 'other'].map(gv => `<option value="${gv}" ${p.gender === gv ? 'selected' : ''}>${gv[0].toUpperCase() + gv.slice(1)}</option>`).join('')}</select></label>
      <label class="field"><span>Parent</span><select name="parent_id" ${dis || (p.is_house_founder ? 'disabled' : '')}>${parentOpts}</select></label>
      <label class="field"><span>Date of birth</span><input name="birth_date" type="date" value="${esc(p.birth_date || '')}" ${dis}></label>
      <label class="field"><span>Place of birth</span><input name="birth_place" value="${esc(p.birth_place || '')}" ${dis}></label>
      <label class="field"><span>Lives in</span><input name="lives_in" maxlength="120" value="${esc(p.lives_in || '')}" placeholder="e.g. Bulawayo" ${dis}></label>
      <label class="field"><span>Work / occupation</span><input name="occupation" maxlength="120" value="${esc(p.occupation || '')}" ${dis}></label>
      <label class="toggle full" style="font-size:13px;color:var(--text)"><input type="checkbox" name="is_deceased" ${p.is_deceased ? 'checked' : ''} ${dis} onchange="this.closest('.modal-card').querySelector('#death-fields').style.display=this.checked?'contents':'none'"><span></span> This person has passed away</label>
      <div id="death-fields" style="display:${p.is_deceased ? 'contents' : 'none'}">
        <label class="field"><span>Date of passing</span><input name="death_date" type="date" value="${esc(p.death_date || '')}" ${dis}></label>
        <label class="field"><span>Date of burial</span><input name="burial_date" type="date" value="${esc(p.burial_date || '')}" ${dis}></label>
        <label class="field full"><span>Resting place</span><input name="resting_place" value="${esc(p.resting_place || '')}" ${dis}></label>
      </div>
      <label class="field full"><span>Notes / life story</span><textarea name="notes" rows="3" ${dis}>${esc(p.notes || '')}</textarea></label>
      ${edit ? `<div class="field full"><span>Photo</span>
        <div class="tree-photo">
          <div class="pava lg" data-tree-pv ${p.photo_url ? `data-img="${esc(p.photo_url)}"` : ''}>${esc(initials(p.full_name || '?'))}</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <label class="btn btn-ghost sm">${p.photo_url ? 'Replace photo' : 'Add a photo'}<input type="file" accept="image/*" hidden data-tree-file></label>
            ${p.photo_url ? '<button type="button" class="btn btn-ghost sm" data-tree-adjust>Adjust</button><button type="button" class="btn btn-ghost sm" data-tree-clear>Remove</button>' : ''}
            ${linkedMember(p)?.avatar_url ? '<button type="button" class="btn btn-ghost sm" data-tree-member>Use their profile picture</button>' : ''}
          </div>
        </div><small>Photos are positioned and cropped to a circle before saving.</small></div>` : ''}
      ${!isNew && linkedMember(p) ? `<div class="banner info full" style="margin:4px 0 0">${avatarHTML(linkedMember(p), 'sm')} <span><b>${esc(linkedMember(p).full_name)}</b> is registered on the portal as this person${can.rank() >= 2 ? ` · <button type="button" class="linkish" data-open-member>open member</button>` : ''}.</span></div>` : ''}
    </div>
    <div class="modal-actions">
      ${!isNew && can.deletePerson(p) ? '<button class="btn btn-danger" data-del style="margin-right:auto">Remove</button>' : ''}
      ${!isNew ? `<button class="btn btn-ghost" onclick="memoriesModal('${p.id}')">📸 Memories${memoriesOf(p.id).length ? ` (${memoriesOf(p.id).length})` : ''}</button>` : ''}
      ${!isNew && hasProfile(p) ? '<button class="btn btn-ghost" data-profile>View profile</button>' : ''}
      ${mine && !linkedMember(p) ? '<button class="btn btn-ghost" data-me>This is me</button>' : ''}
      ${!isNew && edit ? `<button class="btn btn-ghost" data-child>+ Add child</button>` : ''}
      <button class="btn btn-ghost" data-x>${edit ? 'Cancel' : 'Close'}</button>
      ${edit ? `<button class="btn btn-gold" data-ok>${isNew ? 'Add to tree' : 'Save changes'}</button>` : ''}
    </div>`, { wide: true });
  m.querySelector('[data-x]').onclick = () => closeModal(m);
  // Photo: every new picture goes through the photo editor (position, zoom, crop)
  let pickedPhoto = null, photoRef;           // photoRef: undefined = unchanged, null = removed, string = existing file
  const pv = m.querySelector('[data-tree-pv]');
  const showPv = (src) => { if (!pv) return; pv.style.backgroundImage = src ? `url("${src}")` : ''; pv.textContent = src ? '' : initials(p.full_name || '?'); };
  const edit2 = (src) => photoEditor(src, { title: `Photo of ${p.full_name || 'this person'}`, onSave: (file) => { pickedPhoto = file; photoRef = undefined; showPv(URL.createObjectURL(file)); toast('Photo ready, press Save to keep it.'); } });
  m.querySelector('[data-tree-file]')?.addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) edit2(f); });
  m.querySelector('[data-tree-adjust]')?.addEventListener('click', async () => edit2(await resolveUrl(p.photo_url)));
  m.querySelector('[data-tree-clear]')?.addEventListener('click', () => { pickedPhoto = null; photoRef = null; showPv(''); });
  m.querySelector('[data-tree-member]')?.addEventListener('click', async () => { pickedPhoto = null; photoRef = linkedMember(p).avatar_url; showPv(await resolveUrl(photoRef)); });
  m.querySelector('[data-open-member]')?.addEventListener('click', () => { closeModal(m); memberModal(linkedMember(p).id); });
  m.querySelector('[data-profile]')?.addEventListener('click', () => { closeModal(m); openPersonProfile(p.id); });
  m.querySelector('[data-living]')?.addEventListener('click', () => { closeModal(m); askLiving(p.id); });
  m.querySelector('[data-child]')?.addEventListener('click', () => { closeModal(m); personForm({ child_house_id: p.child_house_id, parent_id: p.id }); });
  m.querySelector('[data-me]')?.addEventListener('click', async () => { if (await act(() => S.api.updateMyProfile({ person_id: p.id }), 'Linked: this person is you.')) closeModal(m); });
  m.querySelector('[data-del]')?.addEventListener('click', async () => {
    if (await confirmBox(`Remove ${p.full_name}?`, 'Their children stay in the tree but will no longer be linked to a parent. This is recorded in the audit trail.', 'Remove', true)) { closeModal(m); act(() => S.api.deletePerson(p.id), 'Person removed.'); }
  });
  m.querySelector('[data-ok]')?.addEventListener('click', async () => {
    const f = formData(m);
    if (!f.full_name) return toast('Enter a name.', true);
    const row = { ...p, full_name: f.full_name, gender: f.gender || null, parent_id: p.is_house_founder ? null : (f.parent_id || null), birth_date: f.birth_date || null, birth_place: f.birth_place, lives_in: f.lives_in || null, occupation: f.occupation || null,
      is_deceased: !!f.is_deceased, death_date: f.is_deceased ? (f.death_date || null) : null, burial_date: f.is_deceased ? (f.burial_date || null) : null, resting_place: f.is_deceased ? f.resting_place : null, notes: f.notes };
    const btn = m.querySelector('[data-ok]'); btn.disabled = true;
    if (photoRef !== undefined) row.photo_url = photoRef;
    const ok = await act(async () => { if (pickedPhoto) row.photo_url = await S.api.uploadFile('photos', pickedPhoto); return S.api.savePerson(row); }, isNew ? `${f.full_name} added to the tree.` : (p.is_house_founder && f.full_name !== p.full_name ? `Saved. The house and its records now use ${f.full_name}.` : 'Saved.'));
    if (ok) closeModal(m); else btn.disabled = false;
  });
}
