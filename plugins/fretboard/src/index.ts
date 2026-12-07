import { defineAsyncComponent } from 'vue';
import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from '../icon.svg';

/**
 * The fretboard under the tab player (Riffwerk): the notes sounding now, on a guitar or bass neck in the song's
 * tuning. Mirrored for left-handed players, as the first-run assistant was told (right-handed without it).
 */
export const fretboardPlugin: Plugin = {
  manifest: {
    id: 'fretboard',
    name: 'fretboard.name',
    description: 'fretboard.description',
    icon,
    version: '1.0.2',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'riffwerk',
    dependsOn: ['tab-player'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    for (const id of ['left']) {
      ctx.help.registerFaq({ id: `fretboard.${id}`, question: `fretboard.faq.${id}.question`, answer: `fretboard.faq.${id}.answer` });
    }
    ctx.glossary.registerTerm({ id: 'fretboard', title: 'fretboard.term.title', text: 'fretboard.term.text' });
    /** The onboarding plugin may be switched off; then the neck is drawn right-handed. */
    const leftHanded = () => {
      try {
        return ctx.services.get('onboarding').hand() === 'left';
      } catch {
        return false;
      }
    };
    ctx.services.get('tabPlayer').registerPanel({
      id: 'fretboard',
      order: 10,
      component: defineAsyncComponent(() => import('./FretboardPanel.vue')),
      props: { leftHanded },
    });
  },
};

/** A package's plugin is its default export. */
export default fretboardPlugin;
