/**
 * Juga el joc sencer provant-ho tot, tram a tram i amb el cos de debò (les mateixes regles que el joc): cada tram comença tal com
 * ha acabat l'anterior, al mateix mapa. Es pot fer? quantes accions vol? i es pot fer sense el que se suposa que cal?
 * També comprova que el mapa és real: que cap tram en trepitja un altre. I n'escriu el plànol.
 * `npm run comprova` (-- cami: escriu també les solucions; -- prototip: els sis trams del primer prototip; -- des=150: comença per aquest
 * tram, tal com s'hi entra, i se salta els d'abans; -- nomes=150: només aquest; -- max=200000: quants estats prova com a molt;
 * -- dir=/un/altre/lloc: els trams d'una altra carpeta; -- rapid: sense buscar dreceres; -- tot: torna'ls a jugar tots).
 * Cada tram es busca sol, en un procés a part, amb només ell i els dos del costat (amb l'estació sencera a cada pas era unes 60 vegades més lent),
 * i uns quants alhora (-- fils=8). Després la solució es torna a jugar a l'estació sencera, tot seguit, que és el que val.
 * Un tram massa gran per buscar-lo sencer: -- nomes=700 "solucio=-- E ++ ..." hi desa una solució trobada a part, si guanya (sense saber si té dreceres).
 * -- rejuga: si només han canviat les regles, torna a jugar les solucions desades en lloc de buscar-les; les que encara guanyen valen (les dreceres no es tornen a mirar).
 * Un tram amb "esborrany": true se salta.
 * Les solucions es desen a eines/solucions.json: un tram que no ha canviat (ni les regles, ni cap tram d'abans) no es torna a
 * buscar; se'n torna a jugar la solució desada, que és de seguida, i si encara guanya, val.
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { Mon, type Dades, type Estat } from '../src/mon.ts';
import { ACCIONS, rejuga as rejugaM, resol as resolM, type Prohibit } from '../src/cerca.ts';

const arg = (k: string) => process.argv.find((a) => a.startsWith(k + '='))?.slice(k.length + 1), altre = arg('dir');
const dir = altre ? new URL(`file://${altre.replace(/\/?$/, '/')}`) : new URL(process.argv.includes('prototip') ? '../trams/prototip/' : '../trams/', import.meta.url), fitxers = readdirSync(dir).filter((f) => f.endsWith('.json')).sort(), escriu = process.argv.includes('cami');
const MAX = Number(process.argv.find((a) => a.startsWith('max='))?.slice(4) ?? 400000);
// (la cerca és a src/cerca.ts: també la fa servir el joc, per l'avís de «sense solució»)
const dades = fitxers.map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as Dades), m = new Mon(dades);
/** Torna a jugar una solució a l'estació sencera: tal com s'hi arriba del tram d'abans o, si amb l'embranzida no quadra pas a pas, des del començament del tram (com la R). */
const rejuga = (e: Estat, cami: string[]) => { const fi = rejugaM(m, e, cami); if (fi) return fi; m.comenca(e.t); return rejugaM(m, m.copia(), cami); };
const rapid = process.argv.includes('rapid');
interface Trobat { cami: string[] | null; estats: number; ms: number; avisos: { que: string; cami: string[] | null }[] }
/** Busca la solució d'un tram (i les dreceres) amb només ell i els del costat. */
function busca(i: number): Trobat {
  const t0 = Date.now(), p = Math.max(0, i - 1), l = new Mon(dades.slice(p, i + 2)), ai = m.arribaIri; Object.defineProperty(l, 'arribaIri', { value: ai < 0 || i < ai ? -1 : Math.max(0, ai - p) });
  l.comenca(i - p); const inici = l.copia(), mapa = l.trams[i - p].mapa.join(''), cerca = (no: Prohibit) => { const fina = resolM(l, inici, no, MAX); return fina.cami || fina.estats <= MAX ? fina : resolM(l, inici, no, MAX, 2.5); }          /* (massa estats: més gruixuda) */, r = cerca({}), avisos: Trobat['avisos'] = [];
  if (r.cami && !rapid) for (const [lletra, no, que] of [['g', { palanca: true }, 'tocar cap palanca'], ['o', { despren: true }, 'que es desprengui res'], ['b', { caixa: true }, 'moure la caixa']] as [string, Prohibit, string][]) if (mapa.includes(lletra)) { const q = cerca(no); if (q.cami) avisos.push({ que, cami: q.cami }); }
  return { cami: r.cami, estats: r.estats, ms: Date.now() - t0, avisos };
}
// (un fill: busca un tram i n'escriu el resultat)
const fill = arg('fill'); if (fill) { process.stdout.write(JSON.stringify(busca(Number(fill))), () => process.exit(0)); await new Promise(() => {}); }
// On es desen les solucions (només les de la carpeta de sempre). La clau d'un tram: les regles, el tram (sense notes, textos, finestres ni decoració) i la clau
// del d'abans, perquè cada tram comença tal com acaba l'anterior.
interface Desat { clau: string; cami: string[]; estats: number; avisos: string[] }
const desat = !altre && !process.argv.includes('prototip') ? new URL('solucions.json', import.meta.url) : null, tot = process.argv.includes('tot');
const abans: Record<string, Desat> = desat && existsSync(desat) ? JSON.parse(readFileSync(desat, 'utf8')) : {}, ara: Record<string, Desat> = { ...abans };
const regles = ['../src/mon.ts', '../src/cerca.ts', '../../src/comu.ts'].map((f) => readFileSync(new URL(f, import.meta.url), 'utf8')).join('') + JSON.stringify(ACCIONS);
const claus: string[] = []; dades.forEach((d, i) => { const { valoracio: _v, nom: _n, pistes: _p, vida: _d, frases: _f, parla: _q, diuen: _c, finestres: _w, ...joc } = d as Dades & { valoracio?: unknown }; claus.push(createHash('sha1').update(regles + JSON.stringify(joc) + (claus[i - 1] ?? '')).digest('hex')); });

