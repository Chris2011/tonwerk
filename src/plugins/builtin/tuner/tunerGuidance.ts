import { computed } from 'vue';
import type { useTuner } from './useTuner';

/**
 * What the tuner says under the note: words plus an arrow for the direction to turn (too low → tune up, too
 * high → tune down). `frame` rings the display green while the string is in tune. Shared by the tuner page
 * and the panel other plugins embed, so both always say the same.
 */
export const GUIDANCE = {
  idle: { icon: '', key: '', tone: '', frame: '' },
  waiting: { icon: '', key: 'tuner.play', tone: 'opacity-70', frame: '' },
  reference: { icon: '🔊', key: 'tuner.referencePlaying', tone: 'opacity-70', frame: '' },
  inTune: { icon: '✓', key: 'tuner.inTune', tone: 'text-success', frame: 'ring-4 ring-success' },
  low: { icon: '↑', key: 'tuner.tuneUp', tone: 'text-warning', frame: '' },
  high: { icon: '↓', key: 'tuner.tuneDown', tone: 'text-warning', frame: '' },
} as const;

export function useGuidance(tuner: ReturnType<typeof useTuner>) {
  const state = computed<keyof typeof GUIDANCE>(() => {
    const target = tuner.target.value;
    if (tuner.status.value !== 'listening') {
      return 'idle';
    }
    if (tuner.referencePlaying.value) {
      return 'reference';
    }
    if (!target) {
      return 'waiting';
    }
    if (target.inTune) {
      return 'inTune';
    }
    return target.cents < 0 ? 'low' : 'high';
  });
  return computed(() => GUIDANCE[state.value]);
}
