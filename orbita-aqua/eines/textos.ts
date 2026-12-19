/**
 * Mira que no falti cap traducció: noms, frases i pistes de trams sense anglès, traduccions de frases que ja no hi són, i claus de
 * textos/<idioma>/joc.json que no quadren entre idiomes o amb index.html. Com a Resclosa 90.   npm run textos
 */
import { readdirSync, readFileSync } from 'node:fs';
import type { Dades } from '../src/mon.ts';

const arrel = new URL('../', import.meta.url).pathname, llegeix = (f: string) => JSON.parse(readFileSync(arrel + f, 'utf8'));
const mals: string[] = []; let quantes = 0;
const enTrams = llegeix('textos/en/trams.json') as Record<string, Record<string, string>>, ids = new Set<string>();
for (const f of readdirSync(arrel + 'trams').filter((f) => f.endsWith('.json')).sort()) {
  const d = llegeix('trams/' + f) as Dades, id = f.replace(/\.json$/, ''), s = new Set([d.nom, ...(d.frases ?? []), ...(d.pistes ?? [])].filter(Boolean)), en = enTrams[id] ?? {}; ids.add(id); quantes += s.size;
  for (const t of s) if (!en[t]) mals.push(`${id}: falta «${t}»`);
  for (const t of Object.keys(en)) if (!s.has(t)) mals.push(`${id}: sobra «${t}» (ha canviat o ja no hi és)`);
}
for (const id of Object.keys(enTrams)) if (!ids.has(id)) mals.push(`${id}: traduït, però el tram no hi és`);

const claus = (o: object, p = ''): [string, string][] => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? claus(v, `${p}${k}.`) : [[p + k, v as string] as [string, string]]));
const ca = new Map(claus(llegeix('textos/ca/joc.json'))), en = new Map(claus(llegeix('textos/en/joc.json'))); quantes += ca.size;
const forats = (t: string) => [...t.matchAll(/\{\w+\}/g)].map((x) => x[0]).sort().join();
for (const k of new Set([...ca.keys(), ...en.keys()])) if (!ca.get(k) || !en.get(k)) mals.push(`joc.json: ${k} no és als dos idiomes`); else if (forats(ca.get(k)!) !== forats(en.get(k)!)) mals.push(`joc.json: ${k} no té els mateixos {…} als dos idiomes`);
for (const [, k] of readFileSync(arrel + 'index.html', 'utf8').matchAll(/data-(?:t|nom)="([^"]+)"/g)) if (!ca.has(k)) mals.push(`index.html: no hi ha cap text ${k}`);

console.log(mals.length ? `✗ ${mals.length} per repassar:\n  ${mals.join('\n  ')}` : `✓ ${quantes} textos, tots en català i en anglès`);
if (mals.length) process.exitCode = 1;
