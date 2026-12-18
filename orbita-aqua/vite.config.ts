import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

// `@resclosa/comu.ts`: el mòdul comú amb Resclosa 90 (la persona i el so), a ../src, al mateix repo.
// Cada compilació té un identificador, com a la 90: el joc el porta a dins i el publica a `versio.txt` (../src/versio.ts).
const VERSIO = Date.now().toString(36);
export default defineConfig({
  base: './',
  define: { __VERSIO__: JSON.stringify(VERSIO) },
  plugins: [{ name: 'versio', apply: 'build', generateBundle() { this.emitFile({ type: 'asset', fileName: 'versio.txt', source: VERSIO }); } }],
  build: { target: 'es2022' },
  resolve: { alias: { '@resclosa': fileURLToPath(new URL('../src', import.meta.url)) }, dedupe: ['three'] },
  server: { fs: { allow: ['..'] } },
});
