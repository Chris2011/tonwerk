import type { PluginContext, ServiceMap } from '@/plugin-api';

type Engine = ServiceMap['audio']['engine'];

/** Seconds between two groups (notes or chords) of a listening exercise. */
export const GROUP_GAP = 0.9;

type Instrument = Parameters<ServiceMap['sounds']['play']>[0];

/** The recorded instruments of the `sounds` plugin, or null while that plugin is switched off. */
function piano(ctx: PluginContext): ServiceMap['sounds'] | null {
  try {
    return ctx.services.get('sounds');
  } catch {
    return null;
  }
}

/** Plays notes together (one note, or a chord) on an instrument (the piano by default – the screen keyboard's sound). */
export function playNotes(ctx: PluginContext, notes: number[], at?: number, instrument: Instrument = 'piano'): void {
  const sounds = piano(ctx);
  if (sounds) {
    void sounds.play(instrument, notes, { at, duration: GROUP_GAP });
  } else {
    void synth(ctx.services.get('audio').engine, [notes]);
  }
}

/** Loads the piano recordings for these notes ahead, so the first tap sounds at once. */
export const preloadNotes = (ctx: PluginContext, notes: number[], instrument: Instrument = 'piano'): void =>
  void piano(ctx)?.preload(instrument, notes);

/**
 * Each group is played together (a chord), the groups one after the other – on the recorded piano, or a plain
 * tone without it. Resolves when the last one has faded.
 */
export async function playGroups(ctx: PluginContext, groups: number[][], instrument: Instrument = 'piano'): Promise<void> {
  const engine = ctx.services.get('audio').engine;
  await engine.resume();
  const start = engine.context.currentTime + 0.05;
  if (piano(ctx)) {
    groups.forEach((group, index) => playNotes(ctx, group, start + index * GROUP_GAP, instrument));
  } else {
    void synth(engine, groups);
  }
  await new Promise((resolve) => setTimeout(resolve, (groups.length * GROUP_GAP + 0.1) * 1000));
}

/** A soft triangle tone – the fallback when there are no recordings. */
async function synth(engine: Engine, groups: number[][]): Promise<void> {
  await engine.resume();
  const ctx = engine.context;
  const start = ctx.currentTime + 0.05;
  const frequency = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
  groups.forEach((group, index) => {
    const at = start + index * GROUP_GAP;
    for (const midi of group) {
      const osc = new OscillatorNode(ctx, { type: 'triangle', frequency: frequency(midi) });
      const gain = new GainNode(ctx, { gain: 0 });
      // Quieter per note, so a chord is not louder than a single note.
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.25 / Math.sqrt(group.length), at + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, at + GROUP_GAP * 0.95);
      osc.connect(gain).connect(engine.master);
      osc.start(at);
      osc.stop(at + GROUP_GAP);
    }
  });
}

/** A short click at audio time `at`; the first beat of a bar higher. */
export function click(engine: Engine, at: number, accent: boolean): void {
  const ctx = engine.context;
  const osc = new OscillatorNode(ctx, { type: 'square', frequency: accent ? 1800 : 1200 });
  const gain = new GainNode(ctx, { gain: 0 });
  gain.gain.setValueAtTime(0.25, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + 0.05);
  osc.connect(gain).connect(engine.master);
  osc.start(at);
  osc.stop(at + 0.06);
}
