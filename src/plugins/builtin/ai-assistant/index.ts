import { API_VERSION, persisted, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import { DEFAULT_CONFIG, cancelDownload, downloads, normalizeConfig } from './providers';

/**
 * The AI assistant (MASTERPLAN 7.10): a local model of your own – Ollama, LM Studio, a LiteLLM proxy or any
 * OpenAI-compatible server – set up with a wizard (provider, connection test, model with one-click install through
 * Ollama). Everything stays on this computer. The chat and the assistant's tools build on these settings.
 */
export const aiAssistantPlugin: Plugin = {
  manifest: {
    id: 'ai-assistant',
    name: 'ai-assistant.name',
    description: 'ai-assistant.description',
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    for (const term of ['aiModel', 'quantization']) {
      ctx.glossary.registerTerm({ id: term, title: `ai-assistant.terms.${term}.title`, text: `ai-assistant.terms.${term}.text` });
    }
    const config = persisted(ctx.storage, 'config', DEFAULT_CONFIG, normalizeConfig);
    ctx.ui.registerRoute({ path: '/ai-assistant', component: () => import('./AssistantView.vue'), props: { config } });
    ctx.ui.registerHomeTile({
      id: 'open',
      icon: '✨',
      color: '#3e63dd',
      order: 80,
      title: 'ai-assistant.tile.title',
      description: 'ai-assistant.tile.text',
      to: '/ai-assistant',
    });
    ctx.commands.register({
      id: 'ai-assistant.open',
      title: 'ai-assistant.open',
      category: 'app',
      run: () => ctx.ui.navigate('/ai-assistant'),
    });
  },
  deactivate() {
    // switched off while downloading: stop the downloads
    Object.keys(downloads).forEach(cancelDownload);
  },
};
