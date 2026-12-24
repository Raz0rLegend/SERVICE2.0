/* SERVICE 2.0 — outils des gradés : effectif, réglages, verrous, services d'urgence, maladies, congés. */
'use strict';
// ---------- Demandes / verrous ----------
function viewDemandes() {
  const ids = E.allAgents(state);
  const sat = E.addDays(ui.week, 5), sun = E.addDays(ui.week, 6);
  const codes = ['R', 'RC', 'CA', 'M', 'AT', 'DISPO', 'DISPO2', ...E.ALL_VACS, ...state.extraVacs.map(x => x.id)];
  let h = `<div class="card"><h2>Nouvelle demande verrouillée</h2>
    <div class="row">
      <label class="f">Agent<select id="dqId">${ids.map(id => `<option>${id}</option>`).join('')}</select></label>
      <label class="f">Position<select id="dqCode">${codes.map(c => `<option value="${c}">${c}${E.SPECIALS[c] ? ' — ' + E.SPECIALS[c].label : ''}</option>`).join('')}</select></label>
    </div>
    <div class="row">
      <label class="f">Du<input type="date" id="dqFrom" value="${sat}"></label>
      <label class="f">Au<input type="date" id="dqTo" value="${sun}"></label>
    </div>
    <label class="f">Motif (facultatif)<input id="dqMotif" placeholder="ex. week-end demandé"></label>
    <div class="actions"><button class="btn primary" data-act="addlock">Verrouiller</button></div>
    <p class="hint">Le verrou est respecté à chaque génération. Si la semaine est déjà générée, la case est mise à jour tout de suite.</p></div>`;
  const today = E.todayISO();
  const locks = Object.entries(state.locks).map(([k, L]) => { const [id, date] = k.split('|'); return Object.assign({ k, id, date }, L); })
    .filter(x => x.date >= E.addDays(today, -31)).sort((a, b) => (a.date + a.id).localeCompare(b.date + b.id));
  h += `<div class="card"><h2>Demandes en cours (${locks.length})</h2><ul class="list">`;
  h += locks.map(x => `<li><span><b>${x.id}</b> · ${E.DAYS[(E.parse(x.date).getUTCDay() + 6) % 7]} ${dmy(x.date)} · <span class="locked" style="padding:1px 5px;border-radius:4px">${x.code}</span>
      <br><small>${esc(x.motif)} — par ${esc(x.by)} le ${fmtDT(x.at)}</small></span>
      <button class="btn small danger" data-act="unlock" data-k="${esc(x.k)}">Retirer</button></li>`).join('') || '<li><small>Aucune demande.</small></li>';
  return h + '</ul></div>';
}

// ---------- v2.2.6 : cadenas de l'effectif et de la priorité des vacations (contre les erreurs d'inadvertance) ----------
// Partagé : verrouillé pour tous les gradés tant qu'un gradé ne l'a pas rouvert. Les codes personnels restent réinitialisables.
const isLk = k => !!(state.settings && state.settings[k === 'prio' ? 'lockPrio' : 'lockEff']);
const lkBtn = k => { const on = isLk(k);
  return `<div class="lkbar"><button class="btn small lkbtn ${on ? 'on' : ''}" data-act="lktog" data-k="${k}"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="${on ? 'M8 11V7a4 4 0 0 1 8 0v4' : 'M8 11V7a4 4 0 0 1 7.5-1.9'}"/></svg><span>${on ? 'Verrouillé' : 'Déverrouillé'}</span></button><small>${on ? 'Aucune modification possible. Touche le cadenas pour déverrouiller.' : 'Touche le cadenas pour bloquer toute modification.'}</small></div>`; };
const lkStop = k => { if (!isLk(k)) return false; toast(k === 'prio' ? 'Priorité des vacations verrouillée : déverrouille le cadenas d\'abord' : 'Effectif verrouillé : déverrouille le cadenas d\'abord'); return true; };

// ---------- Effectif : tuiles déplaçables (priorité, groupe, indicatif, création, suppression) ----------
const FLAGS = [['grade', '★', 'Gradé'], ['cp', 'CP', 'Habilité CP'], ['f', 'F', 'Fille'], ['chef', 'CG', 'Chef de groupe'], ['jr', 'Jr', 'Junior']];
/* v2.6.3 : ancienneté — année d'entrée dans la police (info[id].entree), facultative ; simple information affichée
   sur la tuile de l'effectif (aucun classement automatique). */
