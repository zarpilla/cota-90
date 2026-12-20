/** Prova tot el que pot fer la jugadora, amb les regles de debò. Ho fan servir el comprovador de sales i l'avís d'«atrapada». */
import { Mon, type Cos, type Entrada, type Estat, type Sala } from './sim.ts';

export type Pas = [dir: -1 | 0 | 1, salta: 0 | 1, usa: 0 | 1, canvia?: 0 | 1, ajup?: 0 | 1];
const MACROS = ['←', '→', 'salt←', 'salt→', 'saltllarg←', 'saltllarg→', 'roda', 'canvia', 'deixa', 'espera', 'ajup', 'crida'] as const;
const FRE = 26;                         // com de pressa s'atura (FRENA, a sim.ts)

export function fes(m: Mon, nom: string): Pas[] | null {
  const out: Pas[] = [];
  const p = (dir: number, salta = false, usa = false) => { out.push([dir as Pas[0], salta ? 1 : 0, usa ? 1 : 0]); m.pas({ dir, salta, usa } as Entrada); };
  const be = () => !m.e.mal && !m.e.fet, ferma = () => m.e.terra || m.e.penja;
  if (nom.includes('@')) {                          // anant damunt d'una plataforma sola: fer-ho a mig camí, quan n'ha fet tantes caselles
    const [k, q] = nom.split('@'), on = (o?: Cos | null) => m.plataformes.findIndex((p) => p.sola && p.i === o?.sobre), jo = on(m.e), i = jo < 0 && q === 'roda' && m.aMa() ? on(m.e.altra) : jo; if (i < 0) return null;      // (o tocar una cosa mentre hi va l'altra)
    const en = () => m.e.avanc[i] !== 0 && m.e.avanc[i] !== m.plataformes[i].llarg && Math.abs(m.e.avanc[i] - Number(k)) < 0.02;
    let n = 0; while (be() && !en() && n++ < 700) p(0); if (!en()) return null;
    const mes = fes(m, q); return mes && [...out, ...mes];
  }
  const dir = nom.endsWith('←') ? -1 : 1;
  if (nom === 'canvia') {
    if (!m.e.altra) return null;
    out.push([0, 0, 0, 1]); m.pas({ dir: 0, salta: false, usa: false, canvia: true });
  } else if (nom === 'deixa') {
    if (!m.e.penja) return null;
    p(0, false, true);
  } else if (nom === 'ajup') {                      // (posar-se dreta ja ho fa tot sol, en moure's)
    if (!m.sala.juntes || m.e.ajupida || !m.e.terra || !serveix(m)) return null;
    out.push([0, 0, 0, 0, 1]); m.pas({ dir: 0, salta: false, usa: false, ajup: true });
  } else if (nom === 'espera') {                    // fins que les plataformes que van soles són a l'altra punta
    const k = m.plataformes.findIndex((q) => q.sola); if (k < 0) return null;
    const a = m.e.mogudes.includes(m.plataformes[k].lletra); let n = 0; while (be() && m.e.mogudes.includes(m.plataformes[k].lletra) === a && n++ < 600) p(0); if (n >= 600) return null;
  } else if (nom === 'crida') {                     // (només si la Juana se'n mou)
    if (!m.e.juana || !m.e.terra || m.e.aguanta || m.aMa()) return null;
    const x = m.e.juana.x; p(0, false, true); let n = 0; while (be() && m.e.juana.meta !== null && n++ < 900) p(0); if (Math.abs(m.e.juana.x - x) < 0.3 || n >= 900) return null;
  } else if (nom === 'roda') {
    if (!m.aMa()) return null;
    p(0, false, true);
  } else if (nom === '←' || nom === '→') {
    const meta = Math.floor(m.e.x) + 0.5 + dir; let encallat = 0;
    while (be() && (meta - m.e.x) * dir > 0.03 + m.e.vx ** 2 / (2 * FRE) && encallat < 45) { const x = m.e.x; p(dir); encallat = Math.abs(m.e.x - x) < 1e-6 ? encallat + 1 : 0; if (!ferma() && !m.e.puja) break; }
  } else {
    if (m.e.penja && nom.startsWith('saltllarg')) return null;
    if (nom.startsWith('saltllarg')) { let n = 0; while (be() && m.e.terra && n++ < 40) p(dir); if (m.e.terra) return null; for (let i = 0; i < 2; i++) p(dir); }
    p(dir, true);
    if (m.e.vy <= 0 && !m.e.prepara && !m.e.puja) return null;
    while (be() && m.e.prepara > 0) p(dir);
    let n = 0; while (be() && !ferma() && n++ < 120) p(dir);
  }
  // deixa que tot s'aturi i posa't al mig de la casella
  let n = 0; while (be() && (!m.quiet() || !ferma()) && n++ < 600) p(0);
  let quieta = 0;
  for (let k = 0; k < 60 && be() && quieta < 3 && !m.e.aguanta; k++) { const d = Math.floor(m.e.x) + 0.5 - m.e.x, x = m.e.x; p(Math.abs(d) < 0.04 + m.e.vx ** 2 / (2 * FRE) ? 0 : Math.sign(d)); quieta = m.e.x === x ? quieta + 1 : 0; }
  for (let k = 0; k < 3 && be(); k++) p(0);
  n = 0; while (be() && (!m.quiet() || !ferma()) && n++ < 600) p(0);      // (potser ara pesa en un plat)
  return m.e.mal ? null : out;
}
/** Agenollar-se aquí pot servir de res? Només al peu d'una paret de dues caselles o a dalt, a la vora, o si hi ha càmeres. */
function serveix(m: Mon): boolean {
  const { x, y } = m.e, c = Math.floor(x), t = Math.floor(y + 0.01), paret = (q: number) => m.massis(q, t + 1) && !m.massis(q, t + 2);
  return m.focus.some((f) => { const p = m.sala.peces[f.lletra]; return p.tipus === 'raig' && p.mena === 'camera'; })
    || [-1, 1].some((d) => paret(c + d) || paret(c + 2 * d) || (!m.massis(c + d, t) && !m.massis(c + d, t - 1) && !m.massis(c + d, t - 2)))
    || m.e.blocs.some((b) => Math.abs(b.x + 0.5 - x) < 2.6 && b.y + 1 - y > 1.3 && b.y + 1 - y < 2.3);
}
/** Quanta estona fa que la plataforma sola és a la punta: només importa si la jugadora hi és a prop, i només si acaba
 *  d'arribar o no (si li convé l'altra cosa, sempre es pot esperar una volta). */
