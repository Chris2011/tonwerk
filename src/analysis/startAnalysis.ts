import type { AudioEngine } from '@/audio/audioEngine';
import { provideService } from '@/plugin-host/serviceRegistry';
import { PitchAnalysis } from './pitchAnalysis';
// Vite query import (the bundled worklet's URL); the linter cannot resolve it.
// oxlint-disable-next-line import/default
import pitchProcessorUrl from './pitchProcessor.worklet.ts?worker&url';
import { PitchTracker, type TrackerOptions } from './pitchTracker';

/** The analysis service for plugins: `ctx.services.get('analysis')`. */
export interface AnalysisService {
  pitch: PitchAnalysis;
  /** Smoothing for the raw estimates (median, noise gate, octave correction); one per consumer. */
  createPitchTracker(options?: TrackerOptions): PitchTracker;
}

export type { PitchEstimate, TrackerOptions } from './pitchTracker';

declare module '@/plugin-api' {
  interface ServiceMap {
    analysis: AnalysisService;
  }
}

/** Offers pitch analysis as a service; the worklet loads on the first `listen()`. */
export function startAnalysis(engine: AudioEngine): AnalysisService {
  const service: AnalysisService = {
    pitch: new PitchAnalysis(engine, pitchProcessorUrl),
    createPitchTracker: (options) => new PitchTracker(options),
  };
  provideService('analysis', service);
  return service;
}
