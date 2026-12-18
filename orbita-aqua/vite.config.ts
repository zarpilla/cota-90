import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

// `@resclosa/comu.ts`: el mòdul comú amb Resclosa 90 (la persona i el so), que viu al seu repo, ../resclosa.
export default defineConfig({
  base: './',
  build: { target: 'es2022' },
  resolve: { alias: { '@resclosa': fileURLToPath(new URL('../resclosa/src', import.meta.url)) }, dedupe: ['three'] },
  server: { fs: { allow: ['..'] } },
});
