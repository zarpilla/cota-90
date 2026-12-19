/**
 * La cerca: prova tot el que pot fer qui juga, amb les regles de debò (src/mon.ts). La fan servir el comprovador (eines/comprova.ts)
 * i, en un altre fil (src/sortida.ts), l'avís de «la sala ja no té solució», com a Resclosa 90 (../src/cerca.ts i ../src/sortida.ts).
 */
import { AVALL, COSTAT, type Estat, type Mon } from './mon.ts';

export const DT = 1 / 60;
export interface Accio { nom: string; d: number; v?: number; salta?: boolean; usa?: boolean; canvia?: boolean; aguanta: number }
export const ACCIONS: Accio[] = [
  { nom: 'E', d: 0, usa: true, aguanta: 0.05 },
  { nom: '+', d: 1, aguanta: 0.2 }, { nom: '-', d: -1, aguanta: 0.2 }, { nom: '++', d: 1, aguanta: 0.6 }, { nom: '--', d: -1, aguanta: 0.6 },
  { nom: 'salt+', d: 1, salta: true, aguanta: 9 }, { nom: 'salt-', d: -1, salta: true, aguanta: 9 }, { nom: 'saltet+', d: 1, salta: true, aguanta: 0.25 }, { nom: 'saltet-', d: -1, salta: true, aguanta: 0.25 }, { nom: 'salt', d: 0, salta: true, aguanta: 0 },
];
export const CANVIA: Accio = { nom: 'C', d: 0, canvia: true, aguanta: 0 };
export const ESCALA: Accio[] = [{ nom: '↑', d: 0, v: 1, aguanta: 0.6 }, { nom: '↓', d: 0, v: -1, aguanta: 0.6 }];
export const SURA: Accio[] = [{ nom: '→', d: 1, aguanta: 0.6 }, { nom: '←', d: -1, aguanta: 0.6 }, { nom: '↑', d: 0, v: 1, aguanta: 0.6 }, { nom: '↓', d: 0, v: -1, aguanta: 0.6 }];
export type Prohibit = { palanca?: boolean; despren?: boolean; caixa?: boolean };
export const PER_NOM = new Map([...ACCIONS, ...ESCALA, ...SURA, CANVIA].map((a) => [a.nom, a]));
/** Pot fer servir el que té a mà (una palanca o, la Vet, una caixa de fusible)? */
export const potUsar = (m: Mon, no: Prohibit = {}) => m.endollAMa() >= 0 || m.rodaAMa() || (!no.palanca && !!m.aMa());

/** Fa una acció des de l'estat que hi ha ara: guanya (passa de tram o acaba), malament (cau fora, o es desprèn res si no es pot) o res. */
export function fes(m: Mon, a: Accio, no: Prohibit = {}): { guanya: boolean; malament: boolean } {
  let guanya = false, malament = false;
  for (let t = 0; t < 9; t += DT) {
    const g = m.g, R = g < 0 ? [1, 0] : COSTAT[g], U = g < 0 ? [0, 1] : [-AVALL[g][0], -AVALL[g][1]], d = t < a.aguanta ? a.d : 0, v = t < a.aguanta ? a.v ?? 0 : 0;
    m.pas(DT, { dx: R[0] * d + U[0] * v, dy: R[1] * d + U[1] * v, salta: !!a.salta && t === 0, usa: !!a.usa && t === 0, canvia: !!a.canvia && t === 0 });
    for (const f of m.fets.splice(0)) { if (f.que === 'fi' || f.que === 'tram') guanya = true; if (f.que === 'fora' || f.que === 'raig' || f.que === 'caixa' || (no.despren && f.que === 'despren')) malament = true; }
    if (guanya || malament) break;
    const j = m.e.jo;
    if (t > Math.min(a.aguanta, 0.6) && m.quiet() && (j.manera === 'terra' || j.manera === 'escala' || j.manera === 'penja' || (j.manera === 'neda' && Math.abs(j.vn) < 0.3) || j.manera === 'flota')) break;
  }
  return { guanya, malament };
}

/** Torna a jugar una solució desada des de `e`: si encara guanya, l'estat d'on comença el tram següent. */
export function rejuga(m: Mon, e: Estat, cami: string[]): Estat | null {
  m.posa(e);
  for (const [i, nom] of cami.entries()) { const a = PER_NOM.get(nom); if (!a || (a.usa && !potUsar(m))) return null; const r = fes(m, a); if (r.malament) return null; if (r.guanya) return i === cami.length - 1 ? m.copia() : null; }
  return null;
}

/** La busca per amplada des de `inici`, fins a sortir del tram. Si prova més de `max` estats, ho deixa (i `estats` > `max`). `gra`: en quantes parts es mira cada casella (menys, més de pressa, però se li pot escapar una solució). */
export function resol(m: Mon, inici: Estat, no: Prohibit = {}, max = 60000, gra = 5): { cami: string[] | null; e: Estat; estats: number } {
  const T = inici.t, v = (n: number) => Math.round(n * 0.8), q = inici.g[T] < 0 ? 1.6 : gra;
  const cos = (j: Estat['jo'] | null) => (j ? `${j.qui[0]}${Math.round(j.x * q)},${Math.round(j.y * q)},${j.manera.slice(0, 2)}${j.fus ? 'f' : ''}${j.amb ? 'a' : ''}${j.g ?? ''}` : '');
  const clau = (e: Estat) => `${cos(e.jo)}/${cos(e.altra)}/${e.fusibles.map(Number).join('')}${e.portes[T] ? 'D' : ''},${e.g[T]},${e.asc[T].y.toFixed(1)}|${e.blocs.filter((b) => b.t === T).map((b) => `${b.id}:${b.c}`).sort().join(';')}|${e.fora}|${e.jo.trepitja}${e.g[T] < 0 ? `|${v(e.jo.vt)},${v(e.jo.vn)}` : ''}`;
  const vistos = new Set([clau(inici)]), caixes = (e: Estat) => JSON.stringify(e.blocs.filter((b) => !b.o && b.t === T).map((b) => b.c)), caixes0 = caixes(inici); const mapaT = m.trams[T].mapa.join(''), accions = [...(inici.g[T] < 0 ? SURA : /[H=]/.test(mapaT) ? [...ACCIONS, ...ESCALA] : ACCIONS), ...(inici.altra && !inici.altra.amb ? [CANVIA] : [])]; let cua: { e: Estat; cami: string[] }[] = [{ e: inici, cami: [] }], estats = 0;
  while (cua.length) {
    const seg: typeof cua = [];
    for (const n of cua) {
      estats++; if (estats > max) return { cami: null, e: inici, estats };
      for (const a of n.e.g[T] < 0 ? [...SURA, ...accions.filter((q) => q.canvia)] : accions) {
        m.posa(n.e); if ((a.usa && !potUsar(m, no)) || (a.canvia && (!m.e.altra || m.e.altra.amb))) continue; const { guanya, malament } = fes(m, a, no);
        if (malament || (no.caixa && caixes(m.e) !== caixes0)) continue;
        const cami = [...n.cami, a.nom]; if (guanya) return { cami, e: m.copia(), estats };
        const k = clau(m.e); if (vistos.has(k)) continue; vistos.add(k); seg.push({ e: m.copia(), cami });
      }
    }
    cua = seg;
  }
  return { cami: null, e: inici, estats };
}
