/**
 * En un altre fil, perquè no s'encalli el joc: des d'on és ara, la sala encara té solució? Com a Resclosa 90 (../src/sortida.ts).
 * Primer rep tots els trams (un cop); després, cada estat a mirar. Si cal provar massa estats, no se sap, i no es diu res: només
 * avisa quan és segur que no en té.
 */
import { resol } from './cerca.ts';
import { Mon, type Dades, type Estat } from './mon.ts';

const MAXIM = 4000;          // estats: el cos de l'Orbital és més car de simular que el de la 90, i al mòbil també ha d'anar
let m: Mon | null = null;
self.onmessage = (ev: MessageEvent<{ dades: Dades[] } | { id: number; e: Estat }>) => {
  const d = ev.data;
  if ('dades' in d) { m = new Mon(d.dades); return; }
  if (!m) return;
  m.posa(d.e); const r = resol(m, d.e, {}, MAXIM);
  self.postMessage({ id: d.id, perduda: !r.cami && r.estats <= MAXIM });
};
