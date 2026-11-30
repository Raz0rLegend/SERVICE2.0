/* SERVICE 2.0 — affichage jour / nuit (repris de CIF 2.0).
   Auto : clair le jour, sombre la nuit ; bascule à l'aube et au crépuscule (soleil à 6° sous l'horizon),
   heures calculées sur l'appareil pour Monaco, sans connexion. Réglage : Auto / Jour / Nuit (menu ☰ → Affichage). */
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
  apply();
  setInterval(apply, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) apply(); });
  return { mode, set, next, apply, hint, label: () => LABELS[mode()], sun };
})();
