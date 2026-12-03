/* SERVICE 2.0 — archives : les semaines de plus de 6 mois (26 semaines) sortent du fichier partagé pour qu'il reste léger.
   Elles sont rangées, chiffrées de la même façon, dans un fichier par année (branche « data », archive/AAAA.json)
   et restent consultables en lecture seule (menu ☰ → Archives). Les compteurs CA / RC de l'année sont conservés.
   L'archivage se fait tout seul, depuis le téléphone d'un gradé qui peut enregistrer, environ une fois par mois. */
'use strict';
PAGE_TITLES.archives = 'Archives';
const ARCH_BATCH = 28;   // on attend d'avoir 4 semaines à archiver avant de le faire (un envoi par mois environ)
const archPath = y => `archive/${y}.json`;
const archCache = {};    // année → { weeks, locks, edits } déjà lue
let archBusy = false;

// lecture d'une année d'archives (null si elle n'existe pas)
async function archRead(y, withSha) {
  if (Sync.tk()) {
    const r = await Sync.api(`contents/${archPath(y)}?ref=${REPO.branch}`);
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    const data = await Crypt.decrypt(JSON.parse(b64dec(j.content)));
    return withSha ? { data, sha: j.sha } : data;
  }
  const r = await fetch(`https://raw.githubusercontent.com/${REPO.owner}/${REPO.repo}/${REPO.branch}/${archPath(y)}?t=${Date.now()}`, { cache: 'no-store' });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return Crypt.decrypt(JSON.parse(await r.text()));
}
// ajout à une année d'archives (fusion avec ce qui y est déjà ; une nouvelle tentative si un autre gradé écrit en même temps)
async function archWrite(y, part) {
  for (let essai = 0; essai < 3; essai++) {
    const cur = await archRead(y, true), data = cur ? cur.data : { weeks: {}, locks: {}, edits: {} };
    ['weeks', 'locks', 'edits'].forEach(k => { data[k] = Object.assign(data[k] || {}, part[k]); });
    const body = { message: `Archives ${y} — ${by()}`, content: b64enc(JSON.stringify(await Crypt.encrypt(data))), branch: REPO.branch };
    if (cur) body.sha = cur.sha;
    const r = await Sync.api(`contents/${archPath(y)}`, { method: 'PUT', body: JSON.stringify(body) });
    if (r.ok) { archCache[y] = data; return; }
    if (r.status !== 409 && r.status !== 422) throw new Error('HTTP ' + r.status);
  }
  throw new Error('archives occupées');
}

// archive ce qui a plus de 6 mois (gradé avec enregistrement partagé, planning à jour, rien en cours d'envoi)
async function maybeArchive() {
  if (archBusy || !isGrade() || !Sync.tk() || !Crypt.code || Sync.busy || Sync.pending.length || Sync.status !== 'ok') return;
  const cutoff = E.archCutoff(), oldest = Object.keys(state.weeks).sort()[0];
  if (!oldest || oldest >= E.addDays(cutoff, -ARCH_BATCH)) return;
  archBusy = true;
  try {
    await Sync.refresh(true);                                   // partir de la dernière version partagée
    const slice = E.archiveSlice(state, cutoff), years = Object.keys(slice);
    if (!years.length) return;
    for (const y of years) await archWrite(y, slice[y]);        // d'abord écrire les archives…
    const n = E.archiveApply(state, cutoff);                    // …puis seulement les retirer du planning
    E.log(state, by(), 'Archivage', `${n} semaine(s) avant le ${dmy(cutoff)} → archives ${years.join(', ')}`);
    commit(`Archivage avant le ${cutoff}`); render();
  } catch (e) { console.warn('[archives]', e); }
  finally { archBusy = false; }
}
setTimeout(maybeArchive, 20000);
setInterval(() => { if (document.visibilityState === 'visible') maybeArchive(); }, 3600000);

