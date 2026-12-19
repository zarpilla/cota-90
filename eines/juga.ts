/** Fa una sola cerca d'una sala i n'escriu el resultat: la solució o, si li diuen una lletra, si n'hi ha sense aquesta peça. El crida eines/comprova.ts. */
import { readFileSync } from 'node:fs';
import { setPriority } from 'node:os';
import { resol } from '../src/cerca.ts';
import type { Sala } from '../src/sim.ts';

setPriority(19);                     // (la més baixa: qualsevol altra cosa de l'ordinador passa al davant)
const s: Sala = JSON.parse(readFileSync(process.argv[2], 'utf8')), l = process.argv[3] ?? '';
const r = resol(l ? { ...s, mapa: s.mapa.map((f) => f.replaceAll(l, '.')) } : s), te = 'passos' in r;
const text = l ? (te ? `  ✗ DRECERA sense «${l}»: ${r.passos.join(' ')}` : `  ✓ sense «${l}» no en té (${r.estats})`)
  : te ? `✓ ${s.nom}: ${r.passos.length} passos, ${(r.entrades.length / 60).toFixed(0)} s (${r.estats} estats)\n   ${r.passos.join(' ')}` : `✗ ${s.nom}: SENSE SOLUCIÓ (${r.estats} estats)`;
console.log(JSON.stringify({ be: l ? !te : te, text, entrades: te && !l ? r.entrades : [] }));
