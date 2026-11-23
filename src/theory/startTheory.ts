import { provideService } from '@/plugin-host/serviceRegistry';
import * as chords from './chords';
import * as notes from './notes';
import * as tunings from './tunings';

/** Music theory for plugins: `ctx.services.get('theory')`. Pure functions, no state. */
export const theory = { ...notes, ...tunings, ...chords };
export type Theory = typeof theory;
export type { NearestNote, NoteName } from './notes';
export type { NearestString, StringInstrument, Tuning, TuningId } from './tunings';
export type { Chord, ChordQuality } from './chords';

declare module '@/plugin-api' {
  interface ServiceMap {
    theory: Theory;
  }
}

/** Offers the theory service; it lives as long as the app. */
export function startTheory(): void {
  provideService('theory', theory);
}
