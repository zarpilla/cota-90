import { defineConfig } from 'vite';

// Cada compilació té un identificador: el joc el porta a dins i el publica a `versio.txt`. Si el del servidor canvia,
// el joc es recarrega sol en un moment segur (vegeu `versio.ts`).
const VERSIO = Date.now().toString(36);

export default defineConfig({
  base: './',
  build: { target: 'es2022' },
  define: { __VERSIO__: JSON.stringify(VERSIO) },
  plugins: [{ name: 'versio', apply: 'build', generateBundle() { this.emitFile({ type: 'asset', fileName: 'versio.txt', source: VERSIO }); } }],
});