const ANC_MIN = 1970, curYear = () => new Date().getFullYear();
const entree = id => { const y = +((state.info[id] || {}).entree) || 0; return y >= ANC_MIN && y <= curYear() ? y : 0; };
const ancAns = id => { const y = entree(id); return y ? curYear() - y : null; };
const ancTxt = id => { const n = ancAns(id); return n == null ? '' : n === 0 ? 'moins d\'un an' : n === 1 ? '1 an' : `${n} ans`; };
const yearOk = v => { v = String(v || '').trim(); if (!v) return 0; const y = +v; return /^\d{4}$/.test(v) && y >= ANC_MIN && y <= curYear() ? y : -1; };
function effectifBoard() {
  const col = g => {
    const ord = state.order[g], nG = ord.filter(id => (state.info[id] || {}).grade).length;
    return `<div class="bcol" data-g="${g}"><div class="bhead"><b>Groupe ${g}</b><small>${nG} gradé(s) · ${ord.length - nG} agent(s)</small></div>
      <div class="tiles" data-g="${g}">${ord.map((id, i) => { const inf = state.info[id] || {};
        return `<div class="tile ${inf.grade ? 'gr' : ''} ${inf.jr ? 'jr' : ''}" data-id="${esc(id)}"><span class="hd" aria-label="Déplacer">⠿</span><span class="rk">${i + 1}</span>
          <button class="tid" data-act="tedit" data-id="${esc(id)}">${esc(id)}${inf.nom ? `<span class="tnom"> - ${esc(inf.nom)}</span>` : ''}</button><span class="fl">${FLAGS.filter(([k]) => inf[k]).map(([k, t]) => `<i class="f-${k}">${t}</i>`).join('')}${((state.settings.fixed || {})[id] || {}).code === 'CS' ? '<i class="f-cs">CS</i>' : ''}${entree(id) ? `<i class="f-anc" title="Entré en ${entree(id)}">${ancTxt(id)}</i>` : ''}${((state.settings.restFixed || {})[id] || []).length ? `<i class="f-rf" title="Repos fixes">R ${state.settings.restFixed[id].map(d => E.DAYS[d].slice(0, 2)).join('·')}</i>` : ''}</span>
          <button class="tx" data-act="tdel" data-id="${esc(id)}" aria-label="Supprimer ${id}">✕</button></div>`; }).join('')}</div>
      <div class="tadd"><input id="nw${g}" placeholder="Nouvel indicatif" autocapitalize="characters" autocomplete="off"><input id="ny${g}" class="yr" type="text" inputmode="numeric" maxlength="4" placeholder="Entrée" aria-label="Année d'entrée dans la police (facultatif)" autocomplete="off"><button class="tb blue" data-act="tadd" data-g="${g}">＋ Ajouter</button></div></div>`;
  };
  const nb = g => state.order[g].length;
  return fold('eff', 'Effectif et priorité', `${lkBtn('eff')}
    <p class="hint">Du plus prioritaire (en haut) au moins prioritaire. <b>Glisse une tuile</b> par sa poignée ⠿ pour la classer ou la faire passer dans l'autre groupe. <b>Touche l'indicatif</b> pour le renommer, changer son groupe, son rang ou ses cases (★ gradé, CP, F, chef, junior) et ses jours de repos fixes. <b>✕</b> deux fois pour supprimer. Après un changement de groupe, régénère les semaines à venir.</p>
    <div class="board ${isLk('eff') ? 'is-locked' : ''}">${col('A')}${col('B')}</div>`, `${isLk('eff') ? 'Verrouillé · ' : ''}A ${nb('A')} · B ${nb('B')}`);
}
function openTile(id) {
  const inf = state.info[id] || {}, g = E.groupOf(id, state), rf = (state.settings.restFixed || {})[id] || [], cs = ((state.settings.fixed || {})[id] || {}).code === 'CS';
  openModal(`<h3>Fonctionnaire ${esc(id)}</h3>
    <div class="row">
      <label class="f">Indicatif<input id="teId" value="${esc(id)}" autocapitalize="characters" autocomplete="off"></label>
      <label class="f">Groupe<select id="teG">${E.GROUPS.map(x => `<option ${x === g ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
      <label class="f">Rang<input type="number" id="teRk" min="1" max="${state.order[g].length}" value="${state.order[g].indexOf(id) + 1}"></label>
    </div>
    <div class="row">
      <label class="f" style="flex:2">Nom (facultatif)<input id="teNom" value="${esc(inf.nom || '')}" autocapitalize="characters" autocomplete="off"></label>
      <label class="f" style="flex:1">Entrée police<input id="teAnc" type="text" inputmode="numeric" maxlength="4" placeholder="Année" value="${entree(id) || ''}" autocomplete="off"></label>
    </div>${entree(id) ? `<p class="hint" style="margin-top:-4px">Ancienneté : ${ancTxt(id)}.</p>` : ''}
    ${inf.grade ? `<label class="f">Adresse e-mail (envoi au chef de poste depuis CIF 2.0)<input id="teMail" type="email" inputmode="email" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="prenom.nom@…" value="${esc(inf.mail || '')}"></label>
    <p class="hint" style="margin-top:-4px">Gardée chiffrée avec les données du service. Quand ce gradé tient CPM, ACPM, CPAM ou ACPAM, CIF 2.0 la met en destinataire.</p>` : ''}
    <div class="row">${FLAGS.map(([k, t, l]) => `<label class="mini"><input type="checkbox" class="teF" value="${k}" ${inf[k] ? 'checked' : ''}>${t} ${l}</label>`).join('')}</div>
    <label class="chk"><input type="checkbox" id="teCS" ${cs ? 'checked' : ''}> Chef de section (CS 09h–17h, hors rotation, repos = jours fixes ci-dessous ou mer. + jeu.)</label>
    <h3 class="sub">Jours de repos fixes</h3>
    <div class="row">${E.DAYS.map((n, d) => `<label class="mini"><input type="checkbox" class="teR" value="${d}" ${rf.includes(d) ? 'checked' : ''}>${n}</label>`).join('')}</div>
    <p class="hint">Ex. samedi + dimanche : ces jours sont toujours en repos à la génération (ils comptent dans les 2 repos minimum). Laisser vide = repos tirés normalement.</p>
    <p class="hint">Nouvel indicatif déjà pris : les deux fonctionnaires échangent leurs indicatifs. Planning, verrous, maladies, demandes et droits suivent la personne ; son téléphone bascule tout seul.</p>
    <h3 class="sub">Code personnel</h3><p class="hint">Gardé uniquement sur ses appareils. Code oublié : réinitialise-le, il en choisira un nouveau à sa prochaine ouverture.${(state.pinReset || {})[id] ? ` Dernière réinitialisation : ${fmtDT(state.pinReset[id])}.` : ''}</p>
    <div class="actions" style="justify-content:flex-start;margin-top:0"><button class="btn small danger" data-act="pinreset" data-id="${esc(id)}">Réinitialiser son code</button></div>
    <div class="actions"><button class="btn" data-act="close">${isLk('eff') ? 'Fermer' : 'Annuler'}</button>${isLk('eff') ? '' : `<button class="btn primary" data-act="tsave" data-id="${esc(id)}">Enregistrer</button>`}</div>`);
  if (isLk('eff')) {   // effectif verrouillé : fiche en lecture seule (la réinitialisation du code personnel reste possible)
    document.querySelectorAll('#sheet input, #sheet select').forEach(x => { x.disabled = true; });
    $('#sheet h3').insertAdjacentHTML('afterend', '<p class="hint" style="color:var(--warn)">Effectif verrouillé : lecture seule. Déverrouille le cadenas pour modifier.</p>');
  }
}
let delArm = null, delT;
// glisser-déposer des tuiles (souris : toute la tuile ; doigt : la poignée ⠿) — effectif, et priorité des vacations (dans son créneau)
(function () {
  let drag = null;
  const pageBody = () => $('#pageBody');
  document.addEventListener('pointerdown', e => {
    const t = e.target.closest('.tile'); if (!t || e.button > 0) return;
    if (isLk(t.closest('.vtiles') ? 'prio' : 'eff')) return;
    if (e.target.closest('button')) return;
    if (e.pointerType !== 'mouse' && !e.target.closest('.hd')) return;
    drag = { t, id: t.dataset.id, vac: t.closest('.vtiles'), x: e.clientX, y: e.clientY, on: false, pid: e.pointerId };
  });
  document.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.pid) return;
    if (!drag.on) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      const r = drag.t.getBoundingClientRect();
      drag.on = true; drag.dx = e.clientX - r.left; drag.dy = e.clientY - r.top;
      drag.ghost = drag.t.cloneNode(true); drag.ghost.classList.add('ghost'); drag.ghost.style.width = r.width + 'px';
      document.body.appendChild(drag.ghost);
      drag.ph = document.createElement('div'); drag.ph.className = 'tile ph'; drag.ph.style.height = r.height + 'px';
      drag.t.after(drag.ph); drag.t.classList.add('lift');
    }
    e.preventDefault();
    drag.ghost.style.left = (e.clientX - drag.dx) + 'px'; drag.ghost.style.top = (e.clientY - drag.dy) + 'px';
    const pb = pageBody(), br = pb.getBoundingClientRect();
    if (e.clientY < br.top + 50) pb.scrollTop -= 14; else if (e.clientY > br.bottom - 50) pb.scrollTop += 14;
    // colonne visée : celle sous le pointeur (ou la plus proche horizontalement) ; on ne bouge pas l'emplacement hors du tableau
    drag.ghost.style.display = 'none';
    const under = document.elementFromPoint(e.clientX, e.clientY);
    drag.ghost.style.display = '';
    const col = under && under.closest('.bcol');
    let box = drag.vac || (col ? col.querySelector('.tiles') : null);   // une vacation reste dans son créneau
    if (!box) {
      const boxes = [...document.querySelectorAll('.board .tiles')], hit = boxes.find(b => { const r = b.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right; });
      if (!hit) return;
      box = hit;
    }
    // emplacement = avant la première tuile dont le milieu est sous le pointeur (les interstices et l'emplacement lui-même ne renvoient plus en bas de liste)
    const tiles = [...box.querySelectorAll('.tile:not(.ph):not(.lift)')];
    // (marche en liste simple comme en grille à plusieurs colonnes : on lit les tuiles ligne par ligne)
    const multi = tiles.length > 1 && Math.abs(tiles[0].getBoundingClientRect().top - tiles[1].getBoundingClientRect().top) < 4;
    const next = tiles.find(t => { const r = t.getBoundingClientRect();
      return multi ? e.clientY < r.top || (e.clientY <= r.bottom && e.clientX < r.left + r.width / 2) : e.clientY < r.top + r.height / 2; });
    if (next) { if (drag.ph.nextElementSibling !== next) next.before(drag.ph); }
    else if (box.lastElementChild !== drag.ph) box.appendChild(drag.ph);
  }, { passive: false });
  const end = (e, cancel) => {
    if (!drag) return;
    const d = drag; drag = null;
    if (!d.on) return;
    if (cancel) { d.ghost.remove(); d.ph.remove(); d.t.classList.remove('lift'); return; }   // glissement interrompu : rien ne bouge
    d.ghost.remove(); d.t.classList.remove('lift');
    if (d.vac) {   // priorité des vacations : nouvel ordre du créneau, l'autre créneau ne bouge pas
      const list = [...d.vac.children].filter(x => x !== d.t).map(x => (x === d.ph ? d.id : x.dataset.id)).filter(Boolean);
      d.ph.remove();
      const sh = d.vac.dataset.sh, p = state.settings.priority, inSh = v => E.vacOf(state, v) && E.vacOf(state, v).shift === sh;
      const old = p.filter(inSh); if (old.join() === list.join()) return render();
      let k = 0; state.settings.priority = p.map(v => (inSh(v) ? list[k++] : v));
      const rk = list.indexOf(d.id) + 1;
      E.log(state, by(), 'Priorité vacations', `${d.id} → rang ${rk} (${sh === 'M' ? 'matin' : 'après-midi'})`);
      commit('Priorité des vacations'); render(); toast(`${d.id} : rang ${rk}`); return;
    }
    const box = d.ph.closest('.tiles'), g = box.dataset.g;
    const idx = [...box.children].filter(x => x !== d.t).indexOf(d.ph);
    d.ph.remove();
    const r = E.moveAgentTo(state, d.id, g, idx, by());
    if (!r.ok) return render();
    commit(r.moved ? `${d.id} → groupe ${g}` : `Priorité ${d.id}`); render();
    toast(r.moved ? `${d.id} passe dans le groupe ${g} — régénère les semaines à venir` : `${d.id} : rang ${idx + 1}`);
  };
  document.addEventListener('pointerup', e => end(e)); document.addEventListener('pointercancel', e => end(e, true));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && drag) end(e, true); });
})();

// ---------- Réglages ----------
function viewReglages() {
  const s = state.settings;
  let h = `<div class="card"><h2>Mon accès</h2><p class="hint">Connecté en tant que <b>${esc(session)}</b>.</p>
    <button class="btn" data-act="chgcode">Changer mon code</button></div>`;
  h += effectifBoard();

  // Retrait de vacations quand le service est trop chargé
  const drop = E.droppable(state);
  const allVacs = E.ALL_VACS.concat(state.extraVacs.map(x => x.id));
  h += fold('ret', `Retrait de vacations (service chargé)`, `
    <p class="hint"><b>Automatique</b> : si l'effectif ne suffit pas, ces vacations sont laissées en dernier et affichées « retirées » (pas comme un trou).</p>
    <div class="row">${allVacs.filter(v => E.vacOf(state, v) && E.vacOf(state, v).shift === 'A' || ['SR1', 'SR2', 'JE1', 'JE2'].includes(v) || drop.includes(v)).map(v => `<label class="mini"><input type="checkbox" class="dropCk" value="${v}" ${drop.includes(v) ? 'checked' : ''}>${v}</label>`).join('')}</div>
    <div class="actions"><button class="btn" data-act="savedrop">Enregistrer</button></div>
    <p class="hint" style="margin-top:12px"><b>Manuel</b> : retirer une vacation sur une période (elle n'est plus pourvue).</p>
    <ul class="list">${(state.removed || []).map((x, i) => `<li><span><b>${x.code}</b> retirée du ${dmy(x.from)} au ${dmy(x.to)}<br><small>par ${esc(x.by)}</small></span><button class="btn small danger" data-act="delrem" data-i="${i}">Rétablir</button></li>`).join('') || '<li><small>Aucun retrait.</small></li>'}</ul>
    <div class="row" style="margin-top:8px">
      <label class="f">Vacation<select id="rmCode">${allVacs.map(v => `<option ${v === 'SR3' ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label class="f">Du<input type="date" id="rmFrom" value="${ui.week}"></label>
      <label class="f">Au<input type="date" id="rmTo" value="${E.addDays(ui.week, 6)}"></label>
    </div>
    <div class="actions"><button class="btn primary" data-act="addrem">Retirer</button></div>`);

  // Droits particuliers : créneau imposé, vacation imposée
  const sl = s.shiftLock || {}, ids = E.allAgents(state);
  const allCodes = E.ALL_VACS.concat(state.extraVacs.map(x => x.id)).concat(Object.keys(E.OCC)).concat(['DISPO', 'DISPO2', 'R', 'RC', 'CA', 'AT']);
  h += fold('droits', `Droits particuliers`, `
    <p class="hint"><b>Créneau imposé</b> : l'agent travaille toujours l'après-midi (ou toujours le matin), quelle que soit la semaine de son groupe.</p>
    <ul class="list">${Object.keys(sl).map(id => `<li><span><b>${id}</b> · toujours ${sl[id] === 'A' ? "l'après-midi" : 'le matin'}</span>
      <button class="btn small danger" data-act="delshl" data-id="${esc(id)}">Retirer</button></li>`).join('') || '<li><small>Aucun.</small></li>'}</ul>
    <div class="row" style="margin-top:8px">
      <label class="f">Agent<select id="slId">${ids.filter(id => !sl[id]).map(id => `<option>${id}</option>`).join('')}</select></label>
      <label class="f">Créneau<select id="slSh"><option value="A">Toujours l'après-midi</option><option value="M">Toujours le matin</option></select></label>
    </div>
    <div class="actions"><button class="btn primary" data-act="addshl">Ajouter</button></div>
    <p class="hint" style="margin-top:14px"><b>Vacation imposée</b> : l'agent tient cette vacation sur la période, en gardant 2 jours de repos par semaine (ses repos fixes s'il en a, sinon deux jours qui se suivent et qui tournent chaque semaine ; un collègue tient la vacation ces jours-là).</p>
    <ul class="list">${(state.forces || []).map((f, i) => `<li><span><b>${f.id}</b> · <span class="pill ${catClass(f.code)}">${esc(codeLabel(f.code))}</span> du ${dmy(f.from)} au ${dmy(f.to)}<br><small>par ${esc(f.by)}</small></span>
      <button class="btn small danger" data-act="delforce" data-i="${i}">Retirer</button></li>`).join('') || '<li><small>Aucune.</small></li>'}</ul>
    <div class="row" style="margin-top:8px">
      <label class="f">Agent<select id="fcId">${ids.map(id => `<option>${id}</option>`).join('')}</select></label>
      <label class="f">Vacation<select id="fcCode">${allCodes.map(c => `<option value="${c}">${c}${E.vacOf(state, c) ? ' · ' + esc(E.vacOf(state, c).label) : ''}</option>`).join('')}</select></label>
    </div>
    <div class="row">
      <label class="f">Du<input type="date" id="fcFrom" value="${ui.week}"></label>
      <label class="f">Au<input type="date" id="fcTo" value="${E.addDays(ui.week, 6)}"></label>
    </div>
    <div class="actions"><button class="btn primary" data-act="addforce">Imposer</button></div>
    <p class="hint">Régénère les semaines concernées après une modification.</p>`);

  // Repos fixes : jours de repos garantis chaque semaine, posés avant la génération
  const rfx = s.restFixed || {};
  h += fold('rf', 'Repos fixes', `<p class="hint">Jours de repos garantis chaque semaine (ex. A18 : mardi et jeudi), posés avant la génération. Valable pour les agents comme pour les gradés. Aussi réglable en touchant l'indicatif dans « Effectif et priorité ».</p>
    <ul class="list">${Object.keys(rfx).map(id => `<li><span><b>${id}</b> · ${rfx[id].map(d => E.DAYS[d]).join(', ')}</span><button class="btn small danger" data-act="delrf" data-id="${esc(id)}">Retirer</button></li>`).join('') || '<li><small>Aucun.</small></li>'}</ul>
    <div class="row" style="margin-top:8px"><label class="f">Fonctionnaire<select id="rfId">${E.allAgents(state).filter(id => !rfx[id]).map(id => `<option>${id}</option>`).join('')}</select></label></div>
    <div class="row">${E.DAYS.map((n, d) => `<label class="mini"><input type="checkbox" class="rfDay" value="${d}">${n}</label>`).join('')}</div>
    <div class="actions"><button class="btn primary" data-act="addrf">Ajouter</button></div>`, Object.keys(rfx).length);

  h += trustCard();

  const fixed = s.fixed || {};
  const fdays = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  h += fold('hors', `Hors rotation (horaire fixe)`, `
    <p class="hint">Ces agents ne sont pas dans le tirage général : même horaire chaque semaine, repos les jours indiqués. Régénère la semaine après une modification.</p>
    <ul class="list">${Object.keys(fixed).map(id => { const f = fixed[id]; return `<li><span><b>${id}</b> · ${esc(f.code || 'CS')} ${f.start}–${f.end}
      <br><small>Repos : ${(f.off || []).map(d => fdays[d]).join(', ') || 'aucun'}</small></span>
      <button class="btn small danger" data-act="delfixed" data-id="${esc(id)}">Retirer</button></li>`; }).join('') || '<li><small>Aucun.</small></li>'}</ul>
    <div class="row" style="margin-top:8px">
      <label class="f">Agent<select id="fxId">${E.allAgents(state).filter(id => !fixed[id]).map(id => `<option>${id}</option>`).join('')}</select></label>
      <label class="f">Code<input id="fxCode" value="CS" autocapitalize="characters"></label>
    </div>
    <div class="row">
      <label class="f">Début<input type="time" id="fxStart" value="09:00"></label>
      <label class="f">Fin<input type="time" id="fxEnd" value="17:00"></label>
    </div>
    <div class="row">${fdays.map((n, d) => `<label class="mini"><input type="checkbox" class="fxOff" value="${d}" ${d === 2 || d === 3 ? 'checked' : ''}>${n}</label>`).join('')}<span class="hint">= jours de repos</span></div>
    <div class="actions"><button class="btn primary" data-act="addfixed">Ajouter</button></div>`);

  h += fold('cycle', `Cycle et règles`, `
    <div class="row">
      <label class="f">Lundi où le groupe A est du matin<input type="date" id="stCycle" value="${s.cycleStart}"></label>
      <label class="f">Repos minimum / semaine<input type="number" min="0" max="5" id="stRest" value="${s.restDays}"></label>
    </div>
    <p class="hint">Chaque jour et pour chaque créneau : 1 DISPO et 1 DISPO2. Tous les autres sont en repos (au moins le minimum ci-dessus, davantage si l'effectif le permet).</p>
    <div class="row">
      <label class="f">Poids de l'ancienneté<select id="stJitter">
        ${[[0, 'Stricte'], [0.08, 'Forte'], [0.15, 'Légère'], [0.35, 'Faible'], [1, 'Aucune (tirage)']].map(([v, l]) =>
          `<option value="${v}" ${+s.jitter === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="f">Bonus gradé (places)<input type="number" min="0" max="60" id="stBoost" value="${s.gradeBoost}"></label>
    </div>
    <div class="row">
      <label class="f">Filles minimum dans les PS (par créneau)<input type="number" min="0" max="4" id="stFem" value="${s.minFemPS != null ? s.minFemPS : 1}"></label>
      <label class="f">Jours travaillés par gradé / semaine<input type="number" min="1" max="6" step="0.5" id="stGDays" value="${s.gradeDays != null ? s.gradeDays : 4}"></label>
    </div>
    <div class="row">
      <label class="f">Repos minimum entre deux vacations (heures)<input type="number" min="0" max="16" step="0.5" id="stMinRest" value="${s.minRestH != null ? s.minRestH : 9}"></label>
    </div>
    <p class="hint">Repos minimum : temps entre la fin d'une vacation et le début de la suivante (le « petit saut » 21h45 → 5h00 ne laisse que 7h15). 9 h par défaut, ce qui laisse passer le changement normal de semaine 20h00 → 5h00. Respecté à la génération, par « Compléter », les services d'urgence et les échanges.</p>
    <p class="hint">Filles : au moins ce nombre dans les 4 PS du matin et dans les 4 PS de l'après-midi, chaque jour quand l'effectif le permet (jamais deux dans le même PS). Gradés : les jours en plus de CPM / CPAM, PS1 et PS4, ils tiennent un PS2 / PS3.</p>
    <div class="actions"><button class="btn primary" data-act="savesettings">Enregistrer</button></div>`);

  let pv = '';
  for (const [sh, titre] of [['M', 'matin'], ['A', 'après-midi']]) {
    const list = s.priority.filter(v => E.vacOf(state, v) && E.vacOf(state, v).shift === sh);
    pv += `<h3 class="sub">${titre === 'matin' ? 'Matin' : 'Après-midi'}</h3>
      <div class="tiles vtiles" data-sh="${sh}">${list.map((v, i) => `<div class="tile vt" data-id="${v}"><span class="hd" aria-label="Déplacer">⠿</span><span class="rk">${i + 1}</span>
        <b class="vcode ${catClass(v)}">${v}</b><small class="vlab">${esc(vacLabel(v))}</small></div>`).join('')}</div>`;
  }
  h += fold('prio', 'Priorité des vacations', `${lkBtn('prio')}<p class="hint">1 = la plus recherchée du créneau. Les plus anciens sont servis en premier. Les gradés prennent CPM / CPAM (s'ils sont habilités) puis un PS chacun dans cet ordre ; les agents complètent les équipages et le reste. <b>Glisse une vacation</b> par sa poignée ⠿ (ou toute la ligne à la souris) pour la classer dans son créneau.</p><div class="vboard ${isLk('prio') ? 'is-locked' : ''}">${pv.replace(/<h3 class="sub">/g, '</div><div class="vcol"><h3 class="sub">').replace(/^<\/div>/, '')}</div></div>`, isLk('prio') ? 'Verrouillé' : '');

  h += fold('partage', `Accès aux données`, `
    <p class="hint">Les données partagées sont dans un dépôt GitHub <b>privé</b> (SERVICE2.0-data), chiffrées avec le code maître. Chaque téléphone a besoin du jeton d'accès : un gradé l'affiche en QR code, l'agent le scanne devant lui. Le QR est chiffré avec le code maître : sans ce code, une photo du QR ne sert à rien. Ne le publie jamais (page de téléchargement, messagerie…).</p>
    <p class="hint">Pour faire scanner un agent : menu ☰ → <b>QR code d'accès</b>, en haut du menu.</p>
    ${isAdmin() ? `<h3 class="sub">Jeton GitHub (administrateur)</h3>
    <p class="hint">Jeton « fine-grained » limité au seul dépôt SERVICE2.0-data, droit « Contents : Read and write ». En cas de départ ou de téléphone perdu : crée un nouveau jeton, enregistre-le ici, supprime l'ancien sur GitHub, puis fais rescanner le QR à tous.</p>
    <label class="f">Jeton GitHub<input type="password" id="tkIn" value="" autocomplete="off" placeholder="${Sync.token ? 'jeton enregistré (laisser vide pour le garder)' : 'github_pat_…'}"></label>
    <div class="actions">${Sync.token ? '<button class="btn danger" data-act="tkdel">Retirer de ce téléphone</button>' : ''}<button class="btn primary" data-act="tksave">Enregistrer et tester</button></div>${window.TKEXP ? TKEXP.html() : ''}` : ''}`, isAdmin() && window.TKEXP ? TKEXP.badge() : '');

  if (isAdmin()) {
    h += fold('admin', `Accès gradés`, `<ul class="list">${state.users.map((u, i) => `<li><span><b>${esc(u.login)}</b> — ${esc(u.name)}
        <br><small>${u.role === 'admin' ? 'Administrateur' : 'Gradé'} · code personnel gardé sur ses appareils</small></span>
        <span><button class="btn small" data-act="gactgen" data-l="${esc(u.login)}">Activer un téléphone</button><button class="btn small" data-act="resetcode" data-i="${i}">Réinit. code</button>
        ${u.login !== session ? `<button class="btn small danger" data-act="deluser" data-i="${i}">Suppr.</button>` : ''}</span></li>`).join('')}</ul>
      <div class="row" style="margin-top:8px">
        <label class="f">Nom d'accès<input id="nuLogin" autocapitalize="characters"></label>
        <label class="f">Nom affiché<input id="nuName"></label>
        <label class="f">Rôle<select id="nuRole"><option value="grade">Gradé</option><option value="admin">Administrateur</option></select></label>
      </div><div class="actions"><button class="btn primary" data-act="adduser">Ajouter</button></div>`);
  }

  h += fold('sauv', `Sauvegarde`, `
    <div class="row"><button class="btn" data-act="export">Exporter (.json)</button>
    <label class="btn">Importer…<input type="file" accept=".json,application/json" id="importFile" hidden></label>
    ${isAdmin() ? '<button class="btn danger" data-act="reset">Tout réinitialiser</button>' : ''}</div>`);
  return h;
}

// ---------- Services d'urgence et CHPG (outil gradés) ----------
function viewUrgence() {
  const today = E.todayISO();
  const list = (state.urgents || []).map((u, i) => Object.assign({ i }, u));
  const staffed = u => { const out = [], end = E.uEnd(u); for (let d = u.from < today && !u.to ? today : u.from; d <= end && out.length < 7; d = E.addDays(d, 1)) {
    const W = E.mondayOf(d), wk = state.weeks[W]; const k = Math.round((E.parse(d) - E.parse(W)) / 864e5);
    const need = u.nA != null ? (+u.nA || 0) + (+u.nG || 0) : u.n;
    out.push(`${dm(d)} : ${wk ? E.whoAll(wk, u.code, k).length + '/' + need : 'non publié'}`); } return out.join(' · '); };
  let h = `<div class="card"><h2>Nouveau service</h2>
    <label class="f">Type<select id="ugType" data-act="urgtype">
      <option value="X">Mission express (match, événement…)</option>
      <option value="CHPG">CHPG — transfèrement hôpital (matin 05h–13h + après-midi 13h–20h)</option></select></label>
    <div id="ugCustom">
      <label class="f">Nom de la vacation<input id="ugCode" placeholder="ex. SOFootbal" maxlength="14"></label>
      <div class="row">
        <label class="f">Début<input type="time" id="ugStart" value="18:00"></label>
        <label class="f">Fin<input type="time" id="ugEnd" value="23:30"></label>
      </div>
      <div class="row">
        <label class="f">Agents<input type="number" id="ugNA" min="0" max="60" value="10"></label>
        <label class="f">Gradés<input type="number" id="ugNG" min="0" max="20" value="0"></label>
      </div>
      <label class="f">Pris parmi<select id="ugPool"><option value="*">Tous les fonctionnaires en repos</option><option value="M">Le groupe du matin</option><option value="A">Le groupe de l'après-midi</option></select></label>
      <label class="chk"><input type="checkbox" id="ugPlan"> Prévu au planning (service d'ordre connu à l'avance, ex. SOMAT)</label>
      <p class="hint">Coché : la génération le compte comme un jour de travail normal (les fonctionnaires y vont à la place d'une vacation, pas sur un repos) ; « Tous » est partagé entre le matin et l'après-midi. Régénère la semaine si elle est déjà faite.</p>
    </div>
    <div id="ugChpg" hidden>
      <label class="f">Agents par créneau (matin et après-midi)<input type="number" id="ugN" min="1" max="10" value="1"></label>
    </div>
    <label class="f"><span id="ugFromL">Le</span><input type="date" id="ugFrom" value="${today}"></label>
    <button class="btn primary wide" data-act="addurg">Créer et affecter</button>
    <p class="hint">Sont affectés les fonctionnaires en repos ce jour-là, en commençant par ceux qui ont le plus de repos dans la semaine (verrous, horaires fixes et maladies respectés). CHPG : agents uniquement, chaque jour jusqu'à ce qu'un gradé le termine. Le service est réappliqué à chaque génération.</p></div>`;
  const cur = list.filter(u => E.uEnd(u) >= today), past = list.filter(u => E.uEnd(u) < today).slice(-10);
  const isChpg = u => !!E.OCC[u.code];
  const who = u => u.nA != null ? `${u.nA} agent(s)${+u.nG ? ' + ' + u.nG + ' gradé(s)' : ''}` : `${u.n}/jour`;
  const when = u => u.from === u.to ? 'le ' + dmy(u.from) : u.to ? `du ${dmy(u.from)} au ${dmy(u.to)}` : `depuis le ${dmy(u.from)} — <b>en cours</b>`;
  const li = u => `<li class="rq"><span><b>${esc(u.name || u.code)}</b> · ${u.start}–${u.end} · ${who(u)}${u.plan ? ' · prévu au planning' : ''}<br><small>${when(u)} — par ${esc(u.by || '')}</small><br><small>${staffed(u)}</small>
    ${isChpg(u) && E.uEnd(u) >= today ? `<span class="row" style="margin:6px 0 0"><input type="date" id="ugEndD${u.i}" value="${u.to || today}" style="width:auto;padding:6px"><button class="btn small" data-act="endurg" data-i="${u.i}">Terminer</button></span>` : ''}</span>
    <span class="rqb"><button class="btn small" data-act="restaff" data-i="${u.i}">Compléter</button><button class="btn small danger" data-act="delurg" data-i="${u.i}">Suppr.</button></span></li>`;
  h += `<div class="card"><h2>En cours et à venir (${cur.length})</h2><ul class="list">${cur.map(li).join('') || '<li><small>Aucun.</small></li>'}</ul></div>`;
  if (past.length) h += `<div class="card"><h2>Passés</h2><ul class="list">${past.map(li).join('')}</ul></div>`;
  return h;
}

// ---------- Maladies (outil gradés) ----------
function viewMaladie() {
  const today = E.todayISO(), ids = E.allAgents(state);
  const list = (state.sick || []).map((x, i) => Object.assign({ i }, x)).filter(x => x.code !== 'CA');
  const cur = list.filter(x => !x.to || x.to >= today).sort((a, b) => a.from.localeCompare(b.from));
  const past = list.filter(x => x.to && x.to < today).sort((a, b) => b.to.localeCompare(a.to)).slice(0, 20);
  const span = x => `du ${dmy(x.from)} ${x.to ? 'au ' + dmy(x.to) : '— <b>fin indéterminée</b>'}`;
  let h = `<div class="card"><h2>Nouvel arrêt maladie</h2>
    <label class="f">Type<select id="skType"><option value="M">Maladie (M)</option><option value="AT">Accident du travail (AT)</option></select></label>
    <label class="f">Fonctionnaire<select id="skId">${ids.map(id => `<option>${id}</option>`).join('')}</select></label>
    <div class="row">
      <label class="f">Début<input type="date" id="skFrom" value="${today}"></label>
      <label class="f">Fin<input type="date" id="skTo" value="${today}"></label>
    </div>
    <label class="chk"><input type="checkbox" id="skOpen"> Indéterminé (en maladie toutes les semaines jusqu'à ce qu'une fin soit saisie)</label>
    <button class="btn primary wide" data-act="addsick">Enregistrer</button>
    <p class="hint">Les jours concernés passent en M dans les semaines déjà générées et dans toutes celles qui seront générées. Une vacation libérée s'affiche avec « ! » (à pourvoir).</p></div>`;
  h += `<div class="card"><h2>En cours et à venir (${cur.length})</h2><ul class="list">${cur.map(x => `<li class="rq"><span><b>${x.id}</b> · <span class="pill v-${x.code || 'M'}">${x.code || 'M'}</span> ${span(x)}<br><small>Saisi par ${esc(x.by)} le ${fmtDT(x.at)}</small>
      <span class="row" style="margin:6px 0 0"><input type="date" id="skEnd${x.i}" value="${x.to || today}" style="width:auto;padding:6px"><button class="btn small" data-act="sickend" data-i="${x.i}">${x.to ? 'Changer la fin' : 'Fixer la fin'}</button></span></span>
      <button class="btn small danger" data-act="sickdel" data-i="${x.i}">Suppr.</button></li>`).join('') || '<li><small>Aucun arrêt en cours.</small></li>'}</ul></div>`;
  if (past.length) h += `<div class="card"><h2>Terminés</h2><ul class="list">${past.map(x => `<li><span><b>${x.id}</b> ${span(x)}</span><button class="btn small danger" data-act="sickdel" data-i="${x.i}">Suppr.</button></li>`).join('')}</ul></div>`;
  return h;
}

// ---------- Congés annuels (outil gradés) ----------
function viewConges() {
  const today = E.todayISO(), ids = E.allAgents(state), y = today.slice(0, 4);
  const list = (state.sick || []).map((x, i) => Object.assign({ i }, x)).filter(x => x.code === 'CA');
  const cur = list.filter(x => x.to >= today).sort((a, b) => a.from.localeCompare(b.from));
  const past = list.filter(x => x.to < today).sort((a, b) => b.to.localeCompare(a.to)).slice(0, 20);
  const nDays = x => Math.round((E.parse(x.to) - E.parse(x.from)) / 864e5) + 1;
  const span = x => `du ${dmy(x.from)} au ${dmy(x.to)} · ${nDays(x)} j`;
  const rest = id => { const b = E.balance(state, id, y); return `<small${b.ca < 0 ? ' style="color:var(--danger)"' : ''}>${b.ca} CA restant(s) en ${y}</small>`; };
  let h = `<div class="card"><h2>Poser des congés</h2>
    <div id="caIds"><label class="f">Fonctionnaire<span class="carow"><select class="caSel">${ids.map(id => `<option>${id}</option>`).join('')}</select></span></label></div>
    <button class="tb blue caplus" data-act="caplus">＋ Autre fonctionnaire sur la même période</button>
    <div class="row">
      <label class="f">Du<input type="date" id="caFrom" value="${today}"></label>
      <label class="f">Au<input type="date" id="caTo" value="${today}"></label>
    </div>
    <label class="f">Motif (facultatif)<input id="caMotif" maxlength="80" placeholder="ex. vacances d'été"></label>
    <button class="btn primary wide" data-act="addca">Enregistrer</button>
    <p class="hint">Les jours passent en CA dans les semaines déjà générées et dans celles qui le seront (verrous respectés). Ils sont décomptés du droit annuel (colonne CA · RC de « Par agent »). Une vacation libérée s'affiche avec « ! » (à pourvoir).</p>
    <p class="hint">Pour prolonger les congés, l'appli colle si possible le samedi + dimanche d'avant et le lundi + mardi d'après : en RC s'il reste du crédit RC, sinon en repos, et seulement si l'effectif du jour le permet (appliqué à la génération des semaines).</p></div>`;
  h += `<div class="card"><h2>En cours et à venir (${cur.length})</h2><ul class="list">${cur.map(x => `<li class="rq"><span><b>${x.id}</b> · <span class="pill v-CA">CA</span> ${span(x)}${x.motif ? `<br><small>${esc(x.motif)}</small>` : ''}<br>${rest(x.id)}<br><small>Saisi par ${esc(x.by)} le ${fmtDT(x.at)}</small>
      <span class="row" style="margin:6px 0 0"><input type="date" id="caEnd${x.i}" value="${x.to}" style="width:auto;padding:6px"><button class="btn small" data-act="caend" data-i="${x.i}">Changer la fin</button></span></span>
      <button class="btn small danger" data-act="cadel" data-i="${x.i}">Suppr.</button></li>`).join('') || '<li><small>Aucun congé posé.</small></li>'}</ul></div>`;
  if (past.length) h += `<div class="card"><h2>Passés</h2><ul class="list">${past.map(x => `<li><span><b>${x.id}</b> ${span(x)}</span><button class="btn small danger" data-act="cadel" data-i="${x.i}">Suppr.</button></li>`).join('')}</ul></div>`;
  return h;
}

// ---------- Agents de confiance : légère priorité en PS à la génération (liste vide = aucun effet) ----------
const trustList = () => (state.settings.trusted || []).filter(id => E.allAgents(state).includes(id));
function trustCard() {
  const t = trustList(), rank = id => { const gr = E.groupOf(id, state), o = state.order[gr].filter(x => !(state.info[x] || {}).grade); return `${gr} · ${o.indexOf(id) + 1}e`; };
  const free = E.allAgents(state).filter(id => !(state.info[id] || {}).grade && !t.includes(id));
  return fold('trust', 'Agents de confiance', `<p class="hint">Légère priorité en PS à la génération, pour valoriser un fonctionnaire loin dans le tableau mais intéressé (environ comme s'il remontait d'un tiers du classement). Liste vide : aucun effet. Régénère les semaines à venir après une modification.</p>
    <ul class="list">${t.map(id => `<li><span><b>${esc(id)}</b> · <small>groupe ${rank(id)}</small></span><button class="btn small danger" data-act="deltrust" data-id="${esc(id)}">Retirer</button></li>`).join('') || '<li><small>Aucun.</small></li>'}</ul>
    <div class="row" style="margin-top:8px"><label class="f">Fonctionnaire<select id="trustId">${free.map(id => `<option>${id}</option>`).join('')}</select></label></div>
    <div class="actions"><button class="btn primary" data-act="addtrust">Ajouter</button></div>`, t.length);
}

// ---------- Vacations ajoutées (menu ☰ → Gestion) ----------
// Renfort ou événement ponctuel, ou vacation activée par l'état-major (ex. PS15 : PS à deux agents, l'après-midi, 12h–19h).
// Un « PS » suit toutes les règles des PS (jamais deux gradés, deux filles ou deux juniors ; rotation ; filles dans les PS du créneau).
const NO_END = '2099-12-31';
function viewVacProv() {
  const today = E.todayISO();
  const cur = state.extraVacs.filter(x => x.to >= today), old = state.extraVacs.filter(x => x.to < today);
  const li = x => `<li><span><b>${esc(x.id)}</b> · ${x.ps ? 'PS, 2 agents' : '1 agent'} · ${x.start}–${x.end} · ${x.shift === 'M' ? 'groupe du matin' : "groupe de l'après-midi"}${x.cp ? ' · CP' : ''}
      <br><small>${x.to >= NO_END ? `depuis le ${dmy(x.from)}, sans date de fin` : `du ${dmy(x.from)} au ${dmy(x.to)}`} — créée par ${esc(x.by)}</small></span>
      <span class="row" style="margin:0;flex-wrap:nowrap">${x.to >= today && x.from < today ? `<button class="btn small" data-act="endextra" data-v="${esc(x.id)}">Arrêter</button>` : ''}<button class="btn small danger" data-act="delextra" data-v="${esc(x.id)}">Suppr.</button></span></li>`;
  return `<div class="card"><h2>Vacations en cours et à venir</h2>
    <ul class="list">${cur.map(li).join('') || '<li><small>Aucune.</small></li>'}</ul>
    ${old.length ? archD('xvold', `Terminées (${old.length})`, `<ul class="list">${old.map(li).join('')}</ul>`) : ''}</div>
  <div class="card"><h2>Ajouter une vacation</h2>
    <p class="hint">Renfort, événement, ou vacation activée par l'état-major. Elle est pourvue à la prochaine génération : pense à régénérer les semaines concernées.</p>
    <div class="row">
      <label class="f">Code<input id="xvId" placeholder="ex. PS15" autocapitalize="characters"></label>
      <label class="f">Type<select id="xvType"><option value="ps">PS : équipage de 2 agents</option><option value="1">Vacation à 1 agent</option></select></label>
    </div>
    <div class="row">
      <label class="f">Groupe<select id="xvShift"><option value="A">Groupe de l'après-midi</option><option value="M">Groupe du matin</option></select></label>
    </div>
    <div class="row">
      <label class="f">Début<input type="time" id="xvStart" value="12:00"></label>
      <label class="f">Fin<input type="time" id="xvEnd" value="19:00"></label>
    </div>
    <div class="row">
      <label class="f">Du<input type="date" id="xvFrom" value="${ui.week}"></label>
      <label class="f">Au<input type="date" id="xvTo" value="${E.addDays(ui.week, 6)}"></label>
    </div>
    <label class="chk"><input type="checkbox" id="xvOpen"> Sans date de fin (jusqu'à ce qu'on l'arrête)</label>
    <label class="chk"><input type="checkbox" id="xvCp"> Réservée aux habilités CP (vacation à 1 agent)</label>
    <p class="hint">Un PS suit les règles des PS : jamais deux gradés, deux filles ou deux juniors, rotation des PS, filles dans les PS du créneau. Il est placé juste après les PS du même créneau dans « Priorité des vacations » (Réglages), où tu peux le déplacer.</p>
    <div class="actions"><button class="btn primary" data-act="addextra">Ajouter</button></div></div>`;
}
PAGE_TITLES.vacprov = 'Vacations de renfort';
GRADE_PAGES.push('vacprov');
HOOKS.drawerGestion.unshift(go => go('vacprov', 'plus', 'Vacations de renfort', state.extraVacs.filter(x => x.to >= E.todayISO()).length || ''));

Object.assign(PAGES, { conges: viewConges, urgence: viewUrgence, maladie: viewMaladie, reglages: viewReglages, demandes: viewDemandes, vacprov: viewVacProv });
Object.assign(ACTIONS, {
  tedit(el) { openTile(el.dataset.id); },
  addrf() {
    const id = $('#rfId').value, days = [...document.querySelectorAll('.rfDay:checked')].map(c => +c.value);
    if (!id) return; if (!days.length) return toast('Coche au moins un jour');
    state.settings.restFixed = Object.assign({}, state.settings.restFixed, { [id]: days });
    E.log(state, by(), 'Repos fixes', `${id} : ${days.map(d => E.DAYS[d]).join(', ')}`);
    commit(`Repos fixes ${id}`); render(); toast(`${id} : repos ${days.map(d => E.DAYS[d]).join(' + ')} — régénère les semaines à venir`);
  },
  delrf(el) {
    const id = el.dataset.id; state.settings.restFixed = Object.assign({}, state.settings.restFixed); delete state.settings.restFixed[id];
    E.log(state, by(), 'Repos fixes', `${id} : retirés`); commit(`Repos fixes ${id} retirés`); render();
  },
  lktog(el) {
    const k = el.dataset.k, key = k === 'prio' ? 'lockPrio' : 'lockEff', on = isLk(k), what = k === 'prio' ? 'la priorité des vacations' : 'l\'effectif et le classement';
    if (on && !confirm(`Déverrouiller ${what} ? Les modifications redeviennent possibles pour tous les gradés.`)) return;
    state.settings = Object.assign({}, state.settings, { [key]: !on });
    E.log(state, by(), 'Verrou', `${on ? 'Déverrouillage' : 'Verrouillage'} de ${what}`);
    commit(`${on ? 'Déverrouillage' : 'Verrouillage'} : ${what}`); render(); toast(on ? 'Déverrouillé' : 'Verrouillé');
  },
  tadd(el) {
    if (lkStop('eff')) return;
    const g = el.dataset.g, inp = $('#nw' + g), id = normId(inp.value);
    if (!id) { inp.focus(); return toast('Saisis l\'indicatif à créer'); }
    const y = yearOk($('#ny' + g) && $('#ny' + g).value);
    if (y < 0) return toast(`Année d'entrée : 4 chiffres, entre ${ANC_MIN} et ${curYear()}`);
    const r = E.addAgent(state, id, { group: g }, by());
    if (!r.ok) return toast(r.msg);
    if (y) { state.info[r.id].entree = y; E.log(state, by(), 'Ancienneté', `${r.id} : entré en ${y}`); }
    commit(`Création ${r.id}`); render(); toast(`${r.id} créé dans le groupe ${g}${y ? ` (entré en ${y})` : ''} — touche-le pour ses cases (★, CP, F…)`);
  },
  tdel(el) {
    if (lkStop('eff')) return;
    const id = el.dataset.id;
    if (session && normId(session) === id) return toast('Tu ne peux pas supprimer ton propre indicatif');
    clearTimeout(delT);
    if (delArm !== id) {
      document.querySelectorAll('.tile.arm').forEach(t => { t.classList.remove('arm'); t.querySelector('.tx').textContent = '✕'; });
      delArm = id; el.closest('.tile').classList.add('arm'); el.textContent = 'Supprimer ?';
      delT = setTimeout(() => { delArm = null; render(); }, 3500);
      return;
    }
    delArm = null;
    const r = E.delAgent(state, id, by());
    if (!r.ok) return toast(r.msg);
    commit(`Suppression ${id}`); render(); toast(r.freed.length ? `${id} supprimé — ${r.freed.length} poste(s) à pourvoir` : `${id} supprimé`);
  },
  tsave(el) {
    if (lkStop('eff')) return;
    let id = el.dataset.id;
    const nid = normId($('#teId').value), g = $('#teG').value, msgs = [];
    if (!nid) return toast('Indicatif vide');
    if (nid !== id) {
      const swap = E.allAgents(state).includes(nid);
      const r = E.swapIds(state, id, nid, by());
      if (!r.ok) return toast(r.msg);
      if (state.pins) { const pa = state.pins[id], pb = state.pins[nid]; delete state.pins[id]; delete state.pins[nid]; if (pa) state.pins[nid] = pa; if (pb) state.pins[id] = pb; }   // le code suit la personne
      if (session && [id, nid].includes(normId(session))) { session = normId(session) === id ? nid : id; ssSet(SS_KEY, session); }
      msgs.push(swap ? `${id} ⇄ ${nid}` : `${id} → ${nid}`); id = nid;
    }
    const inf = state.info[id];
    // v2.2.4 : nom du fonctionnaire, affiché « A1 - NOM » (suit la personne en cas de changement d'indicatif)
    const nom = $('#teNom').value.trim().replace(/\s+/g, ' ').toUpperCase();
    if (nom !== (inf.nom || '')) { if (nom) inf.nom = nom; else delete inf.nom; E.log(state, by(), 'Effectif', `${id} : nom ${nom ? '« ' + nom + ' »' : 'retiré'}`); msgs.push(nom ? `${id} - ${nom}` : `${id} : nom retiré`); }
    // v2.8.5 : adresse e-mail des gradés (destinataire de l'envoi au chef de poste dans CIF 2.0) ; jamais écrite dans l'historique
    if ($('#teMail')) { const ml = $('#teMail').value.trim().toLowerCase();
      if (ml && !/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[a-z]{2,}$/.test(ml)) msgs.push('adresse e-mail ignorée (format incorrect)');
      else if (ml !== (inf.mail || '')) { if (ml) inf.mail = ml; else delete inf.mail; E.log(state, by(), 'Effectif', `${id} : adresse e-mail ${ml ? 'enregistrée' : 'retirée'}`); msgs.push(ml ? 'adresse e-mail enregistrée' : 'adresse e-mail retirée'); } }
    // v2.6.3 : année d'entrée dans la police
    const ay = yearOk($('#teAnc').value), oldY = entree(id);
    if (ay >= 0 && ay !== oldY) { if (ay) inf.entree = ay; else delete inf.entree; E.log(state, by(), 'Ancienneté', `${id} : ${ay ? 'entré en ' + ay : 'année retirée'}`); msgs.push(ay ? `entré en ${ay}` : 'année d\'entrée retirée'); }
    else if (ay < 0) msgs.push('année d\'entrée ignorée (4 chiffres attendus)');
    document.querySelectorAll('.teF').forEach(c => { inf[c.value] = c.checked; });
    if (!inf.grade) inf.chef = false;
    if (/^JR/.test(id)) inf.jr = true;
    const fx = state.settings.fixed = Object.assign({}, state.settings.fixed), wasCS = (fx[id] || {}).code === 'CS', isCS = $('#teCS').checked;
    if (isCS !== wasCS) {
      const off = [...document.querySelectorAll('.teR:checked')].map(c => +c.value);
      if (isCS) fx[id] = { code: 'CS', start: '09:00', end: '17:00', off: off.length ? off : [2, 3] }; else delete fx[id];
      E.log(state, by(), 'Chef de section', `${id} : ${isCS ? 'nommé chef de section' : 'remis dans la rotation'}`); msgs.push(isCS ? `${id} chef de section — régénère les semaines à venir` : `${id} remis dans la rotation`);
    }
    const rf = [...document.querySelectorAll('.teR:checked')].map(c => +c.value), sR = state.settings;
    const oldRf = ((sR.restFixed || {})[id] || []).join(',');
    sR.restFixed = Object.assign({}, sR.restFixed);
    if (rf.length) sR.restFixed[id] = rf; else delete sR.restFixed[id];
    if (rf.join(',') !== oldRf) { E.log(state, by(), 'Repos fixes', `${id} : ${rf.map(d => E.DAYS[d]).join(', ') || 'aucun'}`); msgs.push(`repos fixes ${rf.map(d => E.DAYS[d]).join('-') || 'retirés'} — régénère les semaines à venir`); }
    const rk = Math.max(1, Math.round(+$('#teRk').value || 1)) - 1;
    if (g !== E.groupOf(id, state)) { E.moveAgentTo(state, id, g, Math.min(rk, state.order[g].length), by()); msgs.push(`groupe ${g} (rang ${Math.min(rk, state.order[g].length) + 1}) — régénère les semaines à venir`); }
    else if (rk !== state.order[g].indexOf(id)) { E.moveAgentTo(state, id, g, rk, by()); msgs.push(`rang ${Math.min(rk + 1, state.order[g].length)}`); }
    E.ensureAgents(state);
    E.log(state, by(), 'Effectif', `${id} : ${FLAGS.filter(([k]) => inf[k]).map(([, t]) => t).join(' ') || 'agent'}`);
    commit(`Fonctionnaire ${id}`); closeModal(); render(); toast(msgs.length ? msgs.join(' · ') : `${id} enregistré`);
  },
  addlock() {
    const id = $('#dqId').value, code = $('#dqCode').value, motif = $('#dqMotif').value.trim();
    let from = $('#dqFrom').value, to = $('#dqTo').value;
    if (!from || !to) return toast('Dates manquantes');
    if (to < from) [from, to] = [to, from];
    let n = 0; const errs = [];
    for (let date = from; date <= to && n < 62; date = E.addDays(date, 1)) {
      E.setLock(state, id, date, code, motif, by()); n++;
      const W = E.mondayOf(date);
      if (state.weeks[W]) {
        const r = E.setCell(state, W, id, (E.parse(date) - E.parse(W)) / 864e5, code, by());
        if (!r.ok) errs.push(r.msg);
      }
    }
    commit(`Demande ${id} ${code} du ${from} au ${to}`); render();
    toast(errs.length ? `${n} jour(s) verrouillé(s) — attention : ${errs[0]}` : `${n} jour(s) verrouillé(s) pour ${id}`);
  },
  unlock(el) { const [id, date] = el.dataset.k.split('|'); E.removeLock(state, id, date, by()); commit(`Demande retirée ${id} ${date}`); render(); },
  prio(el) {
    // échange avec la vacation voisine du même créneau (matin / après-midi)
    const p = state.settings.priority, v = el.dataset.v, sh = E.vacOf(state, v).shift;
    const same = p.filter(x => E.vacOf(state, x) && E.vacOf(state, x).shift === sh);
    const k = same.indexOf(v), other = same[k + +el.dataset.dir];
    if (!other) return;
    const i = p.indexOf(v), j = p.indexOf(other);
    [p[i], p[j]] = [p[j], p[i]];
    E.log(state, by(), 'Priorité vacations', `${v} → rang ${k + +el.dataset.dir + 1} (${sh === 'M' ? 'matin' : 'après-midi'})`);
    commit('Priorité des vacations'); const y = window.scrollY; render(); window.scrollTo(0, y);
  },
  addextra() {
    const id = $('#xvId').value.trim().toUpperCase(), shift = $('#xvShift').value, ps = $('#xvType').value === 'ps';
    const start = $('#xvStart').value, end = $('#xvEnd').value, open = $('#xvOpen').checked;
    let from = $('#xvFrom').value, to = open ? NO_END : $('#xvTo').value;
    if (!/^[A-Z0-9]{2,10}$/.test(id)) return toast('Code : 2 à 10 lettres ou chiffres');
    if (E.VACS[id] || E.SPECIALS[id] || E.OCC[id] || state.extraVacs.some(x => x.id === id)) return toast('Ce code existe déjà');
    if (!start || !end || !from || !to) return toast('Horaires ou dates manquants');
    if (to < from) [from, to] = [to, from];
    E.addExtraVac(state, { id, shift, start, end, from, to, ps, cp: !ps && $('#xvCp').checked, by: by(), at: new Date().toISOString() }, by());
    if (ps) {   // priorité : juste après les PS du même créneau
      const p = state.settings.priority.filter(v => v !== id), last = p.map((v, i) => [v, i]).filter(([v]) => v !== id && E.isPS(state, v) && (E.vacOf(state, v) || {}).shift === shift).pop();
      p.splice(last ? last[1] + 1 : p.length, 0, id); state.settings.priority = p;
    }
    commit(`Vacation ${id}`); render(); toast(`${id} ajoutée — régénère les semaines concernées`);
  },
  endextra(el) {
    const x = state.extraVacs.find(v => v.id === el.dataset.v); if (!x) return;
    const last = E.addDays(E.todayISO(), -1);
    if (!confirm(`Arrêter ${x.id} ? Elle reste dans les semaines passées et disparaît à partir d'aujourd'hui (pense à régénérer les semaines à venir).`)) return;
    x.to = last < x.from ? x.from : last;
    E.log(state, by(), 'Vacation ajoutée', `${x.id} arrêtée au ${x.to}`); commit(`Vacation ${x.id} arrêtée`); render();
  },
  addfixed() {
    const id = $('#fxId').value, code = ($('#fxCode').value || 'CS').trim().toUpperCase();
    if (!id) return;
    if (!/^[A-Z0-9]{1,6}$/.test(code) || E.VACS[code] || (E.SPECIALS[code] && code !== 'CS')) return toast('Code invalide ou déjà utilisé');
    const off = [...document.querySelectorAll('.fxOff:checked')].map(x => +x.value);
    state.settings.fixed = state.settings.fixed || {};
    state.settings.fixed[id] = { code, start: $('#fxStart').value || '09:00', end: $('#fxEnd').value || '17:00', off };
    if (!E.SPECIALS[code]) E.SPECIALS[code] = { label: 'Horaire fixe', work: true };
    E.log(state, by(), 'Hors rotation', `${id} : ${code} ${state.settings.fixed[id].start}–${state.settings.fixed[id].end}`);
    commit(`Hors rotation ${id}`); render(); toast(`${id} hors rotation — régénère la semaine`);
  },
  addshl() {
    const id = $('#slId').value, sh = $('#slSh').value; if (!id) return;
    state.settings.shiftLock = Object.assign({}, state.settings.shiftLock, { [id]: sh });
    E.log(state, by(), 'Droits particuliers', `${id} : toujours ${sh === 'A' ? "l'après-midi" : 'le matin'}`);
    commit(`Créneau imposé ${id}`); render(); toast(`${id} : toujours ${sh === 'A' ? "l'après-midi" : 'le matin'} — régénère les semaines`);
  },
  delshl(el) {
    delete state.settings.shiftLock[el.dataset.id];
    E.log(state, by(), 'Droits particuliers', `${el.dataset.id} : créneau imposé retiré`);
    commit(`Créneau imposé retiré ${el.dataset.id}`); render();
  },
  addforce() {
    const id = $('#fcId').value, code = $('#fcCode').value;
    let from = $('#fcFrom').value, to = $('#fcTo').value;
    if (!id || !code || !from || !to) return toast('Champs manquants');
    if (to < from) [from, to] = [to, from];
    state.forces = state.forces || [];
    state.forces.push({ id, code, from, to, by: by(), at: new Date().toISOString() });
    E.log(state, by(), 'Droits particuliers', `${id} : ${code} imposé du ${from} au ${to}`);
    commit(`Vacation imposée ${id}`); render(); toast(`${code} imposé à ${id} — régénère les semaines concernées`);
  },
  delforce(el) {
    const f = state.forces[+el.dataset.i]; if (!f) return;
    state.forces.splice(+el.dataset.i, 1);
    E.log(state, by(), 'Droits particuliers', `${f.id} : ${f.code} imposé retiré`);
    commit(`Vacation imposée retirée ${f.id}`); render();
  },
  delfixed(el) {
    if (!confirm(`Remettre ${el.dataset.id} dans la rotation générale ?`)) return;
    delete state.settings.fixed[el.dataset.id];
    E.log(state, by(), 'Hors rotation', `${el.dataset.id} remis dans la rotation`);
    commit(`Rotation ${el.dataset.id}`); render();
  },
  delextra(el) {
    if (!confirm(`Supprimer la vacation ${el.dataset.v} ?`)) return;
    E.removeExtraVac(state, el.dataset.v, by()); commit(`Vacation ${el.dataset.v} supprimée`); render();
  },
  savesettings() {
    const s = state.settings;
    const cyc = $('#stCycle').value;
    if (cyc) s.cycleStart = E.mondayOf(cyc);
    s.restDays = Math.max(0, Math.min(5, +$('#stRest').value || 0));
    s.jitter = +$('#stJitter').value;
    s.gradeBoost = Math.max(0, +$('#stBoost').value || 0);
    s.minFemPS = Math.max(0, Math.min(4, Math.round(+$('#stFem').value || 0)));
    s.gradeDays = Math.max(1, Math.min(6, +$('#stGDays').value || 4));
    s.minRestH = Math.max(0, Math.min(16, +$('#stMinRest').value || 0));
    E.ensureAgents(state);
    E.log(state, by(), 'Réglages', `Cycle ${s.cycleStart}, repos min ${s.restDays}, filles PS ${s.minFemPS}, jours gradé ${s.gradeDays}, repos entre vacations ${s.minRestH} h, A=${s.grades.A}+${s.sizes.A} B=${s.grades.B}+${s.sizes.B}`);
    commit('Réglages'); render(); toast('Réglages enregistrés');
  },
  urgtype() {},
  addurg() {
    const t = $('#ugType').value, from = $('#ugFrom').value;
    if (!from) return toast('Date manquante');
    if (t === 'CHPG') {
      // agents uniquement : un le matin (CHPG M) et un l'après-midi (CHPG AM), chaque jour jusqu'à ce qu'un gradé le termine
      const n = Math.max(1, Math.min(10, +$('#ugN').value || 1));
      const grp = Date.now().toString(36), at = new Date().toISOString(), short = [];
      ['CHPGM', 'CHPGAM'].forEach(c => { const o = E.OCC[c];
        short.push(...E.addUrgent(state, { code: c, name: o.name, from, to: null, start: o.start, end: o.end, n, nA: n, nG: 0, shift: o.shift, grp, by: by(), at }, by()).map(x => `${o.name} ${x}`)); });
      commit('CHPG'); render();
      return toast(short.length ? `CHPG créé — ${short.slice(0, 3).join(' · ')}` : `CHPG créé : ${n} agent le matin et ${n} l'après-midi, chaque jour`);
    }
    const nA = Math.max(0, Math.min(60, +$('#ugNA').value || 0)), nG = Math.max(0, Math.min(20, +$('#ugNG').value || 0));
    if (!nA && !nG) return toast('Indique au moins un agent ou un gradé');
    const code = ($('#ugCode').value || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!/^[A-Z0-9]{2,12}$/.test(code)) return toast('Nom : 2 à 12 lettres ou chiffres (ex. SOFOOT)');
    if (E.VACS[code] || E.SPECIALS[code] || E.OCC[code] || state.extraVacs.some(x => x.id === code) || (state.urgents || []).some(x => x.code === code && x.from <= from && from <= E.uEnd(x))) return toast('Ce nom est déjà utilisé ce jour-là');
    const start = $('#ugStart').value, end = $('#ugEnd').value;
    if (!start || !end) return toast('Horaires manquants');
    const u = { code, name: $('#ugCode').value.trim(), from, to: from, start, end, n: nA + nG, nA, nG, shift: $('#ugPool').value, plan: !!($('#ugPlan') && $('#ugPlan').checked), by: by(), at: new Date().toISOString() };
    const short = E.addUrgent(state, u, by());
    commit(`Service d'urgence ${u.name}`); render();
    toast(short.length ? `${u.name} créé — ${short.join(' · ')}` : `${u.name} créé : ${nA} agent(s)${nG ? ' et ' + nG + ' gradé(s)' : ''}`);
  },
  endurg(el) {
    const u = state.urgents[+el.dataset.i]; if (!u) return;
    const end = $('#ugEndD' + el.dataset.i).value; if (!end) return toast('Date de fin manquante');
    if (!confirm(`Terminer ${u.grp ? 'le CHPG' : u.name} le ${dmy(end)} ?`)) return;
    state.urgents.forEach((x, i) => { if (i === +el.dataset.i || (u.grp && x.grp === u.grp)) E.endUrgent(state, i, end, by()); });
    commit('Fin de service'); render(); toast('Fin enregistrée');
  },
  restaff(el) {
    const u = state.urgents[+el.dataset.i]; if (!u) return;
    const short = E.staffUrgent(state, u, by());
    commit(`Réaffectation ${u.name}`); render(); toast(short.length ? '' + short.join(' · ') : 'Effectif complet');
  },
  delurg(el) {
    if (!confirm('Supprimer ce service ? Les fonctionnaires affectés repassent en repos.')) return;
    const u = state.urgents[+el.dataset.i]; if (!u) return;
    // un CHPG supprime ses deux créneaux (matin et après-midi)
    const idx = u.grp ? state.urgents.map((x, i) => (x.grp === u.grp ? i : -1)).filter(i => i >= 0) : [+el.dataset.i];
    idx.sort((a, b) => b - a).forEach(i => E.delUrgent(state, i, by())); commit('Service d\'urgence supprimé'); render();
  },
  addrem() {
    const code = $('#rmCode').value; let from = $('#rmFrom').value, to = $('#rmTo').value;
    if (!code || !from || !to) return toast('Champs manquants');
    if (to < from) [from, to] = [to, from];
    state.removed = state.removed || [];
    state.removed.push({ code, from, to, by: by(), at: new Date().toISOString() });
    E.log(state, by(), 'Retrait de vacation', `${code} du ${from} au ${to}`);
    commit(`Retrait ${code}`); render(); toast(`${code} retirée — régénère les semaines concernées`);
  },
  delrem(el) {
    const x = state.removed[+el.dataset.i]; if (!x) return;
    state.removed.splice(+el.dataset.i, 1);
    E.log(state, by(), 'Retrait de vacation', `${x.code} rétablie (${x.from} au ${x.to})`);
    commit(`Rétablissement ${x.code}`); render();
  },
  savedrop() {
    const list = [...document.querySelectorAll('.dropCk:checked')].map(x => x.value);
    state.settings.droppable = list;
    E.log(state, by(), 'Réglages', `Vacations retirées en premier si manque d'effectif : ${list.join(', ') || 'aucune'}`);
    commit('Vacations retirables'); render(); toast('Enregistré');
  },
  addsick() {
    const id = $('#skId').value, from = $('#skFrom').value, open = $('#skOpen').checked, to = open ? null : $('#skTo').value;
    if (!id || !from) return toast('Fonctionnaire ou date manquant');
    if (to && to < from) return toast('La fin est avant le début');
    const code = $('#skType').value;
    const freed = E.addSick(state, { id, from, to, code, by: by(), at: new Date().toISOString() }, by());
    commit(`Maladie ${id}`); render();
    toast(freed.length ? `${id} en ${code === 'AT' ? 'accident du travail' : 'maladie'} — à pourvoir : ${freed.slice(0, 3).join(', ')}${freed.length > 3 ? '…' : ''}` : `${id} en ${code === 'AT' ? 'accident du travail' : 'maladie'}`);
  },
  caplus() {
    // ajoute une ligne « Fonctionnaire » (même période) ; ✕ pour la retirer
    const first = document.querySelector('#caIds .caSel'); if (!first) return;
    const lab = document.createElement('label'); lab.className = 'f';
    lab.innerHTML = `Fonctionnaire<span class="carow"><select class="caSel">${first.innerHTML}</select><button class="btn small danger" data-act="caminus" aria-label="Retirer">✕</button></span>`;
    const taken = [...document.querySelectorAll('#caIds .caSel')].map(x => x.value), sel = lab.querySelector('select');
    sel.value = [...first.options].map(o => o.value).find(v => !taken.includes(v)) || first.value;
    $('#caIds').appendChild(lab); sel.focus();
  },
  caminus(el) { el.closest('label').remove(); },
  addca() {
    const ids = [...new Set([...document.querySelectorAll('#caIds .caSel')].map(x => x.value).filter(Boolean))];
    let from = $('#caFrom').value, to = $('#caTo').value;
    if (!ids.length || !from || !to) return toast('Fonctionnaire ou dates manquants');
    if (to < from) [from, to] = [to, from];
    const dup = ids.filter(id => (state.sick || []).some(x => x.id === id && x.code === 'CA' && x.from <= to && from <= x.to));
    if (dup.length) return toast(`${dup.join(', ')} : déjà des congés sur cette période`);
    const motif = $('#caMotif').value.trim(), at = new Date().toISOString(), freed = [], rcs = [];
    ids.forEach(id => {
      freed.push(...E.addSick(state, { id, from, to, code: 'CA', motif, by: by(), at }, by()));
      const rc = E.applyBridge(state, id, by()); if (rc.length) rcs.push(`${id} ${rc.map(dm).join(', ')}`);
    });
    commit(`Congés ${ids.join(', ')}`); render();
    const y = from.slice(0, 4), bal = ids.map(id => `${id} ${E.balance(state, id, y).ca} CA`).join(' · ');
    toast(`${ids.length > 1 ? ids.length + ' fonctionnaires' : ids[0]} en congés du ${dm(from)} au ${dm(to)} — restants : ${bal}${rcs.length ? ` · RC collés : ${rcs.join(' ; ')}` : ''}${freed.length ? ` · à pourvoir : ${freed.slice(0, 3).join(', ')}${freed.length > 3 ? '…' : ''}` : ''}`);
  },
  caend(el) {
    const x = state.sick[+el.dataset.i], end = $('#caEnd' + el.dataset.i).value; if (!x || !end) return toast('Date de fin manquante');
    const old = x.to;
    E.endSick(state, +el.dataset.i, end, by());
    // prolongation : les nouveaux jours passent en CA
    if (end > old) E.addSick(state, state.sick.splice(+el.dataset.i, 1)[0], by());
    commit(`Congés ${x.id}`); render(); toast('Fin des congés enregistrée');
  },
  cadel(el) {
    if (!confirm('Supprimer ces congés ? Les jours repassent en repos (à réaffecter si besoin).')) return;
    E.delSick(state, +el.dataset.i, by()); commit('Congés supprimés'); render();
  },
  sickend(el) {
    const end = $('#skEnd' + el.dataset.i).value; if (!end) return toast('Date de fin manquante');
    E.endSick(state, +el.dataset.i, end, by()); commit('Fin de maladie'); render(); toast('Fin de maladie enregistrée');
  },
  sickdel(el) {
    if (!confirm('Supprimer cet arrêt maladie ?')) return;
    E.delSick(state, +el.dataset.i, by()); commit('Arrêt maladie supprimé'); render();
  },
  export() { download(`planning-op-${E.todayISO()}.json`, JSON.stringify(Object.assign({}, state, { cfg: undefined }), null, 1), 'application/json'); },
  reset() {
    if (!confirm('Effacer TOUTES les données (pour tout le monde si le partage est actif) ?')) return;
    const me = session;
    state = E.defaultState(); E.log(state, me || '?', 'Réinitialisation', 'Toutes les données');
    commit('Réinitialisation complète'); render();
  },
  async tkqr() {
    closeMenu();
    if (!Sync.token || !Crypt.code) return toast('Ce téléphone n\'a pas d\'accès à partager');
    try { await QR.show(await QR.pack(Sync.token), 'QR code d\'accès', 'À scanner par l\'agent, devant toi, depuis l\'écran « Accès aux données » de son appli, après avoir saisi le code maître. Valable 5 minutes. Ne le photographie pas et ne l\'envoie pas.', 60); }
    catch (e) { toast(e.message); }
  },
  async tksave() {
    const v = $('#tkIn').value.trim(); if (!v && Sync.token) return toast('Jeton inchangé');
    const renewed = !!Sync.token && v !== Sync.token;
    await saveToken(v); Sync.branchOk = false; Sync.tkExp = '';
    if (!Sync.token) return render();
    try {
      const r = await Sync.api('');
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const perm = (await r.json()).permissions || {};
      if (!perm.push) { toast('Jeton valide mais sans droit d\'écriture'); return; }
      const rem = await Sync.pull();
      if (rem) Sync.adopt(rem);
      else if (!Crypt.code) { Sync.setStatus('err', 'code maître à définir'); render(); return toast('Jeton OK. Définis maintenant le code maître (menu ☰ → Code maître).'); }
      else { Sync.queue('Initialisation des données partagées'); }
      // v2.8.9 : nouveau jeton → l'ancienne date de fin ne vaut plus rien
      if (renewed && state.cfg && state.cfg.tkExp) { TKEXP.drop(state.cfg.tkExp); state.cfg = Object.assign({}, state.cfg); delete state.cfg.tkExp; commit('Jeton d\'accès renouvelé'); }
      Sync.setStatus('ok'); render(); toast(renewed && !Sync.tkExp && isOwnerDev() ? 'Jeton enregistré. Renseigne sa nouvelle date de fin' : 'Jeton enregistré : partage actif');
    } catch (e) { Sync.setStatus('err', e.message); toast('Jeton refusé (' + e.message + ')'); }
  },
  async tkdel() { await saveToken(''); Sync.sha = null; Sync.refresh(true); render(); },
  async gactgen(el) {   // v2.2.3 : code d'activation à usage unique (8 chiffres, 30 min) pour ouvrir le mode gradé sur un nouveau téléphone
    const id = normId(el.dataset.l), n = crypto.getRandomValues(new Uint32Array(2));
    const code = String(n[0] % 10000).padStart(4, '0') + String(n[1] % 10000).padStart(4, '0');
    const s = bytesToB64(crypto.getRandomValues(new Uint8Array(16)));
    toast('Préparation du code…');
    state.gAct = Object.assign({}, state.gAct, { [id]: { s, h: await actDerive(code, s), exp: new Date(Date.now() + 30 * 60e3).toISOString(), by: by() } });
    E.log(state, by(), 'Accès', `Code d'activation créé pour ${id}`); commit(`Activation gradé ${id}`);
    openModal(`<h3>Code d'activation — ${esc(id)}</h3><p style="font-size:34px;font-weight:700;letter-spacing:6px;text-align:center;margin:14px 0">${code.slice(0, 4)} ${code.slice(4)}</p>
      <p class="hint">Sur le téléphone de ${esc(id)} : indicatif ${esc(id)}, code personnel, puis menu ☰ → Connexion gradés. Valable 30 minutes, une seule fois. À donner de vive voix, pas par message.</p>
      <div class="actions"><button class="btn primary" data-act="close">Fermer</button></div>`);
  },
  resetcode(el) {
    const u = state.users[+el.dataset.i];
    if (!confirm(`Réinitialiser le code de ${u.login} ?`)) return;
    u.hash = null; state.pinReset = Object.assign({}, state.pinReset, { [normId(u.login)]: new Date().toISOString() }); E.log(state, by(), 'Accès', `Code réinitialisé : ${u.login}`); commit(`Accès ${u.login}`); render();
  },
  deluser(el) {
    const u = state.users[+el.dataset.i];
    if (!confirm(`Supprimer l'accès ${u.login} ?`)) return;
    state.users.splice(+el.dataset.i, 1); E.log(state, by(), 'Accès', `Supprimé : ${u.login}`); commit(`Accès ${u.login} supprimé`); render();
  },
  adduser() {
    const login = normId($('#nuLogin').value), name = $('#nuName').value.trim() || login, role = $('#nuRole').value;
    if (!login) return toast('Nom d\'accès manquant');
    if (state.users.some(u => normId(u.login) === login)) return toast('Ce nom existe déjà');
    state.users.push({ login, name, role, hash: null });
    E.log(state, by(), 'Accès', `Ajouté : ${login} (${role})`); commit(`Accès ${login} ajouté`); render();
  },
});

Object.assign(ACTIONS, {
  addtrust() {
    const id = $('#trustId') && $('#trustId').value; if (!id) return;
    state.settings.trusted = trustList().concat(id);
    E.log(state, by(), 'Agents de confiance', `${id} ajouté`); commit(`Agent de confiance ${id}`); render(); toast(`${id} : légère priorité en PS — régénère les semaines à venir`);
  },
  deltrust(el) {
    const id = el.dataset.id; state.settings.trusted = trustList().filter(x => x !== id);
    E.log(state, by(), 'Agents de confiance', `${id} retiré`); commit(`Agent de confiance ${id} retiré`); render();
  },
});
addCss(`.vtiles .vt { height: 36px; } .vt .vcode { padding: 1px 6px; border-radius: 4px; font-size: 13px; } .vt .vlab { flex: 1; color: var(--muted); overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .vboard { display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); } .vcol h3.sub { margin-top: 4px; }`);
