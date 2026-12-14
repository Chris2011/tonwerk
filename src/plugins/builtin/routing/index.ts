import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';

/** Where the sound of each track goes: to the master, to buses, into the effects of other tracks (sidechain). */
export const routingPlugin: Plugin = {
  manifest: {
    id: 'routing',
    name: 'routing.name',
    description: 'routing.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'studiowerk',
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.ui.registerRoute({ path: '/routing', component: () => import('./RoutingView.vue'), props: { ctx } });
    ctx.commands.register({ id: 'routing.open', title: 'routing.open', category: 'project', run: () => ctx.ui.navigate('/routing') });
    ctx.glossary.registerTerm({ id: 'routing', title: 'routing.terms.routing.title', text: 'routing.terms.routing.text' });
  },
};
