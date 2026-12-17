/** Comprova el plànol de l'estació sencera. `npm run estacio`; amb un camí de fitxer, també hi escriu l'SVG. */
import fs from 'node:fs';
import { cami, errors, fesPla, llargada } from '../src/estacio/pla.ts';

const p = fesPla(), e = errors(p), tot = [...p.sales, ...p.passos], n = (f: (q: (typeof tot)[0]) => number, m: typeof Math.max) => m(...tot.map(f)), L = llargada(cami(p));
const W = n((q) => q.x + q.w, Math.max) - n((q) => q.x, Math.min), H = n((q) => q.y + q.h, Math.max) - n((q) => q.y, Math.min), q: Record<string, number> = {}; for (const k of p.passos) q[k.tipus] = (q[k.tipus] ?? 0) + 1;
console.log(e.length ? e.map((s) => '✗ ' + s).join('\n') : '✓ Tot es toca i res no es trepitja.');
console.log(`${p.sales.length} sales, ${W} × ${H} caselles; el camí fa ${Math.round(L)} caselles, ${Math.round(L / 2.4 / 60)} min caminant sense parar.`); console.log(Object.entries(q).map(([a, b]) => `${a} ${b}`).join(', '));
console.log(p.capitols.map((c) => `${c.de}–${c.a} ${c.nom}`).join(' · ')); console.log('sales més petites:', p.sales.filter((s) => s.w < 14 || s.h < 8).map((s) => `${s.n} (${s.w}×${s.h})`).join(' ') || 'cap');
// Hi caben els trams del prototip? (per mida, i si s'hi entra i se'n surt per bandes oposades)
for (const f of fs.readdirSync('trams').filter((k) => /0\.json$/.test(k))) { const d = JSON.parse(fs.readFileSync('trams/' + f, 'utf8')) as { nom: string; mapa: string[] }, w = d.mapa[0].length, h = d.mapa.length; console.log(`  ${d.nom} (${w}×${h}): ${p.sales.filter((s) => !s.forma && s.w >= w && s.h >= h).length} llocs`); }
if (process.argv[2]) { const { dibuixa } = await import('../src/estacio/dibuix.ts'); fs.writeFileSync(process.argv[2], dibuixa(p)); }
process.exitCode = e.length ? 1 : 0;
