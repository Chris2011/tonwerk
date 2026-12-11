import { API_VERSION, type Plugin } from '@/plugin-api';
import { drums } from './drums';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { synth } from './synth';

/** Instruments that need no recordings: a synthesizer and a drum kit, for the instrument tracks of the studio. */
export const instrumentsBasicPlugin: Plugin = {
  manifest: {
    id: 'instruments-basic',
    name: 'instruments-basic.name',
    description: 'instruments-basic.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'studiowerk',
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    const instruments = ctx.services.get('instruments');
    instruments.register(synth);
    instruments.register(drums);
    ctx.glossary.registerTerm({
      id: 'synthesizer',
      title: 'instruments-basic.terms.synth.title',
      text: 'instruments-basic.terms.synth.text',
    });
  },
};