const rellotges = (m: Mon, e: Estat) => m.plataformes.map((p, k) => (p.sola && e.x > Math.min(p.x, p.x + p.dx * p.llarg) - 2 && e.x < Math.max(p.x, p.x + p.dx * p.llarg) + 3 ? (e.rellotge[k] < p.sola / 2 ? 'a' : 'z') : '')).join('');
/** Amb claus de pas: quines són obertes i quanta aigua hi ha a cada banda. */
const aigua = (e: Estat) => (e.claus.length || e.fites.some((f, i) => f !== e.nivells[i]) ? 'c' + [...e.claus].sort().join('') : '') + e.fites.map((f) => Math.round(f * 10)).join('.');
/** El que és nou del capítol 2 (a les altres sales no hi surt, i no canvia res). */
const nou = (m: Mon, e: Estat) => (e.penja ? 'p' : '') + (e.fusible ? 'f' : '') + (e.altra?.penja ? 'P' : '') + (e.altra?.fusible ? 'F' : '') + (e.ajupida ? 'j' : '') + (e.aguanta ? 'v' : '') + e.buidades.join('') + e.fusibles.map(Number).join('') + rellotges(m, e) + aigua(e);
/** Amb un pantògraf, importa a quina casella del tauler és: caminar-hi mou el carro. */
const alTauler = (o: Cos) => (o.tauler >= 0 ? `t${Math.floor(o.x)}` : '');
const abansDe = (m: Mon, o: Cos) => (m.carros.length ? m.tiles[Math.max(0, Math.round(o.y) - 1)].filter((t, x) => x < o.x && m.sala.peces[t]?.tipus === 'tauler').length : 0);
const laJuana = (e: Estat) => (e.juana ? `J${Math.round(e.juana.x * 2)},${Math.round(e.juana.y * 4)}` : '');
const clau = (m: Mon, e: Estat) => [nou(m, e) + laJuana(e) + (e.gir ? 'g' : '') + (e.altra?.gir ? 'G' : ''), e.altra ? e.qui : '', Math.round(e.x * 4), Math.round(e.y * 4), e.altra ? [Math.round(e.altra.x * 4), Math.round(e.altra.y * 4)] : '', e.fases, e.obertes, e.girat, e.apagats, e.mogudes, e.plats.map((d) => Math.round(d * 4)), ...e.blocs.map((b) => `${Math.round(b.x)},${Math.round(b.y * 4)}`)].join('|');

/** Amb dues jugadores, caminar l'una i després l'altra dona el mateix en qualsevol ordre: només val la pena canviar si, des
 *  que porta aquesta, ha canviat alguna cosa de la sala, ha passat a un altre tros, o és a la sortida o damunt d'alguna cosa. */
function signe(m: Mon): string {
  const e = m.e, on = (xs: number[]) => xs.filter((x) => x < e.x).length;
  return [laJuana(e) + e.fusibles.map(Number).join(''), e.fusible, e.ajupida ? 'j' : '', e.aguanta ? 'v' : '', e.buidades.join(''), aigua(e), e.fases, e.obertes, e.girat, e.apagats, e.mogudes, e.plats.map((d) => Math.round(d * 4)), ...e.blocs.map((b) => `${Math.round(b.x)},${Math.round(b.y * 4)}`)].join('|')
    + `#${on(m.reixes.map((r) => r.x))},${on(m.sala.basses.map((b) => b.x0))},${on(m.plataformes.map((p) => p.x))},${Math.round(e.y)},${m.aLaSortida(e)},${e.sobre}${alTauler(e)}`;
}

