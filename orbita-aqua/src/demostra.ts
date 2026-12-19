/**
 * El comodí: la solució desada d'un tram (eines/solucions.json: accions, com «++» o «salt-»), passada a tecles pas a pas. Es juga sencera
 * en una estació a part, amb les mateixes accions que la cerca (`fes`, a cerca.ts), i només val si encara guanya: si el tram ha canviat i
 * la solució és vella, no s'ensenya (i el comodí no es gasta).
 */
import { DT, PER_NOM, potUsar } from './cerca.ts';
import { AVALL, COSTAT, Mon, type Dades, type Entrada } from './mon.ts';

/** Un pas (de DT). `pausa`: abans de fer-lo, un moment aturades, que es vegi què van a fer. */
export type Pas = Entrada & { pausa?: boolean };
export function demostra(dades: Dades[], t: number, cami: string[]): Pas[] | null {
  const m = new Mon(dades), passos: Pas[] = []; m.comenca(t); m.fets.length = 0;
  for (const [i, nom] of cami.entries()) {
    const a = PER_NOM.get(nom); if (!a || (a.usa && !potUsar(m))) return null;
    const pausa = !!(a.usa || a.canvia) && Math.abs(m.e.jo.vt) < 0.3;
    for (let s = 0; s < 9; s += DT) {      // (com `fes`, pas per pas)
      const g = m.g, R = g < 0 ? [1, 0] : COSTAT[g], U = g < 0 ? [0, 1] : [-AVALL[g][0], -AVALL[g][1]], d = s < a.aguanta ? a.d : 0, v = s < a.aguanta ? a.v ?? 0 : 0;
      const p: Pas = { dx: R[0] * d + U[0] * v, dy: R[1] * d + U[1] * v, salta: !!a.salta && s === 0, usa: !!a.usa && s === 0, canvia: !!a.canvia && s === 0 };
      m.pas(DT, p); passos.push(s === 0 && pausa ? { ...p, pausa } : p);
      const fets = m.fets.splice(0).map((f) => f.que as string);
      if (fets.some((f) => f === 'fora' || f === 'raig' || f === 'caixa')) return null;
      if (fets.some((f) => f === 'fi' || f === 'tram')) return i === cami.length - 1 ? passos : null;
      const j = m.e.jo; if (s > Math.min(a.aguanta, 0.6) && m.quiet() && (j.manera === 'terra' || j.manera === 'escala' || j.manera === 'penja' || (j.manera === 'neda' && Math.abs(j.vn) < 0.3) || j.manera === 'flota')) break;
    }
  }
  return null;
}
