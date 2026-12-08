import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { microphoneVoice } from './voice';

/**
 * Singing for play-along (Stimmwerk, ADR-005): karaoke by microphone – the sung notes count in any octave, the
 * play-along view draws the pitch line against the melody and the words under it.
 */
export const playVocalsPlugin: Plugin = {
  manifest: {
    id: 'play-vocals',
    name: 'play-vocals.name',
    description: 'play-vocals.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'stimmwerk',
    permissions: ['audio-input'],
    dependsOn: ['play-along'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.glossary.registerTerm({ id: 'pitch-line', title: 'play-vocals.terms.line.title', text: 'play-vocals.terms.line.text' });
    ctx.services.get('playAlong').registerAdapter(microphoneVoice(ctx));
  },
};
