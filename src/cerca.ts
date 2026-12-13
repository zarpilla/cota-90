/** Prova tot el que pot fer la jugadora, amb les regles de debò. Ho fan servir el comprovador de sales i l'avís d'«atrapada». */
import { Mon, type Cos, type Entrada, type Estat, type Sala } from './sim.ts';

export type Pas = [dir: -1 | 0 | 1, salta: 0 | 1, usa: 0 | 1, canvia?: 0 | 1];
const MACROS = ['←', '→', 'salt←', 'salt→', 'saltllarg←', 'saltllarg→', 'roda', 'canvia'] as const;
const FRE = 26;                         // com de pressa s'atura (FRENA, a sim.ts)

export function fes(m: Mon, nom: string): Pas[] | null {
  const out: Pas[] = [];
  const p = (dir: number, salta = false, usa = false) => { out.push([dir as Pas[0], salta ? 1 : 0, usa ? 1 : 0]); m.pas({ dir, salta, usa } as Entrada); };
  const be = () => !m.e.mal && !m.e.fet;
  const dir = nom.endsWith('←') ? -1 : 1;
  if (nom === 'canvia') {
    if (!m.e.altra) return null;
    out.push([0, 0, 0, 1]); m.pas({ dir: 0, salta: false, usa: false, canvia: true });
  } else if (nom === 'roda') {
    if (!m.aMa()) return null;
    p(0, false, true);
  } else if (nom === '←' || nom === '→') {
    const meta = Math.floor(m.e.x) + 0.5 + dir; let encallat = 0;
    while (be() && (meta - m.e.x) * dir > 0.03 + m.e.vx ** 2 / (2 * FRE) && encallat < 45) { const x = m.e.x; p(dir); encallat = Math.abs(m.e.x - x) < 1e-6 ? encallat + 1 : 0; if (!m.e.terra && !m.e.puja) break; }
  } else {
    if (nom.startsWith('saltllarg')) { let n = 0; while (be() && m.e.terra && n++ < 40) p(dir); if (m.e.terra) return null; for (let i = 0; i < 2; i++) p(dir); }
    p(dir, true);
    if (m.e.vy <= 0 && !m.e.prepara && !m.e.puja) return null;
    while (be() && m.e.prepara > 0) p(dir);
    let n = 0; while (be() && !m.e.terra && n++ < 120) p(dir);
  }
  // deixa que tot s'aturi i posa't al mig de la casella
  let n = 0; while (be() && (!m.quiet() || !m.e.terra) && n++ < 600) p(0);
  let quieta = 0;
  for (let k = 0; k < 60 && be() && quieta < 3; k++) { const d = Math.floor(m.e.x) + 0.5 - m.e.x, x = m.e.x; p(Math.abs(d) < 0.04 + m.e.vx ** 2 / (2 * FRE) ? 0 : Math.sign(d)); quieta = m.e.x === x ? quieta + 1 : 0; }
  for (let k = 0; k < 3 && be(); k++) p(0);
  n = 0; while (be() && (!m.quiet() || !m.e.terra) && n++ < 600) p(0);      // (potser ara pesa en un plat)
  return m.e.mal ? null : out;
}
const clau = (e: Estat) => [e.altra ? e.qui : '', Math.round(e.x * 4), Math.round(e.y * 4), e.altra ? [Math.round(e.altra.x * 4), Math.round(e.altra.y * 4)] : '', e.fases, e.obertes, e.girat, e.apagats, e.mogudes, e.plats.map((d) => Math.round(d * 4)), ...e.blocs.map((b) => `${Math.round(b.x)},${Math.round(b.y * 4)}`)].join('|');

/** Amb dues jugadores, caminar l'una i després l'altra dona el mateix en qualsevol ordre: només val la pena canviar si, des
 *  que porta aquesta, ha canviat alguna cosa de la sala, ha passat a un altre tros, o és a la sortida o damunt d'alguna cosa. */
