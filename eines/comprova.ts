/**
 * Juga cada sala provant-ho tot (cerca en amplada, amb les regles de debò) i en diu la solució més curta. Serveix per
 * saber que té solució i que no hi ha dreceres: sense cap de les peces de `sense_solucio_si_falta`, la sala NO n'ha de tenir.
 *   npm run comprova             totes
 *   npm run comprova -- --desa   i desa les entrades de la solució a eines/solucions.json (per veure-les al joc)
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resol, type Pas } from '../src/cerca.ts';
import type { Sala } from '../src/sim.ts';

const dir = new URL('../sales/', import.meta.url);
const sales: Sala[] = readdirSync(dir).sort().map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')));
const sense = (s: Sala, lletres: string): Sala => ({ ...s, mapa: s.mapa.map((f) => [...f].map((c) => (lletres.includes(c) ? '.' : c)).join('')) });
const trampes: [string, Sala][] = sales.flatMap((s) => s.sense_solucio_si_falta.map((l): [string, Sala] => [`${s.nom} sense «${l}»`, sense(s, l)]));
let malament = 0; const solucions: Pas[][] = [];
for (const s of sales) {
  const r = resol(s);
  if ('passos' in r) { console.log(`✓ ${s.nom}: ${r.passos.length} passos, ${r.passos.filter((p) => p === 'roda').length} rodes, ${(r.entrades.length / 60).toFixed(0)} s (${r.estats} estats)\n   ${r.passos.join(' ')}`); solucions.push(r.entrades); }
  else { console.log(`✗ ${s.nom}: SENSE SOLUCIÓ (${r.estats} estats)`); malament++; }
}
for (const [nom, s] of trampes) { const r = resol(s); const te = 'passos' in r; if (te) malament++; console.log(`${te ? '✗ DRECERA' : '✓ sense solució, com toca'}: ${nom} (${r.estats} estats)${te ? '\n   ' + r.passos.join(' ') : ''}`); }
if (process.argv.includes('--desa')) writeFileSync(new URL('solucions.json', import.meta.url), JSON.stringify(solucions));
process.exit(malament ? 1 : 0);
