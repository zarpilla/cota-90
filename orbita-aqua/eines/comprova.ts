/**
 * Juga el joc sencer provant-ho tot, tram a tram i amb el cos de debò (les mateixes regles que el joc): cada tram comença tal com
 * ha acabat l'anterior, al mateix mapa. Es pot fer? quantes accions vol? i es pot fer sense el que se suposa que cal?
 * També comprova que el mapa és real: que cap tram en trepitja un altre. I n'escriu el plànol.
 * `npm run comprova` (-- cami: escriu també les solucions; -- prototip: els sis trams del primer prototip; -- des=150: comença per aquest
 * tram, tal com s'hi entra, i se salta els d'abans; -- nomes=150: només aquest; -- max=200000: quants estats prova com a molt;
 * -- dir=/un/altre/lloc: els trams d'una altra carpeta; -- rapid: sense buscar dreceres).
 */
import { readdirSync, readFileSync } from 'node:fs';
import { AVALL, COSTAT, Mon, type Dades, type Estat } from '../src/mon.ts';

const arg = (k: string) => process.argv.find((a) => a.startsWith(k + '='))?.slice(k.length + 1), altre = arg('dir');
const dir = altre ? new URL(`file://${altre.replace(/\/?$/, '/')}`) : new URL(process.argv.includes('prototip') ? '../trams/prototip/' : '../trams/', import.meta.url), fitxers = readdirSync(dir).filter((f) => f.endsWith('.json')).sort(), escriu = process.argv.includes('cami');
const DT = 1 / 60, MAX = Number(process.argv.find((a) => a.startsWith('max='))?.slice(4) ?? 60000);
interface Accio { nom: string; d: number; v?: number; salta?: boolean; usa?: boolean; aguanta: number }
const ACCIONS: Accio[] = [
  { nom: 'E', d: 0, usa: true, aguanta: 0.05 },
  { nom: '+', d: 1, aguanta: 0.2 }, { nom: '-', d: -1, aguanta: 0.2 }, { nom: '++', d: 1, aguanta: 0.6 }, { nom: '--', d: -1, aguanta: 0.6 },
  { nom: 'salt+', d: 1, salta: true, aguanta: 9 }, { nom: 'salt-', d: -1, salta: true, aguanta: 9 }, { nom: 'saltet+', d: 1, salta: true, aguanta: 0.25 }, { nom: 'saltet-', d: -1, salta: true, aguanta: 0.25 }, { nom: 'salt', d: 0, salta: true, aguanta: 0 },
];
const ESCALA: Accio[] = [{ nom: '↑', d: 0, v: 1, aguanta: 0.6 }, { nom: '↓', d: 0, v: -1, aguanta: 0.6 }];
const SURA: Accio[] = [{ nom: '→', d: 1, aguanta: 0.6 }, { nom: '←', d: -1, aguanta: 0.6 }, { nom: '↑', d: 0, v: 1, aguanta: 0.6 }, { nom: '↓', d: 0, v: -1, aguanta: 0.6 }];
type Prohibit = { palanca?: boolean; despren?: boolean; caixa?: boolean };
const m = new Mon(fitxers.map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as Dades));

