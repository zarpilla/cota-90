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
import { davantTapa, lloc, mira, senyals } from '../src/camera.ts';
import { Mon, NOTES, type Sala } from '../src/sim.ts';

const arrel = new URL('../', import.meta.url).pathname, dir = arrel + 'sales/', desat = arrel + 'eines/solucions.json', cau = arrel + 'node_modules/.cache/comprova/';
interface Fet { clau: string; be: boolean; text: string; entrades: number[][] }
const abans: Record<string, Fet> = existsSync(desat) ? JSON.parse(readFileSync(desat, 'utf8')) : {};
const regles = ['src/sim.ts', 'src/cerca.ts', 'dades/materials.json'].map((f) => readFileSync(arrel + f, 'utf8')).join('');
const tria = process.argv.slice(2), fitxers = readdirSync(dir).sort(), ara: Record<string, Fet> = {};
mkdirSync(cau, { recursive: true });
// (compilat i no interpretat: va dues vegades més de pressa)
buildSync({ entryPoints: [arrel + 'eines/juga.ts'], bundle: true, platform: 'node', format: 'esm', outfile: cau + 'juga.mjs' });
const cua = fitxers.filter((f) => {
  const s = JSON.parse(readFileSync(dir + f, 'utf8')) as Sala, { mapa, peces, basses, qui, juntes, sense_caigudes, sense_solucio_si_falta } = s;
  const clau = createHash('sha1').update(regles + JSON.stringify([mapa, peces, basses, qui, sense_caigudes, sense_solucio_si_falta, ...(juntes ? ['juntes'] : [])])).digest('hex');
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
// Les notes de totes les sales, una al costat de l'altra: es veu si un capítol puja a poc a poc i quines sales són més fluixes.
// (* encara només és una estimació). Els passos i els segons són els de la solució més curta.
const notes = fitxers.map((f) => ({ f, s: JSON.parse(readFileSync(dir + f, 'utf8')) as Sala })), colla = (n: number[]) => (n.reduce((a, b) => a + b, 0) / n.length).toFixed(1);
console.log(`\nNotes d'1 a 5 (*: estimada)\n${'sala'.padEnd(34)}${NOTES.map((n) => n.slice(0, 8).padStart(10)).join('')}    passos  segons`);
for (const c of new Set(fitxers.map((f) => f[0]))) {
  const seves = notes.filter((q) => q.f[0] === c);
  for (const { f, s } of seves) {
    const v = s.valoracio; if (!v || NOTES.some((n) => !(v[n] >= 1 && v[n] <= 5))) { process.exitCode = 1; console.log(`✗ ${f}: li falten notes (camp «valoracio»)`); continue; }
    console.log(`${f.slice(0, 4)} ${s.nom}`.padEnd(34) + NOTES.map((n) => `${v[n]}${v.confirmades?.includes(n) ? ' ' : '*'}`.padStart(10)).join('') + String(ara[f].text.match(/: (\d+) passos/)?.[1] ?? '?').padStart(10) + String(Math.round(ara[f].entrades.length / 60)).padStart(8));
  }
  const ok = seves.filter((q) => q.s.valoracio); if (ok.length > 1) console.log(`  mitjana del capítol ${c}`.padEnd(34) + NOTES.map((n) => `${colla(ok.map((q) => q.s.valoracio![n]))} `.padStart(10)).join('') + '\n');
}
const fluixes = notes.filter(({ s }) => s.valoracio && s.valoracio.originalitat + s.valoracio.sorpresa <= 4 && s.valoracio.relat <= 2).map(({ f, s }) => `${f.slice(0, 4)} ${s.nom}`);
if (fluixes.length) console.log(`Per repassar (poc originals, poca sorpresa i poc relat): ${fluixes.join(', ')}`);
// On és la càmera de cada sala i què hi queda tapat per una vora o per una silueta de davant (src/camera.ts)
const tapades: string[] = [], ambSenyal: string[] = []; let esquerra = 0;
for (const { f, s } of notes) {
  const m = new Mon(s), l = lloc(m), d = davantTapa(m); if (l[0] < 0) esquerra++;
  // (una sortida tapada ha de dur el seu senyal: només s'avisa si no hi cap)
  const q = senyals(m); if (q.length) ambSenyal.push(f.slice(0, 4)); const falta = q.filter((p) => !p.on).map((p) => `la sortida (${p.x}, ${p.y}), i no hi cap el senyal`), vistes = mira(m, l).amagat.filter((t) => !q.length || !t.startsWith('la sortida'));
  for (const t of [...vistes, ...falta, ...d]) tapades.push(`  ${f.slice(0, 4)} ${s.nom}: ${t}`);
}
console.log(`\nCàmera: ${fitxers.length - esquerra} sales des de la dreta i ${esquerra} des de l'esquerra. ${tapades.length ? `Coses que no es veuen prou:\n${tapades.join('\n')}` : 'No hi queda res tapat.'}${ambSenyal.length ? `\n  Amb senyal de sortida al davant: ${ambSenyal.join(', ')}.` : ''}`);
// Cada ambient ha de tenir les dues capes de música (eines/musica.py)
for (const a of [...new Set(notes.map(({ s }) => s.ambient))]) for (const c of ['fons', 'tema']) if (!existsSync(`${arrel}public/so/musica/${a}-${c}.ogg`)) { process.exitCode = 1; console.log(`✗ falta la música ${a}-${c}.ogg`); }
const malament = fitxers.filter((f) => !ara[f].be);
console.log(malament.length ? `\n✗ MALAMENT: ${malament.join(', ')}` : `\n✓ totes ${fitxers.length} tenen solució i cap drecera`);
if (malament.length) process.exitCode = 1;
