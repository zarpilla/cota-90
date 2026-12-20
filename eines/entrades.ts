/**
 * `npm run prova:entrades`: passa per tot el joc, en un Chrome sense finestra, com qui hi juga (les escenes, els cartells i totes les sales
 * seguides), i comprova que a cada sala es vegin les persones que hi ha d'haver. El que fa la pàgina és a eines/prova/entrades.ts.
 * Les altres proves no ho poden veure: `comprova` juga les regles sense dibuixar res, i `prova` només mira com es mou la persona.
 * Chrome: $CHROME, o el del sistema.
 */
import { createServer } from 'vite';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ARREL = fileURLToPath(new URL('..', import.meta.url)), SALES = readdirSync(ARREL + 'sales').filter((f) => f.endsWith('.json')).map((f) => f.slice(0, 4)).sort();
const chrome = [process.env.CHROME, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((c) => c && existsSync(c));
if (!chrome) { console.error('✗ No trobo Chrome (posa-ho a $CHROME).'); process.exit(1); }

interface Missatge { sala?: string; qui?: Record<string, number>; minim?: number; fi?: boolean; error?: string }
const vistes: string[] = []; let mal = 0, acaba: (e: string) => void = () => {}; const final = new Promise<string>((ok) => { acaba = ok; });
function rep(m: Missatge): void {
  if (m.sala && m.qui) {
    vistes.push(m.sala); const no = Object.entries(m.qui).filter(([, n]) => n < m.minim!);
    if (no.length || !Object.keys(m.qui).length) { mal++; console.log(`✗ ${m.sala}: no es veu ${no.map(([q, n]) => `${q} (${n} píxels)`).join(' ni ') || 'ningú'}`); } else if (process.argv.includes('--tot')) console.log(`✓ ${m.sala}: ${JSON.stringify(m.qui)}`);
  } else acaba(m.error ?? '');
}
const servidor = await createServer({ root: ARREL, cacheDir: 'node_modules/.vite-entrades', logLevel: 'error', server: { port: 5297, strictPort: false, hmr: false }, plugins: [{ name: 'resultat', configureServer(s) { s.middlewares.use('/resultat', (q, r) => { let t = ''; q.on('data', (d) => { t += d; }); q.on('end', () => { rep(JSON.parse(t) as Missatge); r.end(); }); }); } }] });
await servidor.listen();
const perfil = mkdtempSync(join(tmpdir(), 'cota-entrades-'));
const p = spawn(chrome, ['--headless=new', '--no-sandbox', '--mute-audio', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--window-size=640,360', `--user-data-dir=${perfil}`, servidor.resolvedUrls!.local[0] + 'eines/prova/entrades.html'], { stdio: 'ignore' });
p.on('exit', () => acaba('el Chrome s\'ha tancat'));
const temps = setTimeout(() => acaba('massa estona'), 35 * 60_000), error = await final; clearTimeout(temps);
p.removeAllListeners('exit'); const mort = new Promise((ok) => p.on('exit', ok)); p.kill(); await mort; await servidor.close(); rmSync(perfil, { recursive: true, force: true, maxRetries: 5 });

const falten = SALES.filter((s) => !vistes.includes(s));
if (error) console.log(`✗ La passada no ha acabat: ${error}`);
if (falten.length) console.log(`✗ Sales on no s'ha arribat: ${falten.join(' ')}`);
if (error || falten.length || mal) { if (mal) console.log(`\n${mal} sales on falta algú.`); process.exit(1); }
console.log(`✓ A les ${vistes.length} sales, seguides i passant per les escenes, s'hi veu tothom.`);
