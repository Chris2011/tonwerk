import type { PluginContext, ServiceMap } from '@/plugin-api';
import { createGuitarListener } from './listener';

type PlayAdapter = Parameters<ServiceMap['playAlong']['registerAdapter']>[0];

/**
 * The guitar by microphone (or an interface): onsets, pitch and chroma of the shared analysis turn into notes and
 * chords. Their time is the onset on the audio clock, put on the page clock with the round trip taken off (ADR-005) –
 * the measured one, else what the browser says about its output.
 */
export function microphoneAdapter(ctx: PluginContext): PlayAdapter {
  return {
    id: 'play-guitar.microphone',
    title: 'play-guitar.microphone',
    lanes: ['guitar'],
    anyOctaveOn: ['easy'],
    async start(report) {
      const { input, latency } = ctx.services.get('input');
      const analysis = ctx.services.get('analysis');
      const { engine } = ctx.services.get('audio');
      await engine.resume();
      const handle = await input.acquire();
      const context = engine.context;
      const lateMs = () => latency.ms() ?? (context.outputLatency || context.baseLatency || 0) * 1000;
      const listener = createGuitarListener({
        pitchWindowS: analysis.windows.pitch.size / context.sampleRate,
        chromaWindowS: analysis.windows.chroma.size / context.sampleRate,
        recognizeChord: (chroma) => analysis.recognizeChord(chroma),
        heard: (event) => report({ ...event, time: performance.now() - (context.currentTime - event.time) * 1000 - lateMs() }),
      });
      const listening = await Promise.all([
        analysis.onsets.listen(handle.source, listener.onset),
        analysis.pitch.listen(handle.source, listener.pitch),
        analysis.chroma.listen(handle.source, listener.chroma),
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
