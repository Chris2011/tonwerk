import { API_VERSION, type Plugin } from '@/plugin-api';
import { registerTranscribe } from './commands';
import { createEar } from './ear';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';

/** From a recording to notes and tabs, as a draft to correct: the model Basic Pitch, on this computer. */
export const transcribePlugin: Plugin = {
  manifest: {
    id: 'transcribe',
    name: 'transcribe.name',
    description: 'transcribe.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'studiowerk',
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    const ear = createEar();
    registerTranscribe(ctx, ear);
    ctx.ui.registerRoute({ path: '/transcribe', component: () => import('./TranscribeView.vue'), props: { ctx, ear } });
    ctx.commands.register({
      id: 'transcribe.open',
      title: 'transcribe.open',
      category: 'project',
      description: 'Opens the page that writes notes from a recording, with this audio clip chosen.',
      params: { type: 'object', properties: { clipId: { type: 'string' } } },
      run: (p?: { clipId?: string }) => ctx.ui.navigate(`/transcribe${p?.clipId ? `?clip=${encodeURIComponent(p.clipId)}` : ''}`),
    });
    ctx.help.registerFaq({ id: 'transcribe.notes', question: 'transcribe.faq.question', answer: 'transcribe.faq.answer' });
  },
};
