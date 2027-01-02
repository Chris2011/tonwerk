import { fileURLToPath, URL } from 'node:url';
import { defineConfig, type PluginOption } from 'vite';
import vue from '@vitejs/plugin-vue';
import tailwindcss from '@tailwindcss/vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { alphaTab } from '@coderline/alphatab-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { remoteBridge } from './src/plugins/builtin/remote-api/server/vitePlugin';
import { aiProxy } from './src/devServer/aiProxy';

/**
 * Extra plugins per mode. `lan` (npm run dev:lan): https with a self-signed certificate, so phones and
 * iPads in the same network may use the microphone – browsers allow it only on https or localhost.
 */
const MODE_PLUGINS: Record<string, () => PluginOption[]> = {
  lan: () => [basicSsl()],
};

/**
 * The installed app (MASTERPLAN 7.11). The service worker keeps everything for offline use: the app, Fredoka and
 * Bravura (woff2 only – every browser that installs apps reads it), the samples and the SONiVOX SoundFont (.sf3, the
 * one the player loads). It asks before switching to a new version (`registerType: 'prompt'`, see `src/pwa/`).
 * Not in the package tonwerk-bridge: its server is always there when the app is used. Not in the desktop app (the Tauri
 * CLI sets TAURI_ENV_PLATFORM): it brings its files itself.
 * Song files open in the installed app where the browser supports file handling (Chrome and Edge on the desktop).
 */
const pwa = (base: string, disable: boolean) =>
  VitePWA({
    disable,
    registerType: 'prompt',
    injectRegister: false,
    manifest: {
      name: 'Tonwerk',
      short_name: 'Tonwerk',
      description: 'One music program for everything: tune, learn, play songs and more.',
      lang: 'en',
      start_url: base,
      scope: base,
      display: 'standalone',
      theme_color: '#16130f',
      background_color: '#16130f',
      icons: [
        { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
      file_handlers: [
        {
          action: `${base}library`,
          accept: {
            'application/x-guitar-pro': ['.gp', '.gp3', '.gp4', '.gp5', '.gpx'],
            'application/vnd.recordare.musicxml+xml': ['.musicxml', '.xml'],
            'application/vnd.recordare.musicxml': ['.mxl'],
            'audio/midi': ['.mid', '.midi', '.kar'],
            'text/plain': ['.atex', '.alphatex'],
          },
        },
      ],
    },
    workbox: {
      globPatterns: ['**/*.{js,css,html,svg,png,woff2,mp3,sf3,wasm,bin}'],
      // Bravura as an SVG font (1.8 MB) is for old browsers only; ONNX Runtime (14 MB) is kept with the model it is for.
      globIgnores: ['font/*.svg', '**/ort-*.wasm'],
      // alphaTab's core is about 1.3 MB.
      maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      navigateFallback: 'index.html',
    },
  });

/**
 * Where the app is served from: `/` by default, `/tonwerk/` on GitHub Pages (the release workflow sets BASE_PATH).
 * The router, the manifest, the service worker and the player's font and SoundFont follow it.
 */
const BASE = process.env.BASE_PATH ?? '/';

export default defineConfig(({ mode }) => ({
  base: BASE,
  // alphaTab (ADR-004): bundles its worker and audio worklet and copies its font and SoundFont to public/font and
  // public/soundfont (generated, git-ignored).
  plugins: [vue(), tailwindcss(), alphaTab(), pwa(BASE, mode === 'bridge' || !!process.env.TAURI_ENV_PLATFORM), remoteBridge(), aiProxy(), ...(MODE_PLUGINS[mode]?.() ?? [])],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  define: {
    __VUE_I18N_FULL_INSTALL__: true,
    __VUE_I18N_LEGACY_API__: false,
    __INTLIFY_PROD_DEVTOOLS__: false,
  },
}));
