import type { ServiceMap } from '@/plugin-api';

type Midi = Pick<ServiceMap['input']['midi'], 'connect' | 'onNote'>;
type PlayAlong = ServiceMap['playAlong'];
type PlayAdapter = Parameters<PlayAlong['registerAdapter']>[0];
type Drum = PlayAlong['drums'][number];

/**
 * Where a drum's attack sits (its spectral centroid, Hz) tells it apart roughly: below KICK_BELOW a kick, above
 * CYMBAL_ABOVE a cymbal or hi-hat, between them a snare or tom.
 * shortcut: tuned on generated hits (kick ~500 Hz, tom ~2 kHz, snare ~4.5 kHz, hi-hat ~15 kHz, test/unit/playDrums.test.ts)
 * and what is known of real kits; retune with recordings of real drums.
 */
export const KICK_BELOW = 800;
export const CYMBAL_ABOVE = 6000;

/** The rough drum of an attack: kick, snare (or tom) or cymbal (or hi-hat). */
export const roughDrum = (centroid: number): 'kick' | 'snare' | 'cymbal' =>
  centroid < KICK_BELOW ? 'kick' : centroid > CYMBAL_ABOVE ? 'cymbal' : 'snare';

/** The keys of the screen pads, in the order of the drum lanes: the thumb on the kick, four fingers on the rest. */
export const PAD_KEYS: Record<Drum, string> = { kick: ' ', snare: 'f', hihat: 'j', tom: 'k', cymbal: 'l' };

/**
 * E-drums by MIDI: every pad struck, as the drum its General MIDI note is (36 → kick, 38 → snare …), on the page clock
 * with the output latency taken off. Other percussion (cowbell, claps) is left out.
 */
export function midiDrums(midi: Midi, drumOf: PlayAlong['drumOf'], latencyMs: () => number): PlayAdapter {
  return {
    id: 'play-drums.midi',
    title: 'play-drums.midi',
    lanes: ['drums'],
    input: 'midi',
    async start(report, { source } = {}) {
      await midi.connect();
      const listening = midi.onNote((event) => {
        const drum = event.type === 'on' && (!source || event.deviceId === source) ? drumOf(event.note) : undefined;
        if (drum) {
          report({ kind: 'hit', drum, time: event.time - latencyMs() });
        }
      });
      return { stop: () => listening.dispose() };
    },
  };
}

type Analysis = Pick<ServiceMap['analysis'], 'onsets'>;
type Input = Pick<ServiceMap['input'], 'input' | 'latency'>;

/**
 * Drums by microphone (a real kit or a practice pad): every attack the onset analysis finds is a hit – on easy any drum
 * counts (only the timing), above that its rough drum by its sound. Its time is the attack on the audio clock, put on
 * the page clock with the round trip taken off (ADR-005): the measured one, else what the browser says about its output.
 */
export function microphoneDrums({ input, latency }: Input, analysis: Analysis, context: () => AudioContext): PlayAdapter {
  return {
    id: 'play-drums.microphone',
    title: 'play-drums.microphone',
    lanes: ['drums'],
    anyDrumOn: ['easy'],
    input: 'microphone',
    async start(report, { source } = {}) {
      const audio = context();
      // a source is one channel of the input (band mode), else all of them
      const handle = await input.acquire({ channel: source ? Number(source) : 'mix' });
      const lateMs = () => latency.ms() ?? (audio.outputLatency || audio.baseLatency || 0) * 1000;
      const listening = await analysis.onsets
        .listen(handle.source, (onset) =>
          report({
            kind: 'hit',
            drum: roughDrum(onset.centroid),
            rough: true,
            time: performance.now() - (audio.currentTime - onset.time) * 1000 - lateMs(),
          }),
        )
        .catch((error: unknown) => {
          handle.dispose();
          throw error;
        });
      return {
        stop() {
          listening.dispose();
          handle.dispose();
        },
      };
    },
  };
}