// ----- consultation -----
const archYears = () => {
  const ab = state.archBefore; if (!ab) return [];
  const out = []; for (let y = +ab.slice(0, 4); y >= 2026; y--) out.push(String(y));
  return out;
};
function viewArchives() {
  const years = archYears();
  if (!years.length) return '<div class="card empty">Aucune semaine archivée pour l\'instant. Les semaines de plus de 6 mois y seront rangées automatiquement.</div>';
  const y = ui.arY && years.includes(ui.arY) ? ui.arY : years[0], data = archCache[y];
  let h = `<div class="card"><h2>Semaines archivées</h2>
    <p class="hint">Les semaines de plus de 6 mois (avant le ${dmy(state.archBefore)}) sont rangées ici, chiffrées comme le reste, en lecture seule. Les compteurs CA / RC de l'année en tiennent toujours compte.</p>
    <div class="row"><label class="f">Année<select id="arY">${years.map(x => `<option ${x === y ? 'selected' : ''}>${x}</option>`).join('')}</select></label>`;
  if (data === undefined) {
    archRead(y).then(d => { archCache[y] = d || { weeks: {}, locks: {}, edits: {} }; render(); }).catch(e => { archCache[y] = { err: e.message }; render(); });
    archCache[y] = null;
  }
  if (!data) return h + '</div><p class="hint">Chargement…</p></div>';
  if (data.err) return h + `</div><p class="hint" style="color:var(--danger)">Lecture impossible : ${esc(data.err)}</p></div>`;
  const weeks = Object.keys(data.weeks || {}).sort().reverse();
  if (!weeks.length) return h + '</div><p class="hint">Rien d\'archivé pour cette année.</p></div>';
  const W = ui.arW && weeks.includes(ui.arW) ? ui.arW : weeks[0], wk = data.weeks[W];
  h += `<label class="f">Semaine<select id="arW">${weeks.map(x => `<option value="${x}" ${x === W ? 'selected' : ''}>du ${dmy(x)}</option>`).join('')}</select></label></div>
    ${ui.me ? `<label class="chk"><input type="checkbox" id="arMe" ${ui.arMe ? 'checked' : ''}> Seulement ${esc(ui.me)}</label>` : ''}</div>`;
  const ids = E.GROUPS.flatMap(g => state.order[g]).filter(id => wk.cells[id]).concat(Object.keys(wk.cells).filter(id => !E.allAgents(state).includes(id)));
  const show = ui.arMe && ui.me ? ids.filter(id => id === ui.me) : ids;
  h += `<div class="card"><h2>Semaine du ${dmy(W)}</h2><div class="tablewrap ar"><table class="grid"><thead><tr><th class="sticky">Agent</th>
    ${E.DAYS.map((_, d) => `<th>${dayLabel(W, d)}</th>`).join('')}</tr></thead><tbody>
    ${show.map(id => `<tr><th class="sticky">${esc(id)}</th>${wk.cells[id].map((c, d) => {
      const L = (data.locks || {})[E.key(id, E.addDays(W, d))];
      return `<td class="cell ${catClass(c)} ${L ? 'locked' : ''}"${L && L.motif ? ` data-tip="${esc('🔒 ' + L.motif)}"` : ''}>${esc(codeLabel(c))}</td>`; }).join('')}</tr>`).join('')}
    </tbody></table></div><p class="hint">Généré par ${esc(wk.by || '?')}${wk.generatedAt ? ' le ' + fmtDT(wk.generatedAt) : ''}.</p></div>`;
  return h;
}
PAGES.archives = viewArchives;
addCss(`.tablewrap.ar { max-height: 70vh; }`);
HOOKS.drawerAll.push(go => state.archBefore ? go('archives', 'clock', 'Archives') : '');
document.addEventListener('change', e => {
  if (e.target.id === 'arY') { ui.arY = e.target.value; ui.arW = null; render(); }
  else if (e.target.id === 'arW') { ui.arW = e.target.value; render(); }
  else if (e.target.id === 'arMe') { ui.arMe = e.target.checked; render(); }
});
// une semaine archivée dans le tableau principal : on renvoie vers les archives au lieu de « pas encore générée »
{ const base = notGenerated;
  notGenerated = function () {
    if (state.archBefore && ui.week < state.archBefore) return `<div class="card empty">Semaine archivée (plus de 6 mois).<br><button class="btn primary" data-act="arOpen">Voir dans les archives</button></div>`;
    return base();
  }; }
ACTIONS.arOpen = () => { ui.arY = ui.week.slice(0, 4); ui.arW = ui.week; ui.page = 'archives'; render(); };
