import type { DeepReadonly } from 'vue';
import type { TabBeat } from './types';

/** How long a beat of a tab lasts, in ticks: its value, dots and tuplet. */
export const tabBeatTicks = ({ duration, dots, tuplet: [notes, time] = [1, 1] }: DeepReadonly<TabBeat>, ppq: number): number =>
  (((ppq * 4) / duration) * (2 - 0.5 ** dots) * time) / notes;
