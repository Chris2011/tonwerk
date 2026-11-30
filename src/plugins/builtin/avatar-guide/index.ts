import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';

/**
 * Taktilo, Tonwerk's guide (MASTERPLAN 7.13): an eighth note come alive, in 3D (three.js, loaded with its page only).
 * For now a page to meet him in his poses; the help panel in the corner, answers and coach marks follow.
 */
export const avatarGuidePlugin: Plugin = {
  manifest: {
    id: 'avatar-guide',
    name: 'avatar-guide.name',
    description: 'avatar-guide.description',
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.glossary.registerTerm({ id: 'avatar', title: 'avatar-guide.terms.avatar.title', text: 'avatar-guide.terms.avatar.text' });
    ctx.ui.registerRoute({ path: '/avatar-guide', component: () => import('./AvatarView.vue') });
    // category "help": the help dialog ("?") lists it
    ctx.commands.register({
      id: 'avatar-guide.open',
      title: 'avatar-guide.open',
      category: 'help',
      run: () => ctx.ui.navigate('/avatar-guide'),
    });
  },
};
