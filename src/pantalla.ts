/**
 * Comú amb l'Orbital Aqua (src/comu.ts), amb el CSS de src/comu.css.
 *
 * Al mòbil i a la tauleta es juga apaïsat i a pantalla completa: dret, o amb les barres del navegador, no hi ha lloc per a la
 * sala i els botons. Com a Vesper i Verba:
 *  - El navegador només hi deixa entrar just després d'un toc: s'hi entra amb el primer (el de «Comença» o «Continua», o
 *    qualsevol altre), i cada toc hi torna si se n'ha sortit (una altra app, el botó d'enrere...). En entrar-hi es bloqueja
 *    l'apaïsat, si el navegador ho permet (Android): el mòbil gira sol.
 *  - Si el mòbil és dret, surt l'avís «Gira el mòbil» (#gira, només amb CSS) i tapa el joc. On no hi ha pantalla completa (l'iPhone), cal
 *    girar-lo a mà.
 *  - Dins d'un marc (itch.io) no es demana res: aquella pàgina ja té el seu botó.
 *  - Si no s'hi pot entrar, es juga igual: no s'espera res ni surt cap error.
 */
import './comu.css';

type DocFS = Document & { webkitFullscreenElement?: Element | null; webkitFullscreenEnabled?: boolean };
type ElFS = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };

const d = document as DocFS, el = document.documentElement as ElFS;
const enMarc = (() => { try { return window.self !== window.top; } catch { return true; } })();   // (un marc d'un altre domini)
/** Quant es pot moure la càmera pel seu compte (sacsejades): poc si el sistema demana menys moviment. Com a les escenes (acte.ts). */
export const moviment = (): number => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.15 : 1);
/** Es juga amb el dit. */
export const tactil = matchMedia('(pointer: coarse)').matches;
/** Es juga amb el dit en una pantalla gran: els polzes cauen a mitja alçada, i no a les cantonades (el mateix que diu el CSS). */
export const tauleta = (): boolean => matchMedia('(pointer: coarse) and (min-height: 520px)').matches;
const dins = () => !!(d.fullscreenElement ?? d.webkitFullscreenElement);
/** Si un toc aquí pot posar la pantalla completa. */
const disponible = () => tactil && !enMarc && !!(el.requestFullscreen ?? el.webkitRequestFullscreen) && d.fullscreenEnabled !== false && d.webkitFullscreenEnabled !== false;

/** Pantalla completa i apaïsat, si es pot i no s'hi és. Només just després d'un toc; mai no falla. */
async function pantallaCompleta(): Promise<void> {
  if (!disponible() || dins()) return;
  try {
    await (el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : el.webkitRequestFullscreen!());
    await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> })?.lock?.('landscape');
  } catch { /* sense permís, o sense bloqueig d'orientació: es juga igual */ }
}

/** Al mòbil, a partir d'ara, cada toc demana la pantalla completa si no s'hi és, i amb el mòbil dret surt l'avís de girar-lo. */
export function preparaMobil(): void {
  recuperaTeclat();
  if (!tactil) return;
  document.getElementById('gira')!.classList.toggle('ma', !disponible());
  addEventListener('click', () => void pantallaCompleta(), true);
}

/** Dins d'un marc (itch.io), el botó de pantalla completa de la pàgina es queda el focus i les tecles no arriben al joc: en moure el ratolí, tocar o canviar de mida, el joc el recupera. Com a Vesper. */
function recuperaTeclat(): void {
  if (!enMarc) return;
  const agafa = () => { if (!document.hasFocus()) window.focus(); };
  for (const t of ['pointermove', 'pointerdown']) addEventListener(t, agafa, { capture: true, passive: true });
  addEventListener('resize', () => setTimeout(agafa, 100));
}
