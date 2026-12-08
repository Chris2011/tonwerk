import type { AudioEngine } from '@/audio/audioEngine';
import { provideService } from '@/plugin-host/serviceRegistry';
import { ChordTracker, recognizeChord } from './chroma';
// Vite query imports (the bundled worklets' URLs); the linter cannot resolve them.
// oxlint-disable-next-line import/default
import chromaProcessorUrl from './chromaProcessor.worklet.ts?worker&url';
// oxlint-disable-next-line import/default
import onsetProcessorUrl from './onsetProcessor.worklet.ts?worker&url';
// oxlint-disable-next-line import/default
import pitchProcessorUrl from './pitchProcessor.worklet.ts?worker&url';
import type { PitchEstimate } from './pitchTracker';
import { PitchTracker, type TrackerOptions } from './pitchTracker';
import { SharedWorklet } from './sharedWorklet';
import { ANALYSIS_WINDOWS } from './windows';

/** One chroma per analysis: the energy of each of the 12 pitch classes (C … B), summing to 1, and the level. */
export interface ChromaFrame {
  chroma: number[];
  rms: number;
  /** Audio clock (s) at the end of its window (ADR-005). */
  time: number;
}

/** A note (or a strum, a hit) starting: on the audio clock (s, ADR-005), with how hard, roughly. */
export interface OnsetEvent {
  time: number;
  strength: number;
  /** Where the attack's energy sits, Hz (spectral centroid): low for a kick drum, high for cymbals. */
  centroid: number;
}

/** The analysis service for plugins: `ctx.services.get('analysis')`. */
export interface AnalysisService {
  /** About 23 pitch estimates a second for a source. */
  pitch: SharedWorklet<PitchEstimate>;
  /** Smoothing for the raw estimates (median, noise gate, octave correction); one per consumer. */
  createPitchTracker(options?: TrackerOptions): PitchTracker;
  /** About 12 chromas a second for a source – the basis of chord recognition. */
  chroma: SharedWorklet<ChromaFrame>;
  /** The major or minor triad a chroma shows, or null. */
  recognizeChord: typeof recognizeChord;
  /** Counts a chord once it wins several analyses in a row; one per consumer. */
  createChordTracker(needed?: number): ChordTracker;
  /** The window sizes (samples) of pitch and chroma: a frame looked at the window that ends at its `time`. */
  windows: typeof ANALYSIS_WINDOWS;
  /** Every onset of a source as it is found (spectral flux), about 20 ms after it sounded. */
  onsets: SharedWorklet<OnsetEvent>;
}

export type { PitchEstimate, TrackerOptions } from './pitchTracker';
export type { ChordGuess } from './chroma';

declare module '@/plugin-api' {
  interface ServiceMap {
    analysis: AnalysisService;
  }
}

/** Offers pitch, chord and onset analysis as a service; each worklet loads on its first `listen()`. */
export function startAnalysis(engine: AudioEngine): AnalysisService {
  const service: AnalysisService = {
    pitch: new SharedWorklet<PitchEstimate>(engine, pitchProcessorUrl, 'tonwerk-pitch'),
    createPitchTracker: (options) => new PitchTracker(options),
    chroma: new SharedWorklet<ChromaFrame>(engine, chromaProcessorUrl, 'tonwerk-chroma'),
    recognizeChord,
    createChordTracker: (needed) => new ChordTracker(needed),
    windows: ANALYSIS_WINDOWS,
    onsets: new SharedWorklet<OnsetEvent>(engine, onsetProcessorUrl, 'tonwerk-onset'),
  };
  provideService('analysis', service);
  return service;
}
