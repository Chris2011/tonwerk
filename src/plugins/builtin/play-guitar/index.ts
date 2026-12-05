import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import { microphoneAdapter } from './microphone';

/**
 * Guitar for play-along (Riffwerk, ADR-005): the microphone or an audio interface – single notes from onset and pitch
 * (any octave on easy), chords from the chroma.
 */
export const playGuitarPlugin: Plugin = {
  manifest: {
    id: 'play-guitar',
    name: 'play-guitar.name',
    description: 'play-guitar.description',
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'riffwerk',
    permissions: ['audio-input'],
    dependsOn: ['play-along'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.services.get('playAlong').registerAdapter(microphoneAdapter(ctx));
  },
};