function signe(m: Mon): string {
  const e = m.e, on = (xs: number[]) => xs.filter((x) => x < e.x).length;
  return [e.fases, e.obertes, e.girat, e.apagats, e.mogudes, e.plats.map((d) => Math.round(d * 4)), ...e.blocs.map((b) => `${Math.round(b.x)},${Math.round(b.y * 4)}`)].join('|')
    + `#${on(m.reixes.map((r) => r.x))},${on(m.sala.basses.map((b) => b.x0))},${on(m.plataformes.map((p) => p.x))},${Math.round(e.y)},${m.aLaSortida(e)},${e.sobre}`;
}

/** A quin tros de la sala és la que s'espera. Dins d'un mateix tros tant li fa on sigui (hi pot anar quan vulgui), tret de
 *  si és damunt d'alguna cosa, al pas d'una reixa, en una placa o a la sortida: llavors compta la casella justa. */
function tros(m: Mon, o: Cos): string {
  const y = Math.round(m.mon(o.y, 1)), c = Math.floor(o.x), on = (xs: number[]) => xs.filter((x) => x < o.x).length;
  if (o.sobre >= 0 || m.aLaSortida(o) || m.fixes.some((f) => f.x === c && Math.abs(f.y - y) < 1)) return `${c},${Math.round(o.y * 4)}`;
  let forats = 0; for (let x = 0; x < c; x++) if (!m.tiles[y - 1]?.[x]) forats++;
  return `~${Math.round(o.y)},${forats},${on(m.reixes.map((q) => q.x))},${on(m.plataformes.map((q) => q.x))},${on(m.sala.basses.map((b) => b.x0))},${on(m.e.blocs.filter((b) => Math.abs(b.y - o.y) < 0.6).map((b) => b.x))}`;
}

export function resol(sala: Sala): { passos: string[]; entrades: Pas[]; estats: number } | { estats: number } {
  const m = new Mon(sala); for (let i = 0; i < 3; i++) m.pas({ dir: 0, salta: false, usa: false });
  const cua: { e: Estat; de: number; nom: string; ref: string; ent: Pas[] }[] = [{ e: m.copia(), de: -1, nom: '', ref: '', ent: [[0, 0, 0], [0, 0, 0], [0, 0, 0]] }];
  const vist = new Set([clau(m.e)]);
  for (let i = 0; i < cua.length && i < 500000; i++) for (const nom of MACROS) {
    m.e = cua[i].e; m.e = m.copia();
    if (nom === 'canvia' && (!m.e.altra || signe(m) === cua[i].ref)) continue;
    const ent = fes(m, nom);
    if (!ent) continue;
    const ref = !m.e.altra ? '' : nom === 'canvia' ? signe(m) : cua[i].ref;
    const k = m.e.altra ? clau({ ...m.e, altra: null }) + m.e.qui + tros(m, m.e.altra) + (signe(m) === ref ? '=' : '') : clau(m.e);
    if (!m.e.fet && vist.has(k)) continue;
    vist.add(k); cua.push({ e: m.copia(), de: i, nom, ref, ent });
    if (m.e.fet) {
      const passos: string[] = [], entrades: Pas[][] = [];
      for (let j = cua.length - 1; j >= 0; j = cua[j].de) { if (cua[j].nom) passos.unshift(cua[j].nom); entrades.unshift(cua[j].ent); }
      return { passos, entrades: entrades.flat(), estats: cua.length };
    }
  }
  return { estats: cua.length };
}

/** Des d'aquí, faci el que faci, només pot voltar per quatre o cinc columnes i no arriba a la sortida? (Si en pot sortir
 *  però la sala ja no té solució, no ho diu: això ho ha de descobrir qui juga.) */
export function atrapada(sala: Sala, e: Estat): boolean {
  const m = new Mon(sala); m.e = e; const inici = m.copia();
  const cua = [inici], vist = new Set([clau(inici)]), columnes = new Set([Math.floor(e.x)]);
  for (let i = 0; i < cua.length; i++) for (const nom of MACROS) {
    m.e = cua[i]; m.e = m.copia();
    if (!fes(m, nom)) continue;
    columnes.add(Math.floor(m.e.x));
    if (m.e.fet || columnes.size > 5 || cua.length > 400) return false;
    const k = clau(m.e);
    if (!vist.has(k)) { vist.add(k); cua.push(m.copia()); }
  }
  return true;
}
