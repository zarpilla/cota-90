/**
 * Mira que no falti cap traducció: frases de sales i capítols sense anglès, traduccions de frases que ja no hi són, i claus
 * de textos/<idioma>/joc.json que no quadren entre idiomes o amb index.html.   npm run textos
 */
import { readdirSync, readFileSync } from 'node:fs';
import type { Capitol } from '../src/historia.ts';
import type { Sala } from '../src/sim.ts';

const arrel = new URL('../', import.meta.url).pathname, llegeix = (f: string) => JSON.parse(readFileSync(arrel + f, 'utf8'));
const mals: string[] = []; let quantes = 0;
function compara(on: string, ca: string[], en: Record<string, string> = {}): void {
  const s = new Set(ca.filter(Boolean)); quantes += s.size;
  for (const t of s) if (!en[t]) mals.push(`${on}: falta «${t}»`);
  for (const t of Object.keys(en)) if (!s.has(t)) mals.push(`${on}: sobra «${t}» (ha canviat o ja no hi és)`);
}
const enSales = llegeix('textos/en/sales.json') as Record<string, Record<string, string>>, ids = new Set<string>();
for (const f of readdirSync(arrel + 'sales').sort()) {
  const s = llegeix('sales/' + f) as Sala, id = f.slice(0, 4); ids.add(id);
  compara(id, [s.nom, ...[...(s.frases ?? []), ...(s.trobada?.frases ?? [])].map((q) => q.diu), ...s.pistes], enSales[id]);
}
for (const id of Object.keys(enSales)) if (!ids.has(id)) mals.push(`${id}: traduïda, però la sala no hi és`);
const enCap = llegeix('textos/en/capitols.json') as Record<string, string>[];
(llegeix('dades/capitols.json') as Capitol[]).forEach((c, i) => compara(`capítol ${i + 1}`, [c.nom], enCap[i]));

const claus = (o: object, p = ''): [string, string][] => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? claus(v, `${p}${k}.`) : [[p + k, v as string] as [string, string]]));
const ca = new Map(claus(llegeix('textos/ca/joc.json'))), en = new Map(claus(llegeix('textos/en/joc.json'))); quantes += ca.size;
for (const k of new Set([...ca.keys(), ...en.keys()])) if (!ca.get(k) || !en.get(k)) mals.push(`joc.json: ${k} no és als dos idiomes`); else if (ca.get(k)!.includes('{n}') !== en.get(k)!.includes('{n}')) mals.push(`joc.json: ${k} té {n} només en un idioma`);
for (const [, k] of readFileSync(arrel + 'index.html', 'utf8').matchAll(/data-(?:t|nom)="([^"]+)"/g)) if (!ca.has(k)) mals.push(`index.html: no hi ha cap text ${k}`);

// «Història» (comuna amb l'Orbital Aqua): les mateixes claus i els mateixos paràgrafs
const mon = llegeix('textos/mon.json') as Record<'ca' | 'en', object>, monCa = new Map(claus(mon.ca)), monEn = new Map(claus(mon.en)); quantes += monCa.size;
for (const k of new Set([...monCa.keys(), ...monEn.keys()])) if (!monCa.has(k) || !monEn.has(k) || !monCa.get(k) !== !monEn.get(k)) mals.push(`mon.json: ${k} no és als dos idiomes`);

console.log(mals.length ? `✗ ${mals.length} per repassar:\n  ${mals.join('\n  ')}` : `✓ ${quantes} textos, tots en català i en anglès`);
if (mals.length) process.exitCode = 1;
