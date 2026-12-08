import type { PluginContext, ServiceMap } from '@/plugin-api';
import { createGuitarListener, LOWEST_BASS_NOTE, LOWEST_NOTE } from './listener';

type PlayAdapter = Parameters<ServiceMap['playAlong']['registerAdapter']>[0];

/** What differs between the instruments: the bass plays single notes, lower, and needs no chroma. */
const INSTRUMENTS = {
  guitar: { id: 'play-guitar.microphone', lowestNote: LOWEST_NOTE, chords: true },
  bass: { id: 'play-guitar.bass', lowestNote: LOWEST_BASS_NOTE, chords: false },
} as const;

/**
 * The guitar or the bass by microphone (or an interface): onsets, pitch and – for the guitar's chords – chroma of the
 * shared analysis turn into notes and chords. Their time is the onset on the audio clock, put on the page clock with
 * the round trip taken off (ADR-005) – the measured one, else what the browser says about its output.
 */
export function microphoneAdapter(ctx: PluginContext, instrument: keyof typeof INSTRUMENTS): PlayAdapter {
  const { id, lowestNote, chords } = INSTRUMENTS[instrument];
  return {
    id,
    title: id,
    lanes: [instrument],
    anyOctaveOn: ['easy'],
    input: 'microphone',
    async start(report, { source } = {}) {
      const { input, latency } = ctx.services.get('input');
      const analysis = ctx.services.get('analysis');
      const { engine } = ctx.services.get('audio');
      await engine.resume();
      // a source is one channel of the input (band mode), else all of them
      const handle = await input.acquire({ channel: source ? Number(source) : 'mix' });
      const context = engine.context;
      const lateMs = () => latency.ms() ?? (context.outputLatency || context.baseLatency || 0) * 1000;
      const listener = createGuitarListener({
        pitchWindowS: analysis.windows.pitch.size / context.sampleRate,
        chromaWindowS: analysis.windows.chroma.size / context.sampleRate,
        recognizeChord: chords ? (chroma) => analysis.recognizeChord(chroma) : undefined,
        lowestNote,
        heard: (event) => report({ ...event, time: performance.now() - (context.currentTime - event.time) * 1000 - lateMs() }),
      });
      const listening = await Promise.all([
        analysis.onsets.listen(handle.source, listener.onset),
        analysis.pitch.listen(handle.source, listener.pitch),
        ...(chords ? [analysis.chroma.listen(handle.source, listener.chroma)] : []),
      ]).catch((error: unknown) => {
        handle.dispose();
        throw error;
      });
      return {
        stop() {
          listening.forEach((l) => l.dispose());
          handle.dispose();
        },
      };
    },
  };
}
