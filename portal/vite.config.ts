import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import tailwindcss from '@tailwindcss/vite';

/**
 * The plugin portal (GitHub Pages): a small page of its own on the app's UI library and theme. It reads the catalog
 * that `scripts/plugin-catalog.mjs` writes into portal/public/ (npm run portal / portal:build). Relative paths, so it
 * works under any address (https://<owner>.github.io/<repository>/).
 */
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  plugins: [vue(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
  build: { outDir: fileURLToPath(new URL('../dist-portal', import.meta.url)), emptyOutDir: true },
  server: { port: 5197 },
});
