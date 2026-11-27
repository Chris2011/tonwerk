import { fileURLToPath, URL } from 'node:url';
import { defineConfig, type PluginOption } from 'vite';
import vue from '@vitejs/plugin-vue';
import tailwindcss from '@tailwindcss/vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { alphaTab } from '@coderline/alphatab-vite';

/**
 * Extra plugins per mode. `lan` (npm run dev:lan): https with a self-signed certificate, so phones and
 * iPads in the same network may use the microphone – browsers allow it only on https or localhost.
 */
const MODE_PLUGINS: Record<string, () => PluginOption[]> = {
  lan: () => [basicSsl()],
};

export default defineConfig(({ mode }) => ({
  // alphaTab (ADR-004): bundles its worker and audio worklet and copies its font and SoundFont to public/font and
  // public/soundfont (generated, git-ignored).
  plugins: [vue(), tailwindcss(), alphaTab(), ...(MODE_PLUGINS[mode]?.() ?? [])],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  define: {
    __VUE_I18N_FULL_INSTALL__: true,
    __VUE_I18N_LEGACY_API__: false,
    __INTLIFY_PROD_DEVTOOLS__: false,
  },
}));
