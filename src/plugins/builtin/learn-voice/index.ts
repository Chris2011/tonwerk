import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import path from './path.json';

/**
 * Singing lessons (MASTERPLAN 7.5b): content only – a learning path as data (`path.json`): notes to sing (any octave
 * counts: a deep voice sings them lower), higher or lower, then a first song – to sing along in play-along too.
 */
export const learnVoicePlugin: Plugin = {
  manifest: {
    id: 'learn-voice',
    name: 'learn-voice.name',
    description: 'learn-voice.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'stimmwerk',
    dependsOn: ['learn-path'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.services.get('learnPath').registerPath(path);
  },
};
