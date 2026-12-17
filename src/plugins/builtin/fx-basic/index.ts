import { API_VERSION, type Plugin } from '@/plugin-api';
import { EFFECTS } from './effects';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';

/** Effects for the insert slots of the mixer: EQ, compressor, gate, ducking, delay, reverb – with presets in plain words. */
export const fxBasicPlugin: Plugin = {
  manifest: {
    id: 'fx-basic',
    name: 'fx-basic.name',
    description: 'fx-basic.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'studiowerk',
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    const effects = ctx.services.get('effects');
    EFFECTS.forEach((type) => effects.register(type));
    for (const id of ['eq', 'compressor', 'limiter', 'gate', 'duck', 'reverb', 'amp'] as const) {
      ctx.glossary.registerTerm({ id: `fx-${id}`, title: `fx-basic.terms.${id}.title`, text: `fx-basic.terms.${id}.text` });
    }
  },
};
