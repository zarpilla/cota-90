// Quan es publica una versió nova, una pestanya que ja era oberta continua amb la vella (el JS no es torna a demanar).
// Aquí mirem de tant en tant `versio.txt`, sense memòria cau; si ha canviat, `nova` ho diu i el joc es recarrega quan pot.
declare const __VERSIO__: string;

let nova = false;
async function mira(): Promise<void> {
  if (nova) return;
  try {
    const r = await fetch(`versio.txt?${Date.now()}`, { cache: 'no-store' });
    if (r.ok) nova = (await r.text()).trim() !== __VERSIO__;
  } catch { /* sense xarxa: ja ho mirarem */ }
}

/** Comença a mirar-ho: cada 10 minuts i cada vegada que es torna a la pestanya. `quan` es crida en trobar-ne una de nova. */
export function vigila(quan: () => void): void {
  if (import.meta.env.DEV) return;
  const prova = async () => { await mira(); if (nova) quan(); };
  setInterval(() => void prova(), 10 * 60_000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void prova(); });
}
export const hiHaNova = (): boolean => nova;

let SEGUEIX = 'resclosa-segueix';
/** Comú amb l'Orbital Aqua (src/comu.ts): cada joc té la seva marca de «continua on era» després de recarregar. */
export function versioJoc(id: string): void { SEGUEIX = `${id}-segueix`; }
/** Recarrega la pàgina; si `segueix`, en tornar entra de dret a la sala desada. */
export function recarrega(segueix = false): void { if (segueix) sessionStorage.setItem(SEGUEIX, '1'); location.reload(); }
/** Si venim d'una recàrrega a mitja partida (i ho esborra). */
export function veDeRecarrega(): boolean { const s = sessionStorage.getItem(SEGUEIX) === '1'; sessionStorage.removeItem(SEGUEIX); return s; }
