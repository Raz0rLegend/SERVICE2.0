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
  const active = c => c.from <= today() && today() <= c.to;
  const status = c => c.to < today() ? 'terminée' : c.from > today() ? 'à venir' : 'en cours';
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
        <label class="f">Infraction(s) constatée(s)</label>${rowsBox('cpIn', 'ex. Stationnement gênant', [])}
        <button class="tb blue cpadd" data-act="cpadd" data-cls="cpIn" data-ph="Autre infraction">＋ Infraction</button>
        <label class="chk"><input type="checkbox" id="cpAll" checked> Tous les agents peuvent y participer</label>
        <div id="cpAgBox" hidden><label class="f">Agents intervenants</label>${rowsBox('cpAg', '', [])}
          <button class="tb blue cpadd" data-act="cpadd" data-cls="cpAg">＋ Agent</button></div>
        <button class="btn primary wide" data-act="cpcreate">Lancer la campagne</button>
        <p class="hint">Les agents concernés voient la campagne et déclarent leur participation (équipier, jour, nombre de verbalisations par infraction). Tu valides ou refuses chaque déclaration ; seuls les gradés voient l'archive.</p>`);
    }
    const list = camps().filter(c => isGrade() || forMe(c)).filter(c => isGrade() || c.to >= E.addDays(today(), -7))
      .sort((a, b) => (a.to < today()) - (b.to < today()) || a.from.localeCompare(b.from));
    if (!list.length) h += `<div class="card empty">Aucune campagne${isGrade() ? '' : ' en cours pour toi'}.</div>`;
    list.forEach(c => { h += isGrade() ? cardGrade(c) : cardAgent(c); });
    if (isGrade() && Sync.tk()) h += `<div class="actions" style="justify-content:flex-start"><button class="btn small" data-act="cprecup">Récupérer une campagne supprimée…</button></div>`;
    return h;
  }
  const head = (c, plus) => `<div class="cphead"><b>${esc(c.title)}</b><span class="cpst cpst-${status(c).replace(/\W/g, '')}">${status(c)}</span>${plus || ''}</div>
    <div class="hint" style="margin:2px 0 6px">du ${dmy(c.from)} au ${dmy(c.to)} · lancée par ${esc(c.by)}</div>
    <div class="cpchips">${c.places.map(p => `<span>📍 ${esc(p)}</span>`).join('')}${c.infr.map(i => `<span class="cpinf">${esc(i.label)}</span>`).join('')}</div>
    <div class="hint">${c.agents && c.agents.length ? 'Agents : ' + c.agents.join(', ') : 'Ouverte à tous les agents'}</div>`;
  const countsTxt = (c, counts) => c.infr.filter(i => +(counts[i.id] || 0)).map(i => `${esc(i.label)} × ${+counts[i.id]}`).join(' · ') || 'aucune verbalisation';
  const repStatus = r => r.status === 'wait' ? '⏳ En attente de validation' : `${r.status === 'ok' ? '✅ Validée' : '❌ Refusée'} par ${esc(r.dec.by)}${r.dec.note ? ' — ' + esc(r.dec.note) : ''}`;

  function cardAgent(c) {
    const mine = reps().filter(r => r.camp === c.id && crew(r).includes(ui.me)).sort((a, b) => b.date.localeCompare(a.date));
    const canSend = !!Sync.tk() && !!Crypt.code;
    return `<div class="card">${head(c, active(c) ? `<button class="cpplus" data-act="cppart" data-c="${c.id}" ${canSend ? '' : 'disabled'} aria-label="Déclarer ma participation" title="Déclarer ma participation">＋</button>` : '')}
      ${canSend ? '' : '<p class="hint" style="color:var(--danger)">Envoi impossible sur ce téléphone (enregistrement partagé non activé).</p>'}
      ${mine.length ? `<h3 class="sub">Mes participations</h3><ul class="list">${mine.map(r => `<li><span><b>${E.DAYS[(E.parse(r.date).getUTCDay() + 6) % 7]} ${dm(r.date)}</b>${r.with && r.with.length ? ' · avec ' + r.with.join(', ') : ''}${r.by !== ui.me ? ` · déclarée par ${r.by}` : ''}
        <br><small>${countsTxt(c, r.counts)}</small><br><small>${repStatus(r)}</small></span>
        ${r.status === 'wait' && r.by === ui.me ? `<button class="btn small danger" data-act="cpcancel" data-r="${r.id}">Annuler</button>` : ''}</li>`).join('')}</ul>` : ''}</div>`;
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
          ${dupe(r) ? '<br><small style="color:var(--warn)">⚠ Un membre de cet équipage a déjà déclaré ce jour-là</small>' : ''}</span>
          <span class="rqb"><button class="btn small primary" data-act="cpok" data-r="${r.id}">Valider</button><button class="btn small danger" data-act="cpno" data-r="${r.id}">Refuser</button></span></li>`).join('')}</ul>` : ''}
      <details class="cparch"><summary>Archive — qui a verbalisé et combien (${ok.length} déclaration${ok.length > 1 ? 's' : ''} validée${ok.length > 1 ? 's' : ''})</summary>
        ${ids.length ? `<div class="cptable"><table class="grid"><thead><tr><th class="sticky">Agent</th>${c.infr.map(i => `<th>${esc(i.label)}</th>`).join('')}<th>Total</th><th>Jours</th></tr></thead><tbody>
          ${ids.map(id => `<tr><th class="sticky">${id}</th>${c.infr.map(i => `<td>${per[id].c[i.id] || 0}</td>`).join('')}<td><b>${total(per[id].c)}</b></td><td>${per[id].n}</td></tr>`).join('')}</tbody></table></div>
          <p class="hint">Une déclaration compte pour chaque membre de l'équipage ; le total de la campagne, lui, ne la compte qu'une fois.</p>
          <ul class="list">${ok.slice().sort((a, b) => b.date.localeCompare(a.date)).map(r => `<li><span><b>${dm(r.date)}</b> · ${crew(r).join(' + ')}<br><small>${countsTxt(c, r.counts)} — validée par ${esc(r.dec.by)}</small></span></li>`).join('')}</ul>` : '<p class="hint">Rien de validé pour l\'instant.</p>'}
      </details>
      <div class="actions">${ok.length ? `<button class="btn small" data-act="cpcsv" data-c="${c.id}">Exporter (.csv)</button>` : ''}
        ${c.to >= today() ? `<button class="btn small" data-act="cpend" data-c="${c.id}">Clôturer aujourd'hui</button>` : ''}
        <button class="btn small danger" data-act="cpdelc" data-c="${c.id}">Supprimer</button></div></div>`;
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
      ${c.infr.map(i => `<div class="cpstep"><span>${esc(i.label)}</span><button class="btn small" data-act="cpstep" data-i="${i.id}" data-d="-1" aria-label="Moins">−</button>
        <input type="number" min="0" max="999" value="0" class="cpN" data-i="${i.id}" inputmode="numeric"><button class="btn small" data-act="cpstep" data-i="${i.id}" data-d="1" aria-label="Plus">＋</button></div>`).join('')}
      <label class="f">Remarque (facultatif)<input id="cpNote" maxlength="120"></label>
      <div class="actions"><button class="btn" data-act="close">Annuler</button><button class="btn primary" data-act="cpsend" data-c="${c.id}">Envoyer au gradé</button></div>`);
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
      c.to = today() < c.from ? c.from : today(); E.log(state, by(), 'Campagne', `${c.title} clôturée`); commit(`Campagne ${c.title} clôturée`); render();
    },
    // « Supprimer » : on propose d'abord de clôturer (l'archive et les statistiques sont gardées)
    cpdelc(el) {
      const c = byId(el.dataset.c); if (!c) return;
      const ended = c.to < today(), n = okReps(c).length;
      openModal(`<h3>${esc(c.title)}</h3>
        <p>${ended ? 'Cette campagne est terminée : elle reste consultable avec son archive et ses statistiques.' : 'Tu veux arrêter la campagne ou l\'effacer ?'}</p>
        <ul class="list">
          <li><span><b>${ended ? 'La garder' : 'Clôturer aujourd\'hui'}</b><br><small>${ended ? 'Rien ne change.' : 'Les agents ne peuvent plus déclarer ; l\'archive et les statistiques restent consultables (export .csv possible).'}</small></span></li>
          <li><span><b>Supprimer définitivement</b><br><small>La campagne, ses ${n} déclaration${n > 1 ? 's' : ''} validée${n > 1 ? 's' : ''} et ses statistiques sont effacées pour tout le monde.</small></span></li></ul>
        <div class="actions"><button class="btn" data-act="close">Annuler</button>
          <button class="btn danger" data-act="cpdelgo" data-c="${c.id}">Supprimer définitivement</button>
          ${ended ? '<button class="btn primary" data-act="close">La garder</button>' : `<button class="btn primary" data-act="cpendgo" data-c="${c.id}">Clôturer aujourd'hui</button>`}</div>`);
    },
    cpendgo(el) {
      const c = byId(el.dataset.c); if (!c) return closeModal();
      c.to = today() < c.from ? c.from : today(); E.log(state, by(), 'Campagne', `${c.title} clôturée`); commit(`Campagne ${c.title} clôturée`);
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
          const old = await Crypt.decrypt(JSON.parse(await f.text()));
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
    commit(`Campagne : déclaration ${ok ? 'validée' : 'refusée'}`); render(); toast(ok ? '✅ Déclaration validée' : 'Déclaration refusée');
  }
  // « Tous les agents » décoché : on affiche le choix des agents
  document.addEventListener('change', e => { if (e.target.id === 'cpAll') $('#cpAgBox').hidden = e.target.checked; });

  // ---------- notifications ----------
  function notifHtml() {
    if (isGrade()) {
      const n = pending().length;
      return n ? `<div class="card"><h2>🚩 Campagnes — à valider (${n})</h2><button class="btn primary wide" data-act="go" data-p="campagnes">Ouvrir les campagnes</button></div>` : '';
    }
    const list = myDecided().slice(-20).reverse();
    return list.length ? `<div class="card"><h2>🚩 Mes campagnes</h2><ul class="list">${list.map(r => { const c = byId(r.camp);
      return `<li><span><b>${esc(c ? c.title : 'Campagne')}</b> · ${dm(r.date)}<br><small>${repStatus(r)}</small></span></li>`; }).join('')}</ul></div>` : '';
  }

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

  // ---------- branchement sur l'appli ----------
  PAGE_TITLES.campagnes = 'Campagnes';
  PAGES.campagnes = view;
  ICON.flag = '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>';
  Object.assign(ACTIONS, actions);
  HOOKS.drawerAll.push(go => go('campagnes', 'flag', 'Campagnes', badge() || ''));
  HOOKS.notifCount.push(() => (isGrade() ? pending().length : unseen()));
  HOOKS.seen.push(markSeen);
  HOOKS.notifTop.push(notifHtml);

  return { view, badge, pending, unseen, markSeen, notifHtml, actions };
})();
