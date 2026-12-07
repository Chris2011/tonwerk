import { API_VERSION, persisted, type Plugin } from '@/plugin-api';
import { checkedGuide, NEW_GUIDE } from './guide';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from '../icon.svg';

const TERMS = ['key', 'degree', 'keySignature', 'relativeKey', 'circleOfFifths'] as const;

/**
 * Keys (for everyone, every instrument): choose major or minor and the tonic – or tap it on the circle of fifths – and
 * see the notes that belong to the key with their degrees and the chords built on them – to hear, and as diagrams with
 * the chord library on. A guide gives small tasks to try it out. The key is in the address (`/keys/G`, `/keys/F%23m`), so it can be linked to.
 */
export const keysPlugin: Plugin = {
  manifest: {
    id: 'keys',
    name: 'keys.name',
    description: 'keys.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    for (const term of TERMS) {
      ctx.glossary.registerTerm({ id: term, title: `keys.terms.${term}.title`, text: `keys.terms.${term}.text` });
    }
    const guide = persisted(ctx.storage, 'guide', NEW_GUIDE, checkedGuide);
    ctx.ui.registerRoute({ path: '/keys/:key?', component: () => import('./KeysView.vue'), props: { ctx, guide } });
    ctx.commands.register({
      id: 'keys.open',
      title: 'keys.open',
      category: 'app',
      description: 'Opens the keys page, at a key when one is given ("G", "F#m", "Bb").',
      params: { type: 'object', properties: { key: { type: 'string', description: 'A key: tonic, "m" for minor' } } },
      run: (params?: { key?: string }) => {
        const key = params?.key && ctx.services.get('theory').parseKey(params.key);
        ctx.ui.navigate(key ? `/keys/${encodeURIComponent(ctx.services.get('theory').keyName(key))}` : '/keys');
      },
    });
    ctx.ui.registerHomeTile({
      id: 'open',
      icon: '🎶',
      color: '#8e4ec6',
      order: 44,
      title: 'keys.name',
      description: 'keys.tile',
      to: '/keys',
    });
  },
};

/** A package's plugin is its default export. */
export default keysPlugin;
