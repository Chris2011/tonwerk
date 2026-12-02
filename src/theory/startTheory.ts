import { provideService } from '@/plugin-host/serviceRegistry';
import * as chords from './chords';
import * as chordSymbols from './chordSymbols';
import * as keys from './keys';
import * as notes from './notes';
import * as tunings from './tunings';
import * as voicings from './voicings';

/** Music theory for plugins: `ctx.services.get('theory')`. Pure functions, no state. */
export const theory = { ...notes, ...tunings, ...chords, ...chordSymbols, ...voicings, ...keys };
export type Theory = typeof theory;
export type { NearestNote, NoteName } from './notes';
export type { NearestString, StringInstrument, Tuning, TuningId } from './tunings';
export type { Chord, ChordQuality } from './chords';
export type { ChordSymbol, Spelling, Triad } from './chordSymbols';
export type { ChordTones, Voicing } from './voicings';
export type { Key, KeyChord, KeyFit, KeyMode, KeyTriad, ScaleNote } from './keys';

declare module '@/plugin-api' {
  interface ServiceMap {
    theory: Theory;
  }
}

/** Offers the theory service; it lives as long as the app. */
export function startTheory(): void {
  provideService('theory', theory);
}
