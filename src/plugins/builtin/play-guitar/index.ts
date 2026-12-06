import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { microphoneAdapter } from './microphone';

/**
 * Guitar and bass for play-along (Riffwerk, ADR-005): the microphone or an audio interface – single notes from onset and
 * pitch (any octave on easy), on the guitar chords from the chroma. One plugin for both: the same listener, and plugins
 * share no code but through services.
 */
export const playGuitarPlugin: Plugin = {
  manifest: {
    id: 'play-guitar',
    name: 'play-guitar.name',
    description: 'play-guitar.description',
    icon,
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
    const playAlong = ctx.services.get('playAlong');
    playAlong.registerAdapter(microphoneAdapter(ctx, 'guitar'));
    playAlong.registerAdapter(microphoneAdapter(ctx, 'bass'));
  },
};
