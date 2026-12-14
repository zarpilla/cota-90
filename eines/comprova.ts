/**
 * Juga cada sala provant-ho tot (cerca en amplada, amb les regles de debò) i en diu la solució més curta. Serveix per
 * saber que té solució i que no hi ha dreceres: sense cap de les peces de `sense_solucio_si_falta`, la sala NO n'ha de tenir.
 *   npm run comprova                totes
 *   npm run comprova -- 16 17       només aquestes (pel número del fitxer)
 * Les sales es reparteixen entre els processadors, i les que no han canviat (ni les regles) no es tornen a jugar: els
 * resultats són a eines/solucions.json, que també és el que fa servir ?demo.
 */
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { buildSync } from 'esbuild';
import type { Sala } from '../src/sim.ts';

const arrel = new URL('../', import.meta.url).pathname, dir = arrel + 'sales/', desat = arrel + 'eines/solucions.json', cau = arrel + 'node_modules/.cache/comprova/';
interface Fet { clau: string; be: boolean; text: string; entrades: number[][] }
const abans: Record<string, Fet> = existsSync(desat) ? JSON.parse(readFileSync(desat, 'utf8')) : {};
const regles = ['src/sim.ts', 'src/cerca.ts', 'dades/materials.json'].map((f) => readFileSync(arrel + f, 'utf8')).join('');
const tria = process.argv.slice(2), fitxers = readdirSync(dir).sort(), ara: Record<string, Fet> = {};
mkdirSync(cau, { recursive: true });
// (compilat i no interpretat: va dues vegades més de pressa)
buildSync({ entryPoints: [arrel + 'eines/juga.ts'], bundle: true, platform: 'node', format: 'esm', outfile: cau + 'juga.mjs' });
const cua = fitxers.filter((f) => {
  const s = JSON.parse(readFileSync(dir + f, 'utf8')) as Sala, { mapa, peces, basses, qui, sense_caigudes, sense_solucio_si_falta } = s;
  const clau = createHash('sha1').update(regles + JSON.stringify([mapa, peces, basses, qui, sense_caigudes, sense_solucio_si_falta])).digest('hex');
  if (!s.vida?.length) { console.log(`✗ ${f}: no hi ha res que es mogui (camp «vida»)`); process.exitCode = 1; }
  ara[f] = abans[f]?.clau === clau ? abans[f] : { clau, be: false, text: 'no comprovada', entrades: [] };
  return ara[f].clau !== abans[f]?.clau && (!tria.length || tria.some((t) => f.startsWith(t)));
});
console.log(`${cua.length} per jugar, ${fitxers.length - cua.length} que no han canviat`);
const desa = () => writeFileSync(desat, JSON.stringify(Object.fromEntries(fitxers.filter((f) => ara[f].text !== 'no comprovada').map((f) => [f, ara[f]]))));
await Promise.all([...Array(Math.max(1, Math.min(cpus().length - 2, 8)))].map(async () => {
  for (let f = cua.shift(); f; f = cua.shift()) {
    const g = f, t = Date.now(), r = await new Promise<string>((ok, no) => execFile('node', [cau + 'juga.mjs', dir + g], { maxBuffer: 1e8 }, (e, out, err) => (e ? no(new Error(err)) : ok(out))));
    Object.assign(ara[g], JSON.parse(r)); console.log(`${ara[g].text}   [${((Date.now() - t) / 1000).toFixed(0)} s]`); desa();
  }
}));
// Les dificultats, una al costat de l'altra: es veu si un capítol puja a poc a poc. (* encara només és una estimació)
console.log('\nDificultat (d\'1 a 5; amb *, estimada i no jugada encara per ningú més)');
for (const c of new Set(fitxers.map((f) => f[0]))) {
  console.log(`  capítol ${c}: ` + fitxers.filter((f) => f[0] === c).map((f) => { const s = JSON.parse(readFileSync(dir + f, 'utf8')) as Sala; if (!s.dificultat) { process.exitCode = 1; return `${f.slice(0, 4)} SENSE DIFICULTAT`; } return `${f.slice(2, 4)}:${s.dificultat}${s.dificultat_confirmada ? '' : '*'}`; }).join('  '));
}
const malament = fitxers.filter((f) => !ara[f].be);
console.log(malament.length ? `\n✗ MALAMENT: ${malament.join(', ')}` : `\n✓ totes ${fitxers.length} tenen solució i cap drecera`);
if (malament.length) process.exitCode = 1;
