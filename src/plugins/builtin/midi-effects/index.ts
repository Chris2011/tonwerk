import { API_VERSION, type Plugin } from '@/plugin-api';
import { NOTE_EFFECTS } from './effects';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';

/** What happens to notes on their way to the instrument: no wrong ones, chords from one key, an arpeggiator. */
export const midiEffectsPlugin: Plugin = {
  manifest: {
    id: 'midi-effects',
    name: 'midi-effects.name',
    description: 'midi-effects.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'studiowerk',
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    const effects = ctx.services.get('noteEffects');
    NOTE_EFFECTS.forEach((type) => effects.register(type));
    ctx.glossary.registerTerm({ id: 'arpeggio', title: 'midi-effects.terms.arp.title', text: 'midi-effects.terms.arp.text' });
  },
};
