import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { registerSmart } from './smart';

/** The mix of the open song: faders, pan, mute, solo, meters, buses and sends, the master. */
export const mixerPlugin: Plugin = {
  manifest: {
    id: 'mixer',
    name: 'mixer.name',
    description: 'mixer.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'studiowerk',
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.ui.registerRoute({ path: '/mixer', component: () => import('./MixerView.vue'), props: { ctx } });
    registerSmart(ctx);
    ctx.commands.register({ id: 'mixer.open', title: 'mixer.open', category: 'project', run: () => ctx.ui.navigate('/mixer') });
    for (const id of ['fader', 'bus', 'folder', 'send', 'trim', 'phase', 'vca', 'mono', 'smart'] as const) {
      ctx.glossary.registerTerm({ id: `mixer-${id}`, title: `mixer.terms.${id}.title`, text: `mixer.terms.${id}.text` });
    }
  },
};