/** A quin tros de la sala és la que s'espera. Dins d'un mateix tros tant li fa on sigui (hi pot anar quan vulgui), tret de
 *  si és damunt d'alguna cosa, al pas d'una reixa, en una placa o a la sortida: llavors compta la casella justa. */
function tros(m: Mon, o: Cos): string {
  const y = Math.round(m.mon(o.y, 1)), c = Math.floor(o.x), on = (xs: number[]) => xs.filter((x) => x < o.x).length;
  if (o.ajupida || o.aguanta || o.penja || o.sobre >= 0 || o.tauler >= 0 || m.aLaSortida(o) || m.fixes.some((f) => f.x === c && Math.abs(f.y - y) < 1)) return `${o.ajupida ? 'j' : ''}${o.aguanta ? 'v' : ''}${c},${Math.round(o.y * 4)}`;
  let forats = 0; for (let x = 0; x < c; x++) if (!m.tiles[y - 1]?.[x]) forats++;
  return `~${Math.round(o.y)},${forats + abansDe(m, o) * 100},${on(m.reixes.map((q) => q.x))},${on(m.plataformes.map((q) => q.x))},${on(m.sala.basses.map((b) => b.x0))},${on(m.e.blocs.filter((b) => Math.abs(b.y - o.y) < 0.6).map((b) => b.x))}`;
}

/** La solució més curta des del principi o, amb `des`, des d'aquí. Sense solució: `tallat`, si s'ha aturat als `maxim` estats sense acabar de
 *  provar-ho tot (llavors no se sap). */
export function resol(sala: Sala, des?: Estat, maxim = 500000): { passos: string[]; entrades: Pas[]; estats: number } | { estats: number; tallat: boolean } {
  const m = new Mon(sala); if (des) { m.e = des; m.e = m.copia(); } else for (let i = 0; i < 3; i++) m.pas({ dir: 0, salta: false, usa: false });
  const cua: { e: Estat; de: number; nom: string; ref: string; ent: Pas[] }[] = [{ e: m.copia(), de: -1, nom: '', ref: '', ent: [[0, 0, 0], [0, 0, 0], [0, 0, 0]] }];
  const vist = new Set([clau(m, m.e)]);
  const mig = m.plataformes.filter((p) => p.sola).flatMap((p) => [...Array(p.llarg - 1)].flatMap((_, k) => MACROS.filter((q) => q !== 'espera' && q !== 'canvia' && q !== 'ajup').map((q) => `${k + 1}@${q}`)));
  const noms: string[] = [...MACROS, ...new Set(mig)];
  let i = 0;
  for (; i < cua.length && i < maxim; i++) for (const nom of noms) {
    m.e = cua[i].e; m.e = m.copia();
    if (nom === 'canvia' && (!m.e.altra || signe(m) === cua[i].ref)) continue;
    const ent = fes(m, nom);
    if (!ent) continue;
    const ref = !m.e.altra ? '' : nom === 'canvia' ? signe(m) : cua[i].ref;
    const k = m.e.altra ? clau(m, { ...m.e, altra: null }) + m.e.qui + tros(m, m.e.altra) + (signe(m) === ref ? '=' : '') : clau(m, m.e);
    if (!m.e.fet && vist.has(k)) continue;
    vist.add(k); cua.push({ e: m.copia(), de: i, nom, ref, ent });
    if (m.e.fet) {
      const passos: string[] = [], entrades: Pas[][] = [];
      for (let j = cua.length - 1; j >= 0; j = cua[j].de) { if (cua[j].nom) passos.unshift(cua[j].nom); entrades.unshift(cua[j].ent); }
      return { passos, entrades: entrades.flat(), estats: cua.length };
    }
  }
  return { estats: cua.length, tallat: i < cua.length };
}

/** Des d'aquí, faci el que faci, només pot voltar per quatre o cinc columnes i no arriba a la sortida? (Si en pot sortir
 *  però la sala ja no té solució, no ho diu: això ho ha de descobrir qui juga.) */
export function atrapada(sala: Sala, e: Estat): boolean {
  const m = new Mon(sala); m.e = e; const inici = m.copia();
  // (la clau també ha de saber si l'altra s'ha agenollat: si no, «ajup» i després «canvia» semblaria un lloc ja vist, i no provaria de pujar-li a sobre)
  const k = (o: Estat) => clau(m, o) + (o.altra?.ajupida ? 'J' : ''), cua = [inici], vist = new Set([k(inici)]), columnes = new Set([Math.floor(e.x)]);
  for (let i = 0; i < cua.length; i++) for (const nom of MACROS) {
    m.e = cua[i]; m.e = m.copia();
    if (!fes(m, nom)) continue;
    columnes.add(Math.floor(m.e.x));
    if (m.e.fet || columnes.size > 5 || cua.length > 400) return false;
    const q = k(m.e);
    if (!vist.has(q)) { vist.add(q); cua.push(m.copia()); }
  }
  return true;
}