let mal = 0, e = m.copia(); const nomes = process.argv.find((a) => a.startsWith('nomes='))?.slice(6), des = nomes ?? process.argv.find((a) => a.startsWith('des='))?.slice(4), primer = des ? Math.max(0, fitxers.findIndex((f) => f.startsWith(des))) : 0;
// els que no tenen la solució desada (o ha canviat alguna cosa), uns quants alhora
const esborrany = (i: number) => !!(dades[i] as { esborrany?: boolean }).esborrany;
const REJUGA = process.argv.includes('rejuga'); if (REJUGA) dades.forEach((_, i) => { const v = abans[fitxers[i]]; if (!v || v.clau === claus[i]) return; m.comenca(i); if (rejuga(m.copia(), v.cami)) ara[fitxers[i]] = abans[fitxers[i]] = { ...v, clau: claus[i] }; else console.log(`  ${fitxers[i]}: la solució desada ja no guanya`); }); if (REJUGA && desat) writeFileSync(desat, JSON.stringify(ara, null, 1));
const perFer = m.trams.map((_, i) => i).filter((i) => i >= primer && !esborrany(i) && !(nomes && i > primer) && (tot || abans[fitxers[i]]?.clau !== claus[i])), trobats = new Map<number, Trobat>(), donada = nomes && arg('solucio')?.trim().split(/\s+/), FILS = Number(arg('fils') ?? Math.max(1, Math.floor(cpus().length / 2)));
if (donada) { trobats.set(primer, { cami: donada, estats: 0, ms: 0, avisos: [] }); perFer.length = 0; }
const unFill = (i: number) => new Promise<void>((fet) => { let surt = ''; const f = spawn(process.execPath, [...process.execArgv, ...process.argv.slice(1).filter((a) => !a.startsWith('nomes=') && !a.startsWith('des=')), `fill=${i}`], { stdio: ['ignore', 'pipe', 'ignore'] }); f.stdout.on('data', (d) => (surt += d)); f.on('close', () => { try { trobats.set(i, JSON.parse(surt)); } catch { /* ha petat (la memòria): es dirà a sota */ } if (perFer.length > 1) process.stderr.write(`\r${trobats.size}/${perFer.length} `); fet(); }); });
{ const cua = [...perFer]; await Promise.all(Array.from({ length: Math.min(FILS, cua.length) }, async () => { while (cua.length) await unFill(cua.shift()!); })); }
m.trams.forEach((T, i) => {
  if (i < primer || (nomes && i > primer)) return;
  if (e.t !== i) { m.comenca(i); e = m.copia(); }
  const nom = `${fitxers[i].slice(0, 3)} «${T.d.nom}»${T.num ? '' : ' (pas)'}`, vell = abans[fitxers[i]];
  if (esborrany(i)) { console.log(`· ${nom}: esborrany, no es comprova`); return; }
  if (!tot && !donada && vell?.clau === claus[i]) {
    const fi = rejuga(e, vell.cami);
    if (fi) { console.log(`✓ ${nom}: ${vell.cami.length} accions, ${vell.cami.filter((a) => a === 'E').length} palanques (desada)${T.d.valoracio ? ` · dificultat ${T.d.valoracio.dificultat}` : ''}`); if (escriu) console.log('   ' + vell.cami.join(' ')); for (const a of vell.avisos) { mal++; console.log(`   ⚠ ${a}`); } e = fi; return; }
    console.log(`  ${nom}: la solució desada ja no guanya; la torno a buscar`); trobats.set(i, busca(i));
  }
  const r = trobats.get(i), fi = r?.cami ? rejuga(e, r.cami) : null;
  if (!r || !r.cami || !fi) { mal++; console.log(`✗ ${nom}: ${!r ? 'la cerca ha petat' : r.cami ? "la solució no val a l'estació sencera" : r.estats > MAX ? `massa estats (${r.estats}); prova amb max=` : `NO es pot fer (${r.estats} estats)`}`); delete ara[fitxers[i]]; return; }
  console.log(`✓ ${nom}: ${r.cami.length} accions, ${r.cami.filter((a) => a === 'E').length} palanques, ${r.estats} estats, ${r.ms} ms${T.d.valoracio ? ` · dificultat ${T.d.valoracio.dificultat}` : ''}`); if (escriu) console.log('   ' + r.cami.join(' '));
  const avisos = r.avisos.map((a) => `es pot fer sense ${a.que}`); r.avisos.forEach((a, k) => { mal++; console.log(`   ⚠ ${avisos[k]}`); if (escriu) console.log('     ' + a.cami!.join(' ')); });
  if (!rapid) { ara[fitxers[i]] = { clau: claus[i], cami: r.cami, estats: r.estats, avisos }; if (desat) writeFileSync(desat, JSON.stringify(ara, null, 1)); }
  e = fi;
});

if (nomes) process.exit(mal ? 1 : 0);
// el plànol, a escala (una lletra per casella)
const x0 = Math.min(...m.trams.map((T) => T.ox)), x1 = Math.max(...m.trams.map((T) => T.ox + T.W)), y0 = Math.min(...m.trams.map((T) => T.oy)), y1 = Math.max(...m.trams.map((T) => T.oy + T.H));
console.log(`\nL'estació, a escala: ${x1 - x0} × ${y1 - y0} caselles, ${m.trams.filter((T) => T.num).length} puzles i ${m.trams.filter((T) => !T.num).length} passos. Cap tram no en trepitja cap altre.\n`);
for (let y = y1 - 1; y >= y0; y--) console.log(Array.from({ length: x1 - x0 }, (_, i) => { const c = m.lletra(i + x0, y); return c === '#' ? '█' : c === '.' ? ' ' : c === ' ' ? '·' : c; }).join(''));
process.exit(mal ? 1 : 0);
