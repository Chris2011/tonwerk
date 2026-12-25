import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';

/** The notes of a clip to edit: drawn, moved, made longer, played harder or softer, quantised, transposed. */
export const pianoRollPlugin: Plugin = {
  manifest: {
    id: 'piano-roll',
    name: 'piano-roll.name',
    description: 'piano-roll.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'studiowerk',
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.ui.registerRoute({ path: '/piano-roll/:clipId', component: () => import('./PianoRollView.vue'), props: { ctx } });
    ctx.commands.register({
      id: 'piano-roll.open',
      title: 'piano-roll.open',
      palette: false,
      description: 'Opens a clip of notes in the piano roll.',
      params: { type: 'object', properties: { clipId: { type: 'string' } }, required: ['clipId'] },
      run: (p: { clipId: string }) => ctx.ui.navigate(`/piano-roll/${encodeURIComponent(String(p?.clipId))}`),
    });
    ctx.glossary.registerTerm({ id: 'piano-roll', title: 'piano-roll.terms.roll.title', text: 'piano-roll.terms.roll.text' });
    ctx.glossary.registerTerm({
      id: 'articulation',
      title: 'piano-roll.terms.articulation.title',
      text: 'piano-roll.terms.articulation.text',
    });
    ctx.glossary.registerTerm({ id: 'velocity', title: 'piano-roll.terms.velocity.title', text: 'piano-roll.terms.velocity.text' });
  },
};
