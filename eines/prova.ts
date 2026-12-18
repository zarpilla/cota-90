/**
 * `npm run prova`: la persona (el mòdul comú amb l'Orbital Aqua, src/comu.ts) encara es mou com s'havia aprovat.
 * Obre eines/prova/persona.html en un Chrome sense finestra i en compara els posats amb eines/prova/persona.json.
 * `npm run prova -- --aprova`: el que fa ara passa a ser el bo (només si el canvi és volgut). Chrome: $CHROME, o el del sistema.
 */
import { createServer } from 'vite';
import { execFile } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ARREL = fileURLToPath(new URL('..', import.meta.url)), BO = fileURLToPath(new URL('prova/persona.json', import.meta.url)), MARGE = 0.006;      // (radiants, o caselles per a on és)
const chrome = [process.env.CHROME, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((c) => c && existsSync(c));
if (!chrome) { console.error('✗ No trobo Chrome (posa-ho a $CHROME).'); process.exit(1); }

const servidor = await createServer({ root: ARREL, logLevel: 'error', server: { port: 5296, strictPort: false } }); await servidor.listen();
const url = servidor.resolvedUrls!.local[0] + 'eines/prova/persona.html';
const dom = await new Promise<string>((ok, ko) => execFile(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--mute-audio', '--virtual-time-budget=60000', '--dump-dom', url], { maxBuffer: 1 << 28, timeout: 180_000 }, (e, out) => (e ? ko(e) : ok(out))));
await servidor.close();
const text = (dom.match(/<pre id="resultat">([\s\S]*?)<\/pre>/)?.[1] ?? '').replaceAll('&quot;', '"').replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>');
if (!text.startsWith('{')) { console.error('✗ La pàgina de prova no ha acabat bé:\n' + text.slice(0, 2000)); process.exit(1); }
type R = Record<string, Record<string, number[][]>>;
const ara: R = JSON.parse(text);
if (process.argv.includes('--aprova') || !existsSync(BO)) { writeFileSync(BO, JSON.stringify(ara) + '\n'); console.log('✓ Posats aprovats: eines/prova/persona.json'); process.exit(0); }

const bo: R = JSON.parse(readFileSync(BO, 'utf8')); let mal = 0;
for (const qui of Object.keys(bo)) for (const nom of Object.keys(bo[qui])) {
  const a = ara[qui]?.[nom], b = bo[qui][nom];
  if (!a || a.length !== b.length) { mal++; console.log(`✗ ${qui} · ${nom}: ${a ? 'dura diferent' : 'ja no hi és'}`); continue; }
  // (cada fila: un quaternió per os, i al final on és el maluc. Els girs es comparen per l'angle que hi ha entre tots dos, normalitzats perquè
  //  arrodonits ja no són unitaris; q i -q són el mateix)
  let max = 0, on = 0; a.forEach((f, i) => { const g = b[i], n = (f.length - 3) / 4;
    for (let k = 0; k < n; k++) { const q = f.slice(4 * k, 4 * k + 4), r = g.slice(4 * k, 4 * k + 4), dot = Math.abs(q.reduce((t, v, j) => t + v * r[j], 0)) / Math.hypot(...q) / Math.hypot(...r), d = 2 * Math.acos(Math.min(1, dot)); if (d > max) { max = d; on = i; } }
    for (let k = 4 * n; k < f.length; k++) { const d = Math.abs(f[k] - g[k]); if (d > max) { max = d; on = i; } } });
  if (max > MARGE) { mal++; console.log(`✗ ${qui} · ${nom}: ha canviat (fins a ${max.toFixed(3)} rad o m, cap als ${(on * 10 / 60).toFixed(1)} s)`); }
}
for (const qui of Object.keys(ara)) for (const nom of Object.keys(ara[qui])) if (!bo[qui]?.[nom]) console.log(`· ${qui} · ${nom}: moviment nou, encara sense aprovar`);
if (mal) { console.log(`\n${mal} moviments han canviat. Si és volgut: npm run prova -- --aprova`); process.exit(1); }
console.log(`✓ La persona es mou com s'havia aprovat (${Object.values(ara).reduce((n, q) => n + Object.keys(q).length, 0)} moviments).`);
