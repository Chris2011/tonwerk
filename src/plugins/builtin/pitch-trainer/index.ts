import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';

/** Hit the note: a note sounds, you sing or play it until it holds – single notes, octaves, intervals, short phrases. */
export const pitchTrainerPlugin: Plugin = {
  manifest: {
    id: 'pitch-trainer',
    name: 'pitch-trainer.name',
    description: 'pitch-trainer.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'stimmwerk',
    permissions: ['audio-input'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.ui.registerRoute({ path: '/pitch-trainer', component: () => import('./PitchTrainerView.vue'), props: { ctx } });
    ctx.commands.register({
      id: 'pitch-trainer.open',
      title: 'pitch-trainer.open',
      category: 'app',
      run: () => ctx.ui.navigate('/pitch-trainer'),
    });
    ctx.ui.registerHomeTile({
      id: 'open',
      icon: '🎯',
      color: '#d6409f',
      order: 35,
      title: 'pitch-trainer.name',
      description: 'pitch-trainer.tile',
      to: '/pitch-trainer',
    });
    ctx.glossary.registerTerm({ id: 'cent', title: 'pitch-trainer.terms.cent.title', text: 'pitch-trainer.terms.cent.text' });
    ctx.glossary.registerTerm({ id: 'interval', title: 'pitch-trainer.terms.interval.title', text: 'pitch-trainer.terms.interval.text' });
  },
};
