import { describe, expect, it } from 'vitest';
import { tapTempo, TAP_RESET_MS } from '@/plugins/builtin/metronome-ui/tapTempo';

describe('tapTempo', () => {
  it('needs two taps, then follows the average of the last intervals', () => {
    let state = tapTempo([], 0);
    expect(state.bpm).toBeUndefined();
    state = tapTempo(state.taps, 500); // 0.5 s = 120 BPM
    expect(state.bpm).toBe(120);
    state = tapTempo(state.taps, 1100); // 0.55 s: average 0.55 s → 109
    expect(state.bpm).toBe(109);
  });

  it('keeps only the last five taps and starts over after a pause', () => {
    let taps: number[] = [];
    for (const t of [0, 1000, 2000, 2500, 3000, 3500, 4000]) {
      taps = tapTempo(taps, t).taps;
    }
    expect(taps).toEqual([2000, 2500, 3000, 3500, 4000]);
    expect(tapTempo(taps, 4000 + TAP_RESET_MS + 1)).toEqual({ taps: [4000 + TAP_RESET_MS + 1] });
  });
});
