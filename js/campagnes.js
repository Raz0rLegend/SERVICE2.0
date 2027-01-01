/* SERVICE 2.0 — Campagnes (ex. stationnement gênant secteur Grimaldi).
   Un gradé crée la campagne (période, lieux, infractions, agents concernés ou tous).
   L'agent déclare sa participation (équipier, jour, nombre de verbalisations par infraction) ;
   un gradé valide ou refuse. Seuls les gradés voient l'archive (totaux, qui a verbalisé et combien).
   Données : state.campaigns, state.campReports (dans les données partagées chiffrées).
   Se branche sur l'appli par les registres communs (PAGES, ACTIONS, HOOKS). */
'use strict';
window.Camp = (() => {
  const camps = () => (state.campaigns = state.campaigns || []);
  const reps = () => (state.campReports = state.campReports || []);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const today = () => E.todayISO();
  const byId = id => camps().find(c => c.id === id);
  const forMe = c => !c.agents || !c.agents.length || c.agents.includes(ui.me);       // campagne qui concerne l'agent
  // clôturée (c.closed) : plus de déclaration possible, même si la date de fin est aujourd'hui
  const active = c => !c.closed && c.from <= today() && today() <= c.to;
  const status = c => c.closed ? 'clôturée' : c.to < today() ? 'terminée' : c.from > today() ? 'à venir' : 'en cours';
  const over = c => !!c.closed || c.to < today();
  // archivée : clôturée, ou terminée sans déclaration en attente (sinon elle reste en haut, à valider)
  const archived = c => over(c) && !reps().some(r => r.camp === c.id && r.status === 'wait');
  const okReps = c => reps().filter(r => r.camp === c.id && r.status === 'ok');
  const sum = (list, c) => { const t = {}; c.infr.forEach(i => { t[i.id] = 0; }); list.forEach(r => c.infr.forEach(i => { t[i.id] += +(r.counts[i.id] || 0); })); return t; };
  const total = t => Object.values(t).reduce((a, n) => a + n, 0);
  const crew = r => [r.by].concat(r.with || []);
  const seenKey = r => 'c:' + r.id + ':' + r.status;
  const seen = () => { try { return new Set(JSON.parse(lsGet(SEEN_KEY) || '[]')); } catch (e) { return new Set(); } };

  // ---------- compteurs pour l'appli (menu, cloche) ----------
  const pending = () => reps().filter(r => r.status === 'wait');
  const myDecided = () => reps().filter(r => ui.me && crew(r).includes(ui.me) && r.status !== 'wait');
  const unseen = () => { const s = seen(); return myDecided().filter(r => !s.has(seenKey(r))).length; };
  function markSeen() {
    const s = seen(); myDecided().forEach(r => s.add(seenKey(r)));
    lsSet(SEEN_KEY, JSON.stringify([...s].slice(-500)));
  }
  const badge = () => isGrade() ? pending().length : camps().filter(c => active(c) && forMe(c)).length;

  // ---------- lignes ajoutables (lieux, infractions, agents) ----------
  const rowsBox = (cls, ph, list) => `<div class="cpRows" data-cls="${cls}">${(list && list.length ? list : ['']).map((v, i) => rowHtml(cls, ph, v, i > 0)).join('')}</div>`;
  const rowHtml = (cls, ph, v, del) => cls === 'cpAg'
    ? `<span class="carow"><select class="${cls}">${agentOpts(v)}</select>${del ? '<button class="btn small danger" data-act="cpdel" aria-label="Retirer">✕</button>' : ''}</span>`
    : `<span class="carow"><input class="${cls}" placeholder="${esc(ph)}" value="${esc(v)}" autocomplete="off">${del ? '<button class="btn small danger" data-act="cpdel" aria-label="Retirer">✕</button>' : ''}</span>`;
  const agentOpts = v => E.allAgents(state).map(id => `<option ${id === v ? 'selected' : ''}>${id}</option>`).join('');
  const vals = sel => [...new Set([...document.querySelectorAll(sel)].map(x => x.value.trim()).filter(Boolean))];

  // ---------- page ----------
  function view() {
    if (!isGrade()) markSeen();
    let h = '';
    if (isGrade()) {
      h += fold('cpnew', 'Nouvelle campagne', `
        <label class="f">Intitulé<input id="cpTitle" maxlength="60" placeholder="ex. Stationnement gênant — secteur Grimaldi"></label>
        <div class="row">
          <label class="f">Du<input type="date" id="cpFrom" value="${today()}"></label>
          <label class="f">Au<input type="date" id="cpTo" value="${E.addDays(today(), 6)}"></label>
        </div>
        <label class="f">Lieu(x)</label>${rowsBox('cpPl', 'ex. Bd Princesse Charlotte', [])}
        <button class="tb blue cpadd" data-act="cpadd" data-cls="cpPl" data-ph="Autre lieu">＋ Lieu</button>
        <label class="f">Infraction(s) constatée(s)</label>${rowsBox('cpIn', 'Commence à écrire : stationnement interdit, gênant, trottoir…', [])}
        <button class="tb blue cpadd" data-act="cpadd" data-cls="cpIn" data-ph="Autre infraction (stationnement…)">＋ Infraction</button>
        <label class="chk"><input type="checkbox" id="cpAll" checked> Tous les agents peuvent y participer</label>
        <div id="cpAgBox" hidden><label class="f">Agents intervenants</label>${rowsBox('cpAg', '', [])}
          <button class="tb blue cpadd" data-act="cpadd" data-cls="cpAg">＋ Agent</button></div>
        <button class="btn primary wide" data-act="cpcreate">Lancer la campagne</button>
        <p class="hint">Les agents concernés voient la campagne et déclarent leur participation (équipier, jour, nombre de verbalisations par infraction). Tu valides ou refuses chaque déclaration ; seuls les gradés voient l'archive.</p>`);
    }
    // v2.8.1 : les campagnes clôturées (ou terminées sans déclaration à valider) passent dans « Archives », tout reste consultable
    const all = camps().filter(c => isGrade() || forMe(c) || reps().some(r => r.camp === c.id && crew(r).includes(ui.me)));
    const list = all.filter(c => !archived(c)).sort((a, b) => over(a) - over(b) || a.from.localeCompare(b.from));
    const arch = all.filter(archived).sort((a, b) => b.to.localeCompare(a.to) || b.from.localeCompare(a.from));
    const card = c => isGrade() ? cardGrade(c) : cardAgent(c);
    if (!list.length) h += `<div class="card empty">Aucune campagne${isGrade() ? '' : ' en cours pour toi'}.</div>`;
    list.forEach(c => { h += card(c); });
    if (arch.length) h += fold('cparchive', 'Archives', `<p class="hint">Campagnes clôturées, de la plus récente à la plus ancienne. ${isGrade() ? 'Totaux, qui a verbalisé et combien, bilan Excel et .csv restent disponibles.' : 'Tes participations restent consultables.'}</p>
      <div class="cparchlist">${arch.map(card).join('')}</div>`, String(arch.length));
    if (isGrade() && Sync.tk()) h += `<div class="actions" style="justify-content:flex-start"><button class="btn small" data-act="cprecup">Récupérer une campagne supprimée…</button></div>`;
    return h;
  }
  const head = (c, plus) => `<div class="cphead"><b>${esc(c.title)}</b><span class="cpst cpst-${status(c).replace(/\W/g, '')}">${status(c)}</span>${plus || ''}</div>
    <div class="hint" style="margin:2px 0 6px">du ${dmy(c.from)} au ${dmy(c.to)} · lancée par ${esc(c.by)}</div>
    <div class="cpchips">${c.places.map(p => `<span>${esc(p)}</span>`).join('')}${c.infr.map(i => `<span class="cpinf">${esc(i.label)}</span>`).join('')}</div>
    <div class="hint">${c.agents && c.agents.length ? 'Agents : ' + c.agents.join(', ') : 'Ouverte à tous les agents'}</div>`;
  const countsTxt = (c, counts) => c.infr.filter(i => +(counts[i.id] || 0)).map(i => `${esc(i.label)} × ${+counts[i.id]}`).join(' · ') || 'aucune verbalisation';
  const repStatus = r => r.status === 'wait' ? 'En attente de validation' : `${r.status === 'ok' ? 'Validée' : 'Refusée'} par ${esc(r.dec.by)}${r.dec.note ? ' — ' + esc(r.dec.note) : ''}`;

  function cardAgent(c) {
    const mine = reps().filter(r => r.camp === c.id && crew(r).includes(ui.me)).sort((a, b) => b.date.localeCompare(a.date));
    const canSend = !!Sync.tk() && !!Crypt.code;
    return `<div class="card">${head(c, active(c) ? `<button class="cpplus" data-act="cppart" data-c="${esc(c.id)}" ${canSend ? '' : 'disabled'} aria-label="Déclarer ma participation" title="Déclarer ma participation">＋</button>` : '')}
      ${canSend ? '' : '<p class="hint" style="color:var(--danger)">Envoi impossible sur ce téléphone (enregistrement partagé non activé).</p>'}
      ${mine.length ? `<h3 class="sub">Mes participations</h3><ul class="list">${mine.map(r => `<li><span><b>${E.DAYS[(E.parse(r.date).getUTCDay() + 6) % 7]} ${dm(r.date)}</b>${r.with && r.with.length ? ' · avec ' + r.with.join(', ') : ''}${r.by !== ui.me ? ` · déclarée par ${r.by}` : ''}
        <br><small>${countsTxt(c, r.counts)}</small><br><small>${repStatus(r)}</small></span>
        ${r.status === 'wait' && r.by === ui.me ? `<button class="btn small danger" data-act="cpcancel" data-r="${esc(r.id)}">Annuler</button>` : ''}</li>`).join('')}</ul>` : ''}</div>`;
  }

  function cardGrade(c) {
    const ok = okReps(c), wait = reps().filter(r => r.camp === c.id && r.status === 'wait'), t = sum(ok, c);
    // archive par agent : chaque déclaration validée compte pour tout l'équipage
    const per = {};
    ok.forEach(r => crew(r).forEach(id => { per[id] = per[id] || { n: 0, c: {} }; per[id].n++; c.infr.forEach(i => { per[id].c[i.id] = (per[id].c[i.id] || 0) + +(r.counts[i.id] || 0); }); }));
    const ids = Object.keys(per).sort((a, b) => total(per[b].c) - total(per[a].c) || a.localeCompare(b, 'fr', { numeric: true }));
    const dupe = r => reps().some(x => x !== r && x.camp === r.camp && x.date === r.date && x.status !== 'no' && crew(x).some(id => crew(r).includes(id)));
    return `<div class="card">${head(c)}
      <div class="cptot">${c.infr.map(i => `<div><b>${t[i.id]}</b><small>${esc(i.label)}</small></div>`).join('')}<div class="all"><b>${total(t)}</b><small>Total validé</small></div></div>
      ${wait.length ? `<h3 class="sub">À valider (${wait.length})</h3><ul class="list">${wait.map(r => `<li class="rq"><span><b>${crew(r).join(' + ')}</b> · ${E.DAYS[(E.parse(r.date).getUTCDay() + 6) % 7]} ${dm(r.date)}
          <br><small>${countsTxt(c, r.counts)}</small>${r.note ? `<br><small>${esc(r.note)}</small>` : ''}
          ${dupe(r) ? '<br><small style="color:var(--warn)">Un membre de cet équipage a déjà déclaré ce jour-là</small>' : ''}</span>
          <span class="rqb"><button class="btn small primary" data-act="cpok" data-r="${esc(r.id)}">Valider</button><button class="btn small danger" data-act="cpno" data-r="${esc(r.id)}">Refuser</button></span></li>`).join('')}</ul>` : ''}
      <details class="cparch"><summary>Archive — qui a verbalisé et combien (${ok.length} déclaration${ok.length > 1 ? 's' : ''} validée${ok.length > 1 ? 's' : ''})</summary>
        ${ids.length ? `<div class="cptable"><table class="grid"><thead><tr><th class="sticky">Agent</th>${c.infr.map(i => `<th>${esc(i.label)}</th>`).join('')}<th>Total</th><th>Jours</th></tr></thead><tbody>
          ${ids.map(id => `<tr><th class="sticky">${id}</th>${c.infr.map(i => `<td>${per[id].c[i.id] || 0}</td>`).join('')}<td><b>${total(per[id].c)}</b></td><td>${per[id].n}</td></tr>`).join('')}</tbody></table></div>
          <p class="hint">Une déclaration compte pour chaque membre de l'équipage ; le total de la campagne, lui, ne la compte qu'une fois.</p>
          <ul class="list">${ok.slice().sort((a, b) => b.date.localeCompare(a.date)).map(r => `<li><span><b>${dm(r.date)}</b> · ${crew(r).join(' + ')}<br><small>${countsTxt(c, r.counts)} — validée par ${esc(r.dec.by)}</small></span></li>`).join('')}</ul>` : '<p class="hint">Rien de validé pour l\'instant.</p>'}
      </details>
      <div class="actions"><button class="btn small primary" data-act="cpxlsx" data-c="${esc(c.id)}">Bilan Excel</button><button class="btn small" data-act="cpmail" data-c="${esc(c.id)}">Envoyer par mail</button>${ok.length ? `<button class="btn small" data-act="cpcsv" data-c="${esc(c.id)}">.csv</button>` : ''}
        ${!over(c) ? `<button class="btn small" data-act="cpend" data-c="${esc(c.id)}">Clôturer aujourd'hui</button>` : c.closed && c.to >= today() ? `<button class="btn small" data-act="cpreopen" data-c="${esc(c.id)}">Rouvrir</button>` : ''}
        <button class="btn small danger" data-act="cpdelc" data-c="${esc(c.id)}">Supprimer</button></div></div>`;
  }

  // ---------- fenêtre « Ma participation » ----------
  function openPart(c) {
    const others = E.allAgents(state).filter(id => id !== ui.me);
    openModal(`<h3>${esc(c.title)}</h3>
      <label class="f">Jour<input type="date" id="cpDate" value="${today() > c.to ? c.to : today()}" min="${c.from}" max="${today() < c.to ? today() : c.to}"></label>
      <label class="f">Avec (équipier)</label>
      <div class="cpRows" data-cls="cpWith"><span class="carow"><select class="cpWith"><option value="">— Seul —</option>${others.map(id => `<option>${id}</option>`).join('')}</select></span></div>
      <button class="tb blue cpadd" data-act="cpadd" data-cls="cpWith">＋ Équipier</button>
      <h3 class="sub">Verbalisations</h3>
      ${c.infr.map(i => `<div class="cpstep"><span>${esc(i.label)}</span><button class="btn small" data-act="cpstep" data-i="${esc(i.id)}" data-d="-1" aria-label="Moins">−</button>
        <input type="number" min="0" max="999" value="0" class="cpN" data-i="${esc(i.id)}" inputmode="numeric"><button class="btn small" data-act="cpstep" data-i="${esc(i.id)}" data-d="1" aria-label="Plus">＋</button></div>`).join('')}
      <label class="f">Remarque (facultatif)<input id="cpNote" maxlength="120"></label>
      <div class="actions"><button class="btn" data-act="close">Annuler</button><button class="btn primary" data-act="cpsend" data-c="${esc(c.id)}">Envoyer au gradé</button></div>`);
  }

  // ---------- actions ----------
  const actions = {
    cpadd(el) {
      const box = el.previousElementSibling && el.previousElementSibling.classList.contains('cpRows') ? el.previousElementSibling : el.parentElement.querySelector(`.cpRows[data-cls="${el.dataset.cls}"]`);
      if (!box) return;
      if (el.dataset.cls === 'cpWith') {
        const first = box.querySelector('select');
        box.insertAdjacentHTML('beforeend', `<span class="carow"><select class="cpWith">${first.innerHTML}</select><button class="btn small danger" data-act="cpdel" aria-label="Retirer">✕</button></span>`);
        box.lastElementChild.querySelector('select').value = '';
      } else box.insertAdjacentHTML('beforeend', rowHtml(el.dataset.cls, el.dataset.ph || '', '', true));
      const f = box.lastElementChild.querySelector('input,select'); if (f) f.focus();
    },
    cpdel(el) { el.closest('.carow').remove(); },
    cpcreate() {
      const title = $('#cpTitle').value.trim(); let from = $('#cpFrom').value, to = $('#cpTo').value;
      const places = vals('.cpPl'), infr = vals('.cpIn'), agents = $('#cpAll').checked ? [] : vals('.cpAg');
      if (!title) return toast('Donne un intitulé à la campagne');
      if (!from || !to) return toast('Dates manquantes');
      if (to < from) [from, to] = [to, from];
      if (!places.length) return toast('Indique au moins un lieu');
      if (!infr.length) return toast('Indique au moins une infraction');
      if (!$('#cpAll').checked && !agents.length) return toast('Choisis au moins un agent (ou coche « Tous »)');
      camps().push({ id: uid(), title, from, to, places, infr: infr.map(label => ({ id: uid(), label })), agents, by: by(), at: new Date().toISOString() });
      E.log(state, by(), 'Campagne', `${title} du ${from} au ${to}`);
      folds.cpnew = false; commit(`Campagne ${title}`); render(); toast(`Campagne « ${title} » lancée`);
    },
    cppart(el) { const c = byId(el.dataset.c); if (c) openPart(c); },
    cpstep(el) { const i = document.querySelector(`.cpN[data-i="${el.dataset.i}"]`); if (i) i.value = Math.max(0, (+i.value || 0) + +el.dataset.d); },
    cpsend(el) {
      const c = byId(el.dataset.c); if (!c) return;
      const date = $('#cpDate').value;
      if (!date || date < c.from || date > c.to) return toast('Jour hors de la période de la campagne');
      if (date > today()) return toast('Ce jour n\'est pas encore passé');
      const counts = {}; document.querySelectorAll('.cpN').forEach(x => { counts[x.dataset.i] = Math.max(0, Math.round(+x.value || 0)); });
      if (!total(counts)) return toast('Indique au moins une verbalisation');
      const w = vals('.cpWith').filter(id => id !== ui.me);
      reps().push({ id: uid(), camp: c.id, by: ui.me, with: w, date, counts, note: $('#cpNote').value.trim(), at: new Date().toISOString(), status: 'wait' });
      E.log(state, ui.me, 'Campagne', `${c.title} : participation ${date} (${total(counts)} PV)`);
      commit(`Campagne ${c.title} : participation ${ui.me}`); closeModal(); render(); toast('Participation envoyée au gradé');
    },
    cpcancel(el) {
      if (!confirm('Annuler cette déclaration ?')) return;
      state.campReports = reps().filter(r => !(r.id === el.dataset.r && r.status === 'wait' && r.by === ui.me));
      commit(`Campagne : déclaration annulée — ${ui.me}`); render();
    },
    async cpok(el) { await decide(el.dataset.r, true); },
    async cpno(el) { const note = prompt('Motif du refus (facultatif)'); if (note === null) return; await decide(el.dataset.r, false, note.trim()); },
    cpend(el) {
      const c = byId(el.dataset.c); if (!c || !confirm(`Clôturer « ${c.title} » aujourd'hui ?`)) return;
      c.to = today() < c.from ? c.from : today(); c.closed = new Date().toISOString(); E.log(state, by(), 'Campagne', `${c.title} clôturée`); commit(`Campagne ${c.title} clôturée`); render();
    },
    cpreopen(el) {
      const c = byId(el.dataset.c); if (!c) return;
      delete c.closed; E.log(state, by(), 'Campagne', `${c.title} rouverte`); commit(`Campagne ${c.title} rouverte`); render(); toast('Campagne rouverte');
    },
    // « Supprimer » : on propose d'abord de clôturer (l'archive et les statistiques sont gardées)
    cpdelc(el) {
      const c = byId(el.dataset.c); if (!c) return;
      const ended = over(c), n = okReps(c).length;
      openModal(`<h3>${esc(c.title)}</h3>
        <p>${ended ? 'Cette campagne est terminée : elle reste consultable avec son archive et ses statistiques.' : 'Tu veux arrêter la campagne ou l\'effacer ?'}</p>
        <ul class="list">
          <li><span><b>${ended ? 'La garder' : 'Clôturer aujourd\'hui'}</b><br><small>${ended ? 'Rien ne change.' : 'Les agents ne peuvent plus déclarer ; l\'archive et les statistiques restent consultables (export .csv possible).'}</small></span></li>
          <li><span><b>Supprimer définitivement</b><br><small>La campagne, ses ${n} déclaration${n > 1 ? 's' : ''} validée${n > 1 ? 's' : ''} et ses statistiques sont effacées pour tout le monde.</small></span></li></ul>
        <div class="actions"><button class="btn" data-act="close">Annuler</button>
          <button class="btn danger" data-act="cpdelgo" data-c="${esc(c.id)}">Supprimer définitivement</button>
          ${ended ? '<button class="btn primary" data-act="close">La garder</button>' : `<button class="btn primary" data-act="cpendgo" data-c="${esc(c.id)}">Clôturer aujourd'hui</button>`}</div>`);
    },
    cpendgo(el) {
      const c = byId(el.dataset.c); if (!c) return closeModal();
      c.to = today() < c.from ? c.from : today(); c.closed = new Date().toISOString(); E.log(state, by(), 'Campagne', `${c.title} clôturée`); commit(`Campagne ${c.title} clôturée`);
      closeModal(); render(); toast('Campagne clôturée : archive et statistiques gardées');
    },
    cpdelgo(el) {
      const c = byId(el.dataset.c); if (!c) return closeModal();
      if (!confirm(`Effacer définitivement « ${c.title} », ses déclarations et ses statistiques ?`)) return;
      state.campaigns = camps().filter(x => x !== c); state.campReports = reps().filter(r => r.camp !== c.id);
      E.log(state, by(), 'Campagne', `${c.title} supprimée`); commit(`Campagne ${c.title} supprimée`); closeModal(); render();
    },
    // campagnes supprimées : retrouvées dans l'historique des données partagées (version juste avant la suppression)
    async cprecup() {
      openModal('<h3>Campagnes supprimées</h3><p class="hint">Recherche dans l\'historique des données partagées…</p>');
      try {
        const r = await Sync.api(`commits?sha=${REPO.branch}&path=${REPO.path}&per_page=100`);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const dels = (await r.json()).filter(x => /^Campagne .+ supprimée/.test(x.commit.message) && x.parents && x.parents[0]);
        const have = new Set(camps().map(c => c.id)), found = [];
        for (const x of dels.slice(0, 15)) {
          const f = await Sync.api(`contents/${REPO.path}?ref=${x.parents[0].sha}`, { headers: { Accept: 'application/vnd.github.raw' } });
          if (!f.ok) continue;
          let old; try { old = await Crypt.decrypt(JSON.parse(await f.text())); } catch (e) { if (e.code === 'PLAIN') continue; throw e; }
          (old.campaigns || []).filter(c => !have.has(c.id) && !found.some(y => y.c.id === c.id))
            .forEach(c => found.push({ c, reps: (old.campReports || []).filter(q => q.camp === c.id), at: x.commit.author.date }));
        }
        ui.cpFound = found;
        openModal(`<h3>Campagnes supprimées</h3>${found.length ? `<ul class="list">${found.map((y, i) => `<li><span><b>${esc(y.c.title)}</b><br><small>du ${dmy(y.c.from)} au ${dmy(y.c.to)} · ${y.reps.filter(q => q.status === 'ok').length} déclaration(s) validée(s) · supprimée le ${fmtDT(y.at)}</small></span>
          <button class="btn small primary" data-act="cprestore" data-i="${i}">Restaurer</button></li>`).join('')}</ul>` : '<p class="hint">Aucune campagne supprimée retrouvée dans l\'historique récent.</p>'}
          <div class="actions"><button class="btn" data-act="close">Fermer</button></div>`);
      } catch (e) { openModal(`<h3>Campagnes supprimées</h3><p class="hint">Recherche impossible (${esc(e.message)}).</p><div class="actions"><button class="btn" data-act="close">Fermer</button></div>`); }
    },
    cprestore(el) {
      const y = (ui.cpFound || [])[+el.dataset.i]; if (!y || byId(y.c.id)) { closeModal(); return render(); }
      camps().push(y.c); const ids = new Set(reps().map(q => q.id)); y.reps.forEach(q => { if (!ids.has(q.id)) reps().push(q); });
      E.log(state, by(), 'Campagne', `${y.c.title} restaurée`); commit(`Campagne ${y.c.title} restaurée`);
      closeModal(); render(); toast(`« ${y.c.title} » restaurée avec ses déclarations`);
    },
    // Bilan Excel (.xlsx) pour les autorités : en-tête de la campagne, puis 3 feuilles triables (filtres sur les en-têtes)
    cpxlsx(el) { const x = actions._xlsx(el); if (!x) return; download(x.name, x.bytes, XMIME); toast('Bilan Excel téléchargé'); },
    // v2.0.9 : envoi rapide par mail — la feuille de partage du téléphone (Mail, Outlook, Gmail…) reçoit le classeur en pièce jointe.
    // Sans partage de fichier (certains ordinateurs) : le classeur est téléchargé et un nouveau mail s'ouvre, à compléter avec la pièce jointe.
    async cpmail(el) {
      const x = actions._xlsx(el); if (!x) return;
      const subject = `Bilan de campagne — ${x.c.title} (${dmy(x.c.from)} au ${dmy(x.c.to)})`;
      const body = `Bonjour,\n\nVeuillez trouver ci-joint le bilan de la campagne « ${x.c.title} » (${dmy(x.c.from)} au ${dmy(x.c.to)}) : ${x.n} verbalisation${x.n > 1 ? 's' : ''} validée${x.n > 1 ? 's' : ''}.\n\nCordialement,\n${by()}`;
      let file = null;
      try { file = new File([x.bytes], x.name, { type: XMIME }); } catch (e) { /* très vieux navigateur */ }
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: subject, text: body }); return; }
        catch (e) { if (e && e.name === 'AbortError') return; }
      }
      download(x.name, x.bytes, XMIME);
      location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body + '\n\n(Pièce jointe : ' + x.name + ')')}`;
      toast('Classeur téléchargé : joins-le au mail qui s\'ouvre');
    },
    _xlsx(el) {      // construit le classeur (utilisé par cpxlsx et cpmail)
      const c = byId(el.dataset.c); if (!c) return null;
      const ok = okReps(c).slice().sort((a, b) => a.date.localeCompare(b.date) || crew(a).join().localeCompare(crew(b).join())), t = sum(ok, c);
      const nI = c.infr.length, W = Math.max(6, 4 + nI);                       // largeur du tableau (colonnes)
      const L = Xlsx.colName, wd = d => E.DAYS[(E.parse(d).getUTCDay() + 6) % 7];
      const now = new Date(), stamp = `${dmy(E.todayISO())} à ${String(now.getHours()).padStart(2, '0')}h${String(now.getMinutes()).padStart(2, '0')}`;
      const nDays = Math.round((E.parse(c.to) - E.parse(c.from)) / 864e5) + 1, nWait = reps().filter(r => r.camp === c.id && r.status === 'wait').length;
      const per = {};
      ok.forEach(r => crew(r).forEach(id => { per[id] = per[id] || { days: new Set(), c: {} }; per[id].days.add(r.date); c.infr.forEach(i => { per[id].c[i.id] = (per[id].c[i.id] || 0) + +(r.counts[i.id] || 0); }); }));
      const ids = Object.keys(per).sort((a, b) => total(per[b].c) - total(per[a].c) || a.localeCompare(b, 'fr', { numeric: true }));
      // en-tête stylisé (titre, période, lieux, motifs…) : libellé en A, valeur fusionnée de B à la dernière colonne
      const top = (sub, w) => {
        const last = L(w - 1);
        const rows = [[{ v: `CAMPAGNE — ${c.title.toUpperCase()}`, s: 'title' }], [{ v: sub, s: 'sub' }], null], merges = [`A1:${last}1`, `A2:${last}2`], heights = { 0: 34, 1: 20 };
        const line = (lab, val, h) => { const r = rows.length; rows.push([{ v: lab, s: 'label' }, { v: val, s: 'value' }].concat(Array(w - 2).fill({ v: '', s: 'value' }))); merges.push(`B${r + 1}:${last}${r + 1}`); if (h) heights[r] = h; };
        line('Période', `du ${dmy(c.from)} au ${dmy(c.to)} (${nDays} jour${nDays > 1 ? 's' : ''}) — campagne ${status(c)}`);
        line(c.places.length > 1 ? 'Lieux' : 'Lieu', c.places.join(' · '), c.places.length > 2 ? 15 * Math.ceil(c.places.length / 2) : 0);
        line('Motifs de verbalisation', c.infr.map((i, k) => `${k + 1}. ${i.label}`).join('\n'), Math.max(15, 15 * nI));
        line('Agents concernés', c.agents && c.agents.length ? c.agents.join(', ') : 'Campagne ouverte à tous les agents');
        line('Bilan validé', `${total(t)} verbalisation${total(t) > 1 ? 's' : ''} · ${ok.length} déclaration${ok.length > 1 ? 's' : ''} d'équipage · ${ids.length} fonctionnaire${ids.length > 1 ? 's' : ''}${nWait ? ` — ${nWait} déclaration${nWait > 1 ? 's' : ''} en attente de validation, non comptée${nWait > 1 ? 's' : ''}` : ''}`);
        line('Campagne lancée par', `${c.by}${c.at ? ' le ' + dmy(dayOf(c.at)) : ''} · document édité le ${stamp} par ${by()}`);
        rows.push(null);
        return { rows, merges, heights };
      };
      const th = list => list.map(v => ({ v, s: 'th' }));
      const sumRow = (r0, r1, firstCol, label) => { const row = [{ v: label, s: 'totl' }]; for (let k = 1; k < firstCol; k++) row.push({ v: '', s: 'totl' });
        for (let k = firstCol; k < firstCol + nI + 1; k++) row.push(r1 >= r0 ? { f: `SUBTOTAL(9,${L(k)}${r0}:${L(k)}${r1})`, s: 'tot' } : { v: 0, s: 'tot' }); return row; };

      // 1. Bilan par fonctionnaire
      const s1 = top('Bilan par fonctionnaire', W);
      s1.rows.push([{ v: 'Total par motif', s: 'sub' }]);
      s1.rows.push(th(['', ...c.infr.map(i => i.label), 'Total']));
      s1.rows.push([{ v: 'Campagne', s: 'totl' }, ...c.infr.map(i => ({ v: t[i.id], s: 'tot' })), { v: total(t), s: 'tot' }]);
      s1.rows.push(null);
      s1.rows.push([{ v: 'Par fonctionnaire (une déclaration d\'équipage compte pour chacun de ses membres)', s: 'sub' }]);
      const h1 = s1.rows.length;
      s1.rows.push(th(['Fonctionnaire', ...c.infr.map(i => i.label), 'Total', 'Jours de participation']));
      ids.forEach(id => { const r = s1.rows.length + 1; s1.rows.push([{ v: id, s: 'tdc' }, ...c.infr.map(i => per[id].c[i.id] || 0), { f: `SUM(B${r}:${L(nI)}${r})`, s: 'tot' }, per[id].days.size]); });
      const f1 = `A${h1 + 1}:${L(nI + 2)}${s1.rows.length}`;
      s1.heights[h1] = 46; s1.heights[h1 - 4] = 46;

      // 2. Détail par fonctionnaire et par jour (une ligne par agent et par déclaration) : tri par date ou par agent
      const s2 = top('Détail — qui a verbalisé, quand et combien', 7 + nI);
      s2.rows.push([{ v: 'Trier ou filtrer : flèches des en-têtes (date, fonctionnaire, motif…)', s: 'note' }]);
      const h2 = s2.rows.length;
      s2.rows.push(th(['Date', 'Jour', 'Fonctionnaire', 'Avec', ...c.infr.map(i => i.label), 'Total', 'Validée par', 'Remarque']));
      ok.forEach(r => crew(r).forEach(id => { const n = s2.rows.length + 1;
        s2.rows.push([{ date: r.date }, { v: wd(r.date), s: 'tdc' }, { v: id, s: 'tdc' }, crew(r).filter(x => x !== id).join(' + ') || 'seul', ...c.infr.map(i => +(r.counts[i.id] || 0)), { f: `SUM(E${n}:${L(3 + nI)}${n})`, s: 'tot' }, { v: r.dec.by, s: 'tdc' }, r.note ? r.note : { v: '', s: 'td' }]); }));
      const f2 = `A${h2 + 1}:${L(6 + nI)}${s2.rows.length}`;
      s2.heights[h2] = 46; s2.merges.push(`A${h2}:${L(6 + nI)}${h2}`);

      // 3. Par déclaration (équipage) : le total de la campagne, chaque PV compté une seule fois
      const s3 = top('Déclarations d\'équipage — chaque verbalisation comptée une fois', 6 + nI);
      const h3 = s3.rows.length;
      s3.rows.push(th(['Date', 'Jour', 'Équipage', ...c.infr.map(i => i.label), 'Total', 'Validée par', 'Remarque']));
      ok.forEach(r => { const n = s3.rows.length + 1;
        s3.rows.push([{ date: r.date }, { v: wd(r.date), s: 'tdc' }, crew(r).join(' + '), ...c.infr.map(i => +(r.counts[i.id] || 0)), { f: `SUM(D${n}:${L(2 + nI)}${n})`, s: 'tot' }, { v: r.dec.by, s: 'tdc' }, r.note ? r.note : { v: '', s: 'td' }]); });
      const f3 = `A${h3 + 1}:${L(5 + nI)}${s3.rows.length}`;
      if (ok.length) s3.rows.push(sumRow(h3 + 2, s3.rows.length, 3, 'Total'));
      s3.heights[h3] = 46;

      const wInf = c.infr.map(i => Math.min(28, Math.max(12, Math.ceil(i.label.length / 2.2))));
      const book = Xlsx.build([
        { name: 'Bilan', ...s1, cols: [24, ...wInf, 10, 14].concat(Array(Math.max(0, W - nI - 3)).fill(12)), filter: ids.length ? f1 : null },
        { name: 'Détail par agent', ...s2, cols: [24, 7, 13, 16, ...wInf, 9, 12, 28], filter: ok.length ? f2 : null, freeze: h2 + 1 },
        { name: 'Par équipage', ...s3, cols: [24, 7, 18, ...wInf, 9, 12, 28], filter: ok.length ? f3 : null, freeze: h3 + 1 },
      ], { title: c.title });
      return { c, n: total(t), bytes: book, name: `Campagne ${c.title.replace(/[^\wÀ-ÿ -]+/g, ' ').replace(/\s+/g, ' ').trim()} ${today()}.xlsx` };
    },
    cpcsv(el) {
      const c = byId(el.dataset.c); if (!c) return;
      const q = s => `"${String(s).replace(/"/g, '""')}"`;
      const lines = [['Date', 'Équipage', ...c.infr.map(i => i.label), 'Total', 'Validée par'].map(q).join(';')];
      okReps(c).sort((a, b) => a.date.localeCompare(b.date)).forEach(r => lines.push([dmy(r.date), crew(r).join(' + '), ...c.infr.map(i => +(r.counts[i.id] || 0)), total(r.counts), r.dec.by].map(q).join(';')));
      download(`campagne-${c.title.replace(/[^\wÀ-ÿ-]+/g, '_')}.csv`, '﻿' + lines.join('\r\n'), 'text/csv');
    },
  };
  async function decide(rid, ok, note) {
    await Sync.refresh(true);
    const r = reps().find(x => x.id === rid);
    if (!r || r.status !== 'wait') { render(); return toast('Déclaration déjà traitée'); }
    r.status = ok ? 'ok' : 'no'; r.dec = { by: by(), at: new Date().toISOString(), note: note || '' };
    const c = byId(r.camp);
    E.log(state, by(), 'Campagne', `${c ? c.title : ''} : déclaration de ${crew(r).join(' + ')} (${r.date}) ${ok ? 'validée' : 'refusée'}`);
    commit(`Campagne : déclaration ${ok ? 'validée' : 'refusée'}`); render(); toast(ok ? 'Déclaration validée' : 'Déclaration refusée');
  }
  // « Tous les agents » décoché : on affiche le choix des agents
  document.addEventListener('change', e => { if (e.target.id === 'cpAll') $('#cpAgBox').hidden = e.target.checked; });

  // ---------- notifications ----------
  function notifHtml() {
    if (isGrade()) {
      const n = pending().length;
      return n ? `<div class="card"><h2>Campagnes — à valider (${n})</h2><button class="btn primary wide" data-act="go" data-p="campagnes">Ouvrir les campagnes</button></div>` : '';
    }
    const list = myDecided().filter(r => !isClr(seenKey(r))).slice(-20).reverse(), s = seen();
    return list.length ? `<div class="card"><h2>Mes campagnes</h2><ul class="list">${list.map(r => repLi(r, s.has(seenKey(r)))).join('')}</ul></div>` : '';
  }
  // v2.1.7 : ✕ sur une réponse déjà vue ; toutes les réponses restent dans les archives des notifications
  const repLi = (r, x) => { const c = byId(r.camp); return `<li><span><span class="nline"><b>${esc(c ? c.title : 'Campagne')}</b> · ${dm(r.date)}</span><small style="display:block">${repStatus(r)}</small></span>${x ? xBtn(seenKey(r)) : ''}</li>`; };
  HOOKS.notifClear.push(() => { if (isGrade() || !ui.me) return []; const s = seen(); return myDecided().filter(r => s.has(seenKey(r)) && !isClr(seenKey(r))).map(seenKey); });
  HOOKS.notifArch.push(() => isGrade() || !ui.me ? [] : myDecided().map(r => ({ at: (r.dec && r.dec.at) || r.at, html: repLi(r, false) })));

  const CSS = `.cphead { display: flex; align-items: center; gap: 8px; } .cphead b { flex: 1; font-size: 16px; }
    .cpst { font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 10px; background: var(--card2); color: var(--muted); }
    .cpst-encours { background: rgba(61,220,151,.16); color: var(--ok); } .cpst-venir { background: rgba(79,140,255,.16); color: #9fc0ff; }
    .cpchips { display: flex; flex-wrap: wrap; gap: 5px; margin: 0 0 4px; } .cpchips span { font-size: 12px; padding: 2px 8px; border-radius: 8px; background: var(--card2); }
    .cpchips .cpinf { background: rgba(216,15,38,.16); color: #ffb0b8; }
    .cpRows { display: flex; flex-direction: column; gap: 6px; margin: -2px 0 6px; } .cpadd { margin: 0 0 12px; }
    .cptot { display: flex; flex-wrap: wrap; gap: 8px; margin: 10px 0; } .cptot div { flex: 1; min-width: 90px; background: var(--card2); border-radius: 12px; padding: 8px 10px; text-align: center; }
    .cptot b { display: block; font-size: 22px; } .cptot small { color: var(--muted); font-size: 11.5px; } .cptot .all { background: var(--chrome); color: #111; } .cptot .all small { color: #333; }
    .cparch { margin-top: 8px; } .cparch summary { font-size: 13.5px; } .cptable { overflow-x: auto; margin: 6px 0; border-radius: 10px; }
    .cptable .grid td, .cptable .grid th { min-width: 64px; }
    .cpstep { display: flex; align-items: center; gap: 6px; margin: 0 0 8px; } .cpstep span { flex: 1; font-size: 14px; }
    .cpstep input { width: 70px; text-align: center; padding: 8px; } .cpstep .btn { width: 40px; font-size: 17px; }
    html.jour .cpchips .cpinf { color: #a3160d; } html.jour .cptot .all { background: #000; color: #eee; } html.jour .cptot .all small { color: #ccc; }
    html.jour .cpst-venir { color: #1d4fb8; }
    .card .actions { flex-wrap: wrap; }
    .cpplus { flex: none; width: 42px; height: 42px; border: 0; border-radius: 50%; background: var(--chrome); color: #111; font-size: 24px; font-weight: 700; line-height: 1; box-shadow: 0 2px 6px rgba(0,0,0,.3); }
    .cpplus:disabled { opacity: .4; } html.jour .cpplus { background: #000; color: #eee; }`;
  addCss(CSS);

  // ---------- infractions : proposées pendant la saisie (« Infraction(s) constatée(s) ») ----------
  // Format proposé : « Libellé - Prévu par - Réprimé par - Montant € » ; on peut toujours écrire une infraction libre.
  const INFR_REF = [];   // rempli par le répertoire commun ci-dessous (plus de liste interne)
  // v2.0.1 : répertoire commun CIF 2.0 / SERVICE 2.0 (infractions.json, branche data, chiffré avec le code maître).
  // Une correction ou un ajout dans ce fichier vaut pour les deux applis.
  const INFR_LS = 'svc.infrDoc';   // v2.2.0 : répertoire lu dans le dépôt privé (repoGet)
  let infrBusy = false, infrAt = 0;
  async function infrOpen(doc) {
    if (!doc || !doc.enc) return null;   // v2.9.2 : fichier non chiffré refusé
    const key = await Crypt.getKey(doc.v === 2 ? 2 : 1); if (!key) return null;
    let buf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64ToBytes(doc.iv) }, key, b64ToBytes([].concat(doc.ct).join('')));
    if (doc.z === 'gzip') buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    return JSON.parse(new TextDecoder().decode(buf));
  }
  function infrUse(d) {
    if (!d || !Array.isArray(d.items) || !d.items.length) return false;
    const groups = new Map();
    d.items.forEach(e => {
      if (e.renvoi) return;
      const g = e.sec || e.chap;
      if (!groups.has(g)) groups.set(g, { g, chap: e.chap, note: e.sec ? e.chap : '', list: [] });
      groups.get(g).list.push([e.lib, e.prevu || '', e.reprime || '', e.montant != null ? e.montant : (e.trans || ''), e.comm || '']);
    });
    INFR_REF.splice(0, INFR_REF.length, ...groups.values());
    return true;
  }
  async function infrLoad() {
    if (infrBusy || Date.now() - infrAt < 10 * 60e3) return; infrBusy = true;
    try {
      let doc = null; try { doc = JSON.parse(lsGet(INFR_LS) || 'null'); } catch (e) {}
      try { const t = Sync.tk() ? await repoGet('infractions.json') : null; if (t) { const d = JSON.parse(t); if (d && d.enc) { doc = d; lsSet(INFR_LS, JSON.stringify(d)); } } } catch (e) {}
      let dec = doc ? await infrOpen(doc).catch(() => null) : null;
      if (dec && isGrade() && Sync.tk()) dec = await infrFixCR31(dec).catch(() => dec);
      if (dec && infrUse(dec)) {
        infrAt = Date.now();
        const a = document.activeElement; if (a && a.classList && a.classList.contains('cpIn')) showSug(a);
      }
    } finally { infrBusy = false; }
  }
  setTimeout(infrLoad, 3000);
  /* v2.8.4 : l'article 31 du Code de la route (stationnement interdit) ne vise que le stationnement, pas l'arrêt.
     Correction faite une fois dans le répertoire commun (CIF 2.0 et SERVICE 2.0) par le premier gradé qui l'ouvre :
     « (ou arrêt) » retiré des infractions prévues par le CR31. Le CR32 (gênant) et le CR32-1 (dangereux) gardent l'arrêt. */
  const isCR31 = e => /\bCR\s*\.?\s*31(?!\d)(?!\s*[-–]\s*\d+(?![\d°º]))/i.test(e.prevu || '');
  const noArret = t => String(t).replace(/\s*\((?:ou\s+)?(?:à\s+l')?arr[êe]t\)/gi, '').replace(/\b(arr[êe]t\s+ou\s+s)(tationnement)/gi, 'S$2').replace(/\s+ou\s+(?:à\s+l')?arr[êe]t\b/gi, '');
  async function infrFixCR31(d) {
    if (!d || !Array.isArray(d.items)) return d;
    let n = 0;
    d.items.forEach(e => { if (!isCR31(e)) return; ['lib', 'comm'].forEach(k => { if (e[k] && noArret(e[k]) !== e[k]) { e[k] = noArret(e[k]); n++; } }); });
    // intitulé de rubrique : seulement si toute la rubrique relève du CR31
    new Set(d.items.filter(isCR31).map(e => e.sec).filter(Boolean)).forEach(sec => { const L = d.items.filter(e => e.sec === sec && !e.renvoi); if (noArret(sec) !== sec && L.every(isCR31)) { L.forEach(e => { e.sec = noArret(sec); }); n++; } });
    if (!n) return d;
    const z = await new Response(new Blob([JSON.stringify(d)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
    const key = await Crypt.getKey(2), iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, z));
    const docN = { enc: 'AES-GCM', v: 2, z: 'gzip', iv: bytesToB64(iv), ct: bytesToB64(ct) };
    const m = await Sync.api(`contents/infractions.json?ref=${REPO.branch}`); if (!m.ok) return d;
    const body = { message: `Infractions : CR31 sans « arrêt » (${n} libellé${n > 1 ? 's' : ''}) — ${by()}`, content: b64enc(JSON.stringify(docN)), branch: REPO.branch, sha: (await m.json()).sha };
    const r = await Sync.api('contents/infractions.json', { method: 'PUT', body: JSON.stringify(body) });
    if (r.ok) lsSet(INFR_LS, JSON.stringify(docN));
    return d;
  }
  const euro = n => typeof n === 'number' ? (Number.isInteger(n) ? String(n) : n.toFixed(2)) + '€' : String(n || '');
  const infrTxt = r => [r[0], r[1], r[2], euro(r[3])].filter(Boolean).join(' - ');
  const norm = t => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\(ou arret\)/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  // proposition : la saisie est le début d'une famille (« stationnement int… ») ou des mots du libellé (« trottoir », « bus »)
  function infrSug(q) {
    const n = norm(q), words = n.split(' ').filter(Boolean), out = [];
    if (!n && INFR_REF.some(g => g.chap)) {   // champ vide : une ligne par grand chapitre du memento
      const ch = new Map(); INFR_REF.forEach(g => { if (!ch.has(g.chap)) ch.set(g.chap, { g: g.chap, chap: g.chap, note: '', list: [] }); ch.get(g.chap).list.push(...g.list); });
      return [...ch.values()].map(grp => ({ grp, items: [] }));
    }
    INFR_REF.forEach(grp => {
      const gn = norm(grp.g), cn = norm(grp.chap || '');
      const items = grp.list.filter(r => {
        if (!n) return false;
        const ln = norm(r[0]);
        return ln.startsWith(n) || gn.startsWith(n) || (cn && cn.startsWith(n)) || words.every(w => ln.includes(w));
      });
      if (items.length || (!n)) out.push({ grp, items: n ? items : [] });
    });
    return out;
  }
  function showSug(inp) {
    const row = inp.closest('.carow'); if (!row) return;
    let box = row.nextElementSibling && row.nextElementSibling.classList.contains('cpsug') ? row.nextElementSibling : null;
    const res = infrSug(inp.value);
    if (!res.length || (inp.value.trim() && !res.some(x => x.items.length)) || INFR_REF.some(g => g.list.some(r => infrTxt(r) === inp.value))) { if (box) box.remove(); return; }
    if (!box) { box = document.createElement('div'); box.className = 'cpsug'; row.after(box); }
    box.innerHTML = res.map(({ grp, items }) => `<div class="cpsg">${esc(grp.g)} <small>${items.length ? items.length + (grp.note ? ' · ' : '') : ''}${esc(grp.note)}</small></div>${
      items.length ? items.map(r => `<button type="button" class="cpsi" data-act="cpsugpick" data-v="${esc(infrTxt(r))}"><b>${esc(r[0])}</b><span>${esc([r[1], r[2], euro(r[3])].filter(Boolean).join(' · '))}</span>${r[4] ? `<small>${esc(r[4])}</small>` : ''}</button>`).join('')
        : `<button type="button" class="cpsi cpsg2" data-act="cpsugfam" data-v="${esc(grp.g)}">Voir les ${grp.list.length} « ${esc(grp.g.toLowerCase())} » ›</button>`}`).join('');
  }
  document.addEventListener('input', e => { if (e.target.classList && e.target.classList.contains('cpIn')) showSug(e.target); });
  document.addEventListener('focusin', e => { if (e.target.classList && e.target.classList.contains('cpIn')) { showSug(e.target); infrLoad(); } });
  document.addEventListener('click', e => { if (!e.target.closest('.cpsug, .cpIn')) document.querySelectorAll('.cpsug').forEach(b => b.remove()); });
  Object.assign(actions, {
    cpsugpick(el) { const box = el.closest('.cpsug'), inp = box && box.previousElementSibling && box.previousElementSibling.querySelector('.cpIn'); if (!inp) return; inp.value = el.dataset.v; box.remove(); },
    cpsugfam(el) { const box = el.closest('.cpsug'), inp = box && box.previousElementSibling && box.previousElementSibling.querySelector('.cpIn'); if (!inp) return; inp.value = el.dataset.v + ' '; inp.focus(); showSug(inp); },
  });
  addCss(`.cpsug { margin: -2px 0 8px; border: 1px solid var(--line, #444); border-radius: 12px; background: var(--card2); max-height: 320px; overflow: auto; }
    .cpsg { position: sticky; top: 0; z-index: 1; padding: 7px 12px; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .03em; background: var(--card2); border-bottom: 1px solid var(--line, #444); }
    .cpsg small { text-transform: none; font-weight: 400; opacity: .65; letter-spacing: 0; }
    .cpsi { display: block; width: 100%; text-align: left; padding: 8px 12px 8px 22px; border: 0; border-bottom: 1px solid var(--line, #333); background: none; color: inherit; font: inherit; cursor: pointer; }
    .cpsi:hover, .cpsi:focus { background: rgba(255,255,255,.07); } .cpsi b { display: block; font-size: 14px; font-weight: 600; }
    .cpsi span { font-size: 12.5px; opacity: .8; } .cpsi small { display: block; font-size: 11.5px; opacity: .6; margin-top: 1px; }
    .cpsg2 { font-size: 13.5px; opacity: .85; } html.jour .cpsi:hover { background: rgba(0,0,0,.06); }`);

  // ---------- branchement sur l'appli ----------
  PAGE_TITLES.campagnes = 'Campagnes';
  PAGES.campagnes = view;
  ICON.flag = '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>';
  const XMIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  Object.assign(ACTIONS, actions);
  /* v3.0.0 : les agents déclarent leurs PV et suivent les campagnes dans CIF 2.0 seulement ; ici, le côté gradés */
  HOOKS.drawerAll.push(go => isGrade() ? go('campagnes', 'flag', 'Campagnes', badge() || '') : '');
  HOOKS.notifCount.push(() => (isGrade() ? pending().length : 0));
  HOOKS.seen.push(markSeen);
  HOOKS.notifTop.push((...a) => isGrade() ? notifHtml(...a) : '');

  return { view, badge, pending, unseen, markSeen, notifHtml, actions };
})();
