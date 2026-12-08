import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';

const TERMS = [
  'plugin',
  'package',
  'mode',
  'tab',
  'chord',
  'minor',
  'tuning',
  'semitone',
  'octave',
  'track',
  'tempo',
  'beat',
  'bar',
  'capo',
  'latency',
  'midi',
  'interface',
  'fret',
  'openString',
  'fingering',
  'clef',
  'ledgerLine',
  'level',
  'sample',
  'soundFont',
  'pwa',
  'adr',
  'onset',
  'spectralFlux',
  'spectralCentroid',
  'pitch',
  'chroma',
] as const;

/**
 * The beginner glossary: basic music terms, a page that lists every term (from all plugins)
 * and a home tile. Other plugins add their own terms with `ctx.glossary.registerTerm`.
 */
export const glossaryPlugin: Plugin = {
  manifest: {
    id: 'glossary',
    name: 'glossary.name',
    description: 'glossary.description',
    icon,
    version: '1.0.2',
    apiVersion: API_VERSION,
    builtin: true,
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    for (const id of ['dotted']) {
      ctx.help.registerFaq({ id: `glossary.${id}`, question: `glossary.faq.${id}.question`, answer: `glossary.faq.${id}.answer` });
    }
    for (const term of TERMS) {
      ctx.glossary.registerTerm({ id: term, title: `glossary.terms.${term}.title`, text: `glossary.terms.${term}.text` });
    }
    ctx.ui.registerRoute({ path: '/glossary', component: () => import('./GlossaryView.vue'), props: { ctx } });
    ctx.commands.register({ id: 'glossary.open', title: 'glossary.open', category: 'app', run: () => ctx.ui.navigate('/glossary') });
    ctx.ui.registerHomeTile({
      id: 'open',
      icon: '📚',
      color: '#978365',
      order: 90,
      title: 'glossary.tile.title',
      description: 'glossary.tile.text',
      to: '/glossary',
    });
  },
};
