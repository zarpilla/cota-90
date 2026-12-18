/** Comprova el plànol de l'estació sencera. `npm run estacio`; amb un camí de fitxer, també hi escriu l'SVG. */
import fs from 'node:fs';
import { cami, errors, fesPla, llargada } from '../src/estacio/pla.ts';
import { Mon, type Dades } from '../src/mon.ts';

const p = fesPla(), e = errors(p), tot = [...p.sales, ...p.passos], n = (f: (q: (typeof tot)[0]) => number, m: typeof Math.max) => m(...tot.map(f)), L = llargada(cami(p));
const W = n((q) => q.x + q.w, Math.max) - n((q) => q.x, Math.min), H = n((q) => q.y + q.h, Math.max) - n((q) => q.y, Math.min), q: Record<string, number> = {}; for (const k of p.passos) q[k.tipus] = (q[k.tipus] ?? 0) + 1;
console.log(e.length ? e.map((s) => '✗ ' + s).join('\n') : '✓ Tot es toca i res no es trepitja.');
console.log(`${p.sales.length} sales, ${W} × ${H} caselles; el camí fa ${Math.round(L)} caselles, ${Math.round(L / 2.4 / 60)} min caminant sense parar.`); console.log(Object.entries(q).map(([a, b]) => `${a} ${b}`).join(', '));
console.log(p.capitols.map((c) => `${c.de}–${c.a} ${c.nom}`).join(' · ')); console.log('sales més petites:', p.sales.filter((s) => s.w < 14 || s.h < 8).map((s) => `${s.n} (${s.w}×${s.h})`).join(' ') || 'cap');
// Hi caben els trams del prototip? (per mida, i si s'hi entra i se'n surt per bandes oposades)
for (const f of fs.readdirSync('trams').filter((k) => /0\.json$/.test(k))) { const d = JSON.parse(fs.readFileSync('trams/' + f, 'utf8')) as { nom: string; mapa: string[] }, w = d.mapa[0].length, h = d.mapa.length; console.log(`  ${d.nom} (${w}×${h}): ${p.sales.filter((s) => !s.forma && s.w >= w && s.h >= h).length} llocs`); }
// El que ja és jugable ha de ser on diu el plànol, amb les mateixes mides
{ const m = new Mon(fs.readdirSync('trams').filter((k) => k.endsWith('.json')).sort().map((k) => JSON.parse(fs.readFileSync('trams/' + k, 'utf8')) as Dades)), s1 = p.sales[0], T0 = m.trams[0], dx = T0.ox - s1.x, dy = T0.oy - s1.y, passos = p.passos.filter((q) => q.w); let np = 0, mal = 0;
  for (const T of m.trams) { const q = T.num ? p.sales[T.num - 1] : passos[np++], nom = T.num ? `sala ${T.num}` : `pas ${np}`, a = [T.ox - dx, T.oy - dy, T.W, T.H].join(), b = q ? [q.x, q.y, q.w, q.h].join() : '—';
    if (a !== b) { mal++; e.push(`${nom} («${T.d.nom}») és a ${a} i el plànol diu ${b}`); } }
  console.log(mal ? `✗ ${mal} trams no són on diu el plànol` : `✓ Els ${m.trams.length} trams jugables (${m.trams.filter((T) => T.num).length} sales) són on diu el plànol.`); if (mal) console.log(e.slice(-mal).join('\n')); }
if (process.argv[2]) { const { dibuixa } = await import('../src/estacio/dibuix.ts'); fs.writeFileSync(process.argv[2], dibuixa(p)); }
process.exitCode = e.length ? 1 : 0;
