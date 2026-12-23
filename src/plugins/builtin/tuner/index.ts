import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { createTunerService } from './tunerService';
import { TUNER_TOUR } from './tunerTour';

/**
 * Tuner for guitar, bass and ukulele (Riffwerk): auto mode finds the string, manual mode plays a reference
 * note. Uses the services `theory`, `audio`, `input`, `analysis`, `settings` and – for recorded strings – `sounds`; offers `tuner`, a small
 * panel other plugins embed (the assistant's tuning step).
 */
export const tunerPlugin: Plugin = {
  manifest: {
    id: 'tuner',
    name: 'tuner.name',
    description: 'tuner.description',
    icon,
    version: '1.0.3',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'riffwerk',
    permissions: ['audio-input'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    for (const id of ['mic', 'otherTuning']) {
      ctx.help.registerFaq({ id: `tuner.${id}`, question: `tuner.faq.${id}.question`, answer: `tuner.faq.${id}.answer` });
    }
    ctx.glossary.registerTerm({ id: 'cent', title: 'tuner.terms.cent.title', text: 'tuner.terms.cent.text' });
    ctx.glossary.registerTerm({ id: 'concert-pitch', title: 'tuner.terms.concertPitch.title', text: 'tuner.terms.concertPitch.text' });
    ctx.glossary.registerTerm({ id: 'strobe', title: 'tuner.terms.strobe.title', text: 'tuner.terms.strobe.text' });
    ctx.glossary.registerTerm({ id: 'peg', title: 'tuner.terms.peg.title', text: 'tuner.terms.peg.text' });
    ctx.services.get('tours').register(TUNER_TOUR);
    ctx.services.provide('tuner', createTunerService(ctx));
    ctx.ui.registerRoute({ path: '/tuner', component: () => import('./TunerView.vue'), props: { ctx } });
    ctx.commands.register({ id: 'tuner.open', title: 'tuner.open', category: 'app', run: () => ctx.ui.navigate('/tuner') });
    ctx.ui.registerHomeTile({
      id: 'open',
      icon: '🎚️',
      color: '#30a46c',
      order: 10,
      main: true,
      title: 'tuner.tile.title',
      description: 'tuner.tile.text',
      to: '/tuner',
    });
  },
};
