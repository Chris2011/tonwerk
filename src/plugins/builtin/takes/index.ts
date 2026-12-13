import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';

/** The takes of a track – one a pass of a loop – side by side: listen to them, choose the one that plays. */
export const takesPlugin: Plugin = {
  manifest: {
    id: 'takes',
    name: 'takes.name',
    description: 'takes.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'studiowerk',
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.ui.registerRoute({ path: '/takes/:trackId', component: () => import('./TakesView.vue'), props: { ctx } });
    ctx.commands.register({
      id: 'takes.open',
      title: 'takes.open',
      palette: false,
      description: 'Shows the takes of an audio track.',
      params: { type: 'object', properties: { trackId: { type: 'string' } }, required: ['trackId'] },
      run: (p: { trackId: string }) => ctx.ui.navigate(`/takes/${encodeURIComponent(String(p?.trackId))}`),
    });
    ctx.glossary.registerTerm({ id: 'take', title: 'takes.terms.take.title', text: 'takes.terms.take.text' });
  },
};
