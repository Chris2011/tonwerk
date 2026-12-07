import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from '../icon.svg';

/**
 * The chord trainer (Riffwerk, MASTERPLAN 7.5): a chord test ("Play a G"), a minute of changes between two chords, and
 * free play "which chord was that?" – by microphone, with the chord analysis. A plugin package (ADR-006).
 */
export const chordTrainerPlugin: Plugin = {
  manifest: {
    id: 'chord-trainer',
    name: 'chord-trainer.name',
    description: 'chord-trainer.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'riffwerk',
    permissions: ['audio-input'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.glossary.registerTerm({ id: 'chord-change', title: 'chord-trainer.terms.change.title', text: 'chord-trainer.terms.change.text' });
    ctx.ui.registerRoute({ path: '/chord-trainer', component: () => import('./ChordTrainerView.vue'), props: { ctx } });
    ctx.commands.register({
      id: 'chord-trainer.open',
      title: 'chord-trainer.open',
      category: 'app',
      run: () => ctx.ui.navigate('/chord-trainer'),
    });
    ctx.ui.registerHomeTile({
      id: 'open',
      icon: '🎸',
      color: '#e5484d',
      order: 46,
      title: 'chord-trainer.name',
      description: 'chord-trainer.tile',
      to: '/chord-trainer',
    });
  },
};

/** A package's plugin is its default export. */
export default chordTrainerPlugin;
