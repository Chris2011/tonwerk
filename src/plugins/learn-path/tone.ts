import type { ServiceMap } from '@/plugin-api';

type Engine = ServiceMap['audio']['engine'];

/** Seconds between two groups (notes or chords) of a listening exercise. */
export const GROUP_GAP = 0.9;

/**
 * A soft, piano-like tone (triangle wave, quick attack, slow fade) – enough to hear pitch and harmony.
 * Each group is played together (a chord), the groups one after the other. Resolves when the last one fades.
 */
export async function playGroups(engine: Engine, groups: number[][], frequency: (midi: number) => number): Promise<void> {
  await engine.resume();
  const ctx = engine.context;
  const start = ctx.currentTime + 0.05;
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
  await new Promise((resolve) => setTimeout(resolve, (groups.length * GROUP_GAP + 0.1) * 1000));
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
