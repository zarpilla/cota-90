/**
 * Estadístiques anònimes per al panell de Mala Herba Soft: quantes partides es comencen o es continuen, a quines sales
 * s'entra, a quines es demana una pista, quines es fan (per veure on s'encalla la gent) i quanta estona es juga. El panell
 * només suma comptadors per dia; no hi ha cap identificador. La mateixa regla que Vesper (vol/src/estadistiques.ts) i les aventures.
 *
 * Res no es desa al dispositiu, i no s'envia res des d'un robot o un navegador automatitzat, ni des de localhost, ni quan el
 * joc es juga sol (?demo) o s'obre una sala solta (?sala) o les escenes (?escenes). Si el navegador demana no ser seguit (Global Privacy Control o Do
 * Not Track), només s'avisa que es comença o es continua una partida. Ho diu l'avís legal (malaherbasoft/app/pages/
 * avis-legal.vue): si canvia una cosa, ha de canviar l'altra.
 * Cada avís diu també d'on es juga (`o`): la web, itch.io o un altre lloc.
 *
 * Comú amb l'Orbital Aqua (src/comu.ts), que hi diu el seu nom amb `statsJoc` (al panell, el joc ha de ser a panell/src/games.ts).
 */

/** Adreça completa: el joc pot ser a malaherbasoft.cat, a itch.io o a l'escriptori. */
const ENDPOINT = 'https://malaherbasoft.cat/api/e';
let joc = 'resclosa-90';
/** Quin joc envia els avisos (per defecte, Cota 90, que hi continua sortint amb el nom d'abans, `resclosa-90`, per no partir el recompte). */
export function statsJoc(id: string): void { joc = id; }
/** Sense cap tecla, clic ni toc durant aquesta estona, el temps deixa de comptar. */
const INACTIU_MS = 2 * 60_000;

const navegador = navigator as Navigator & { globalPrivacyControl?: boolean };
const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
const robot = navegador.webdriver === true || /bot\b|crawl|spider|slurp|headless|lighthouse/i.test(navegador.userAgent);
const prova = ['demo', 'sala', 'escenes', 'tram', 'prototip'].some((p) => new URLSearchParams(location.search).has(p));
const desactivat = import.meta.env.DEV || local || robot || prova;
/** Demana no ser seguit: només es compta la partida (nova o continuada). */
const nomesPartida = navegador.globalPrivacyControl === true || navegador.doNotTrack === '1';

/** D'on es juga, per l'adreça de la pàgina (itch.io serveix els jocs des de html-classic.itch.zone). */
const origen = /(^|\.)itch\.(zone|io)$/.test(location.hostname) ? 'itch' : /(^|\.)malaherbasoft\.cat$/.test(location.hostname) ? 'web' : 'altres';

function envia(ev: 'nova' | 'continua' | 'missio' | 'fase' | 'temps', v: string | number = ''): void {
  if (desactivat || (nomesPartida && ev !== 'nova' && ev !== 'continua')) return;
  const cos = JSON.stringify({ joc, ev, v: String(v), o: origen });
  // sendBeacon arriba encara que es tanqui la pestanya; si no hi és, fetch amb keepalive.
  if (navegador.sendBeacon?.(ENDPOINT, new Blob([cos], { type: 'text/plain' }))) return;
  fetch(ENDPOINT, { method: 'POST', body: cos, keepalive: true, mode: 'no-cors' }).catch(() => {});
}

// --- Temps de joc: amb la pestanya visible i alguna acció recent; s'envia en amagar-la o tancar-la ---
let actiu = false, acumulat = 0, desDe: number | null = null, darreraAccio = 0;

function talla(ara = Date.now()): void {
  if (desDe === null) return;
  acumulat += Math.max(0, Math.min(ara, darreraAccio + INACTIU_MS) - desDe);
  desDe = ara - darreraAccio < INACTIU_MS ? ara : null;
}
function buidaTemps(): void {
  talla();
  if (document.visibilityState !== 'visible') desDe = null;
  const segons = Math.round(acumulat / 1000);
  acumulat = 0;
  if (segons >= 5) envia('temps', segons);
}
function accio(): void {
  const ara = Date.now();
  talla(ara);
  darreraAccio = ara;
  if (desDe === null && document.visibilityState === 'visible') desDe = ara;
}

/** Es comença a jugar: una partida nova o una de desada. Una vegada per pàgina. */
export function statsJuga(nova: boolean): void {
  if (actiu || desactivat) return;
  actiu = true;
  envia(nova ? 'nova' : 'continua');
  if (nomesPartida) return;
  darreraAccio = Date.now();
  desDe = document.visibilityState === 'visible' ? darreraAccio : null;
  for (const tipus of ['pointerdown', 'keydown']) addEventListener(tipus, accio, { passive: true, capture: true });
  document.addEventListener('visibilitychange', () => (document.visibilityState === 'hidden' ? buidaTemps() : accio()));
  addEventListener('pagehide', buidaTemps);
}

const dites = new Set<string>();
/** En una sala que encara no s'ha fet: s'hi entra (0) o s'hi demana la primera pista (1) o s'hi gasta un comodí, que n'ensenya la solució (2). Una vegada per pàgina. Al panell, les sales són missions, i això en són les fases. */
export function statsSala(sala: string, que: 0 | 1 | 2): void {
  const v = `${sala}:${que}`;
  if (dites.has(v)) return;
  dites.add(v);
  envia('fase', v);
}
/** Una sala feta (la primera vegada de cada partida). */
export function statsFeta(sala: string): void { envia('missio', sala); }
