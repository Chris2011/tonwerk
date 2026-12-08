import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';

/** The parts of one voice that are no keys, guitar, drums or singing: General MIDI's families of them. */
const LANES = ['strings', 'ensemble', 'brass', 'reed', 'pipe', 'ethnic'];
/** From the double bass' low E (E1) to the piccolo's top C (C8). */
const RANGE = { lowest: 28, highest: 108 };

/**
 * Other instruments for play-along (ADR-005): one voice at a time – a flute, a trumpet, a saxophone, a violin – by
 * microphone (its pitch, any octave on easy only: the player knows the octave) or a MIDI instrument (a wind controller,
 * a pickup with MIDI).
 */
export const playOtherPlugin: Plugin = {
  manifest: {
    id: 'play-other',
    name: 'play-other.name',
    description: 'play-other.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    permissions: ['audio-input', 'midi'],
    dependsOn: ['play-along'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    const playAlong = ctx.services.get('playAlong');
    playAlong.registerAdapter(
      playAlong.microphone(ctx, {
        id: 'play-other.microphone',
        title: 'play-other.microphone',
        lanes: LANES,
        ...RANGE,
        anyOctaveOn: ['easy'],
      }),
    );
    playAlong.registerAdapter(playAlong.midi(ctx, { id: 'play-other.midi', title: 'play-other.midi', lanes: LANES }));
  },
};