function resol(inici: Estat, no: Prohibit = {}): { cami: string[] | null; e: Estat; estats: number } {
  const T = inici.t, v = (n: number) => Math.round(n * 0.8), q = inici.g[T] < 0 ? 1.6 : 5;
  const clau = (e: Estat) => `${Math.round(e.jo.x * q)},${Math.round(e.jo.y * q)},${e.g[T]},${e.jo.manera.slice(0, 2)},${e.asc[T].y.toFixed(1)}|${e.blocs.filter((b) => b.t === T).map((b) => `${b.id}:${b.c}`).sort().join(';')}|${e.fora}|${e.jo.trepitja}${e.g[T] < 0 ? `|${v(e.jo.vt)},${v(e.jo.vn)}` : ''}`;
  const vistos = new Set([clau(inici)]), caixes = (e: Estat) => JSON.stringify(e.blocs.filter((b) => !b.o && b.t === T).map((b) => b.c)), caixes0 = caixes(inici); const accions = inici.g[T] < 0 ? SURA : m.trams[T].mapa.join('').includes('H') ? [...ACCIONS, ...ESCALA] : ACCIONS; let cua: { e: Estat; cami: string[] }[] = [{ e: inici, cami: [] }], estats = 0;
  while (cua.length) {
    const seg: typeof cua = [];
    for (const n of cua) {
      estats++; if (estats > MAX) return { cami: null, e: inici, estats };
      for (const a of n.e.g[T] < 0 ? SURA : accions) {
        m.posa(n.e); if (a.usa && (no.palanca || !m.aMa())) continue; let guanya = false, malament = false;
        for (let t = 0; t < 9; t += DT) {
          const g = m.g, R = g < 0 ? [1, 0] : COSTAT[g], U = g < 0 ? [0, 1] : [-AVALL[g][0], -AVALL[g][1]], d = t < a.aguanta ? a.d : 0, v = t < a.aguanta ? a.v ?? 0 : 0;
          m.pas(DT, { dx: R[0] * d + U[0] * v, dy: R[1] * d + U[1] * v, salta: !!a.salta && t === 0, usa: !!a.usa && t === 0 });
          for (const f of m.fets.splice(0)) { if (f.que === 'fi' || f.que === 'tram') guanya = true; if (f.que === 'fora' || (no.despren && f.que === 'despren')) malament = true; }
          if (guanya || malament) break;
          const j = m.e.jo;
          if (t > Math.min(a.aguanta, 0.6) && m.quiet() && (j.manera === 'terra' || j.manera === 'escala' || (j.manera === 'neda' && Math.abs(j.vn) < 0.3) || j.manera === 'flota')) break;
        }
        if (malament || (no.caixa && caixes(m.e) !== caixes0)) continue;
        const cami = [...n.cami, a.nom]; if (guanya) return { cami, e: m.copia(), estats };
        const k = clau(m.e); if (vistos.has(k)) continue; vistos.add(k); seg.push({ e: m.copia(), cami });
      }
    }
    cua = seg;
  }
  return { cami: null, e: inici, estats };
}

let mal = 0, e = m.copia(); const nomes = process.argv.find((a) => a.startsWith('nomes='))?.slice(6), des = nomes ?? process.argv.find((a) => a.startsWith('des='))?.slice(4), primer = des ? Math.max(0, fitxers.findIndex((f) => f.startsWith(des))) : 0;
m.trams.forEach((T, i) => {
  if (i < primer || (nomes && i > primer)) return;
  if (e.t !== i) { m.comenca(i); e = m.copia(); }
  const t0 = Date.now(), r = resol(e), tot = T.mapa.join(''), nom = `${fitxers[i].slice(0, 3)} «${T.d.nom}»${T.num ? '' : ' (pas)'}`;
  if (!r.cami) { mal++; console.log(`✗ ${nom}: NO es pot fer (${r.estats} estats)`); return; }
  console.log(`✓ ${nom}: ${r.cami.length} accions, ${r.cami.filter((a) => a === 'E').length} palanques, ${r.estats} estats, ${Date.now() - t0} ms${T.d.valoracio ? ` · dificultat ${T.d.valoracio.dificultat}` : ''}`); if (escriu) console.log('   ' + r.cami.join(' '));
  const prova = (si: boolean, no: Prohibit, que: string) => { const q = si ? resol(e, no).cami : null; if (q) { mal++; console.log(`   ⚠ es pot fer sense ${que}`); if (escriu) console.log('     ' + q.join(' ')); } };
  if (!process.argv.includes('rapid')) {
  prova(tot.includes('g'), { palanca: true }, 'tocar cap palanca'); prova(tot.includes('o'), { despren: true }, 'que es desprengui res'); prova(tot.includes('b'), { caixa: true }, 'moure la caixa'); }
  e = r.e;
});

if (nomes) process.exit(mal ? 1 : 0);
// el plànol, a escala (una lletra per casella)
const x0 = Math.min(...m.trams.map((T) => T.ox)), x1 = Math.max(...m.trams.map((T) => T.ox + T.W)), y0 = Math.min(...m.trams.map((T) => T.oy)), y1 = Math.max(...m.trams.map((T) => T.oy + T.H));
console.log(`\nL'estació, a escala: ${x1 - x0} × ${y1 - y0} caselles, ${m.trams.filter((T) => T.num).length} puzles i ${m.trams.filter((T) => !T.num).length} passos. Cap tram no en trepitja cap altre.\n`);
for (let y = y1 - 1; y >= y0; y--) console.log(Array.from({ length: x1 - x0 }, (_, i) => { const c = m.lletra(i + x0, y); return c === '#' ? '█' : c === '.' ? ' ' : c === ' ' ? '·' : c; }).join(''));
process.exit(mal ? 1 : 0);
