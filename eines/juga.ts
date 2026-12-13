/** Juga una sala (el fitxer que li diuen) i escriu què ha trobat. El crida eines/comprova.ts. */
import { readFileSync } from 'node:fs';
import { resol } from '../src/cerca.ts';
import type { Sala } from '../src/sim.ts';

const s: Sala = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const sense = (l: string): Sala => ({ ...s, mapa: s.mapa.map((f) => f.replaceAll(l, '.')) });
const r = resol(s); let be = 'passos' in r;
const linies = ['passos' in r ? `✓ ${s.nom}: ${r.passos.length} passos, ${(r.entrades.length / 60).toFixed(0)} s (${r.estats} estats)\n   ${r.passos.join(' ')}` : `✗ ${s.nom}: SENSE SOLUCIÓ (${r.estats} estats)`];
for (const l of s.sense_solucio_si_falta) { const q = resol(sense(l)); if ('passos' in q) { be = false; linies.push(`  ✗ DRECERA sense «${l}»: ${q.passos.join(' ')}`); } else linies.push(`  ✓ sense «${l}» no en té (${q.estats})`); }
console.log(JSON.stringify({ be, text: linies.join('\n'), entrades: 'entrades' in r ? r.entrades : [] }));
