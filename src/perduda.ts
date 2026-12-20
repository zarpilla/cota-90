/** Segur que, des d'aquí, la sala ja no té solució? La cerca va per caselles, i segons on s'ha aturat qui juga se li pot escapar un salt que sí
 *  que es pot fer. Per això només ho dona per perdut si tampoc no en troba des dels llocs del voltant, on s'hi va caminant. */
import { fes, resol } from './cerca.ts';
import { Mon, type Estat, type Sala } from './sim.ts';

const LLOCS = [0.5, 0.38, 0.62, 0.25, 0.75, 0.12, 0.88];
export function perduda(sala: Sala, e: Estat, maxim: number): boolean {
  const en = (d: Estat): boolean => { const r = resol(sala, d, maxim); return !('passos' in r) && !r.tallat; };
  if (!en(e)) return false;
  const m = new Mon(sala), casella = Math.floor(e.x);
  for (const q of LLOCS) { m.e = e; m.e = m.copia(); m.e.vx = 0; m.e.x = casella + q; if (!en(m.copia())) return false; }
  for (const cap of ['←', '→']) { m.e = e; m.e = m.copia(); if (fes(m, cap) && !m.e.fet && !en(m.copia())) return false; }
  return true;
}
