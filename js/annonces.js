/* SERVICE 2.0 — annonces : une notification dans la 🔔 pour tout le monde quand une nouveauté sort.
   Pour en publier une nouvelle : ajouter un élément en tête de ANNONCES (id unique, date). Chaque téléphone la compte
   dans la cloche jusqu'à ce que la page des notifications soit ouverte ; elle reste affichée en haut de cette page 14 jours. */
'use strict';
const ANNONCES = [
  {
    id: '2026-12-03-nouveautes', date: '2026-12-03',
    title: 'Nouveau dans SERVICE 2.0',
    items: [
      ['bourse', 'Bourse aux échanges : tu proposes un jour « contre un matin, un après-midi ou un repos », et l\'appli te montre tout de suite les échanges qui collent'],
      ['souhaits', 'Souhaits de repos : un calendrier du mois, coche autant de jours que tu veux, la génération essaie de les respecter'],
      ['feuille', 'Feuille de service du jour, imprimable'],
      ['archives', 'Archives : les semaines de plus de 6 mois restent consultables'],
    ],
  },
];
const AN_SEEN = 'planningOp.anSeen';
const anSeen = () => { try { return new Set(JSON.parse(lsGet(AN_SEEN) || '[]')); } catch (e) { return new Set(); } };
const anNew = () => { const s = anSeen(); return ANNONCES.filter(a => !s.has(a.id)); };

HOOKS.notifCount.push(() => anNew().length);
HOOKS.seen.push(() => { const s = anSeen(); ANNONCES.forEach(a => s.add(a.id)); lsSet(AN_SEEN, JSON.stringify([...s].slice(-50))); });
// en haut de la page des notifications, pendant 14 jours après sa sortie
HOOKS.notifTop.unshift(() => ANNONCES.filter(a => E.addDays(a.date, 14) >= E.todayISO()).map(a => `<div class="card an"><h2>✨ ${esc(a.title)}</h2><ul class="list">${a.items.map(([p, t]) =>
  `<li><span>${esc(t)}</span>${PAGES[p] && (!GRADE_PAGES.includes(p) || isGrade()) ? `<button class="btn small" data-act="go" data-p="${p}">Voir</button>` : ''}</li>`).join('')}</ul></div>`).join(''));
addCss(`.card.an { border-left: 5px solid var(--accent); } .card.an h2 { color: var(--text); } .card.an li { display: flex; justify-content: space-between; align-items: center; gap: 8px; }`);
