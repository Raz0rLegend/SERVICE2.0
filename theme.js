/* SERVICE 2.0 — affichage jour / nuit (repris de CIF 2.0).
   Auto : clair le jour, sombre la nuit ; bascule à l'aube et au crépuscule (soleil à 6° sous l'horizon),
   heures calculées sur l'appareil pour Monaco, sans connexion. Réglage : frise soleil / auto / lune en bas du menu ☰. */
'use strict';
window.Theme = (() => {
  const LAT = 43.7333, LNG = 7.4167, KEY = 'planningOp.theme';
  const rad = Math.PI / 180, DAYMS = 864e5, J1970 = 2440588, J2000 = 2451545, J0 = 0.0009, OB = rad * 23.4397;
  const toDays = d => d.valueOf() / DAYMS - 0.5 + J1970 - J2000, fromJ = j => new Date((j + 0.5 - J1970) * DAYMS);
  function sun(date, h = -6) {
    const lw = -LNG * rad, phi = LAT * rad, d = toDays(date);
    const n = Math.round(d - J0 - lw / (2 * Math.PI)), ds = J0 + lw / (2 * Math.PI) + n;
    const M = rad * (357.5291 + 0.98560028 * ds);
    const L = M + rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) + rad * 102.9372 + Math.PI;
    const dec = Math.asin(Math.sin(OB) * Math.sin(L));
    const noon = J2000 + ds + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
    const w = Math.acos((Math.sin(h * rad) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec)));
    const set = J2000 + J0 + (w + lw) / (2 * Math.PI) + n + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
    return { aube: fromJ(noon - (set - noon)), crep: fromJ(set) };
  }
  const mode = () => { try { return localStorage.getItem(KEY) || 'auto'; } catch (e) { return 'auto'; } };
  const isDay = (now = new Date()) => { const s = sun(now); return now >= s.aube && now < s.crep; };
  const hm = d => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  function apply() {
    const m = mode(), day = m === 'jour' || (m === 'auto' && isDay());
    document.documentElement.classList.toggle('jour', day);
    const meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.setAttribute('content', day ? '#ffffff' : '#1e1e1e');
  }
  const LABELS = { auto: 'Auto', jour: 'Jour', nuit: 'Nuit' };
  function set(m) { try { localStorage.setItem(KEY, m); } catch (e) {} apply(); }
  function next() { const o = ['auto', 'jour', 'nuit'], m = o[(o.indexOf(mode()) + 1) % 3]; set(m); return m; }
  function hint() {
    const m = mode(), s = sun(new Date());
    return m === 'auto' ? `Auto : clair de ${hm(s.aube)} à ${hm(s.crep)}, sombre ensuite (Monaco)` : m === 'jour' ? 'Toujours clair' : 'Toujours sombre';
  }
  // Menu ☰ : petite frise discrète en bas — soleil (toujours clair), auto, lune (toujours sombre)
  const ICO = {
    jour: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    auto: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" stroke="none"/>',
    nuit: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  };
  const TITLES = { jour: 'Toujours clair', auto: 'Automatique (jour / nuit)', nuit: 'Toujours sombre' };
  function seg() {
    const m = mode();
    return `<div class="tseg" role="group" aria-label="Affichage jour / nuit">${['jour', 'auto', 'nuit'].map(k =>
      `<button type="button" data-tm="${k}" class="${k === m ? 'on' : ''}" title="${TITLES[k]}" aria-label="${TITLES[k]}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICO[k]}</svg></button>`).join('')}</div>`;
  }
  const CSS = `#drawer aside { display: flex; flex-direction: column; }
    .ditem[data-act="theme"] { display: none !important; }
    .tseg { display: flex; gap: 2px; padding: 3px; border-radius: 999px; background: var(--card2); border: 1px solid var(--line); }
    .tseg button { width: 40px; height: 30px; border: 0; border-radius: 999px; background: none; color: var(--muted); display: grid; place-items: center; }
    .tseg button svg { width: 17px; height: 17px; }
    .tseg button.on { background: var(--chrome, #ddd); color: #111; box-shadow: 0 1px 3px rgba(0,0,0,.3); }
    html.jour .tseg button.on { background: #000; color: #eee; }
    .tseg-wrap { margin-top: auto; padding: 18px 0 2px; display: flex; flex-direction: column; align-items: center; gap: 6px; }
    .tseg-wrap small { font-size: 11px; color: var(--muted); }`;
  function mountSeg() {
    const body = document.getElementById('drawerBody');
    if (!body || body.querySelector('.tseg')) return;
    body.insertAdjacentHTML('beforeend', `<div class="tseg-wrap">${seg()}<small>${hint()}</small></div>`);
  }
  document.addEventListener('DOMContentLoaded', () => {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const body = document.getElementById('drawerBody');
    if (body) new MutationObserver(mountSeg).observe(body, { childList: true });
  });
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.tseg [data-tm]'); if (!b) return;
    set(b.dataset.tm);
    const w = b.closest('.tseg-wrap'); if (w) w.outerHTML = `<div class="tseg-wrap">${seg()}<small>${hint()}</small></div>`;
  });

  apply();
  setInterval(apply, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) apply(); });
  return { mode, set, next, apply, hint, label: () => LABELS[mode()], sun };
})();
