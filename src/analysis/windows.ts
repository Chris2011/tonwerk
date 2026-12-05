/** Analysis windows of the worklets, in samples: what a frame looked at ends at its `time`. */
export const ANALYSIS_WINDOWS = {
  /** Pitch: 4096 samples (about 85 ms), a new estimate every half of it. */
  pitch: { size: 4096, hop: 2048 },
  /** Chroma: 8192 samples (about 170 ms) – enough to tell low notes apart –, a new one every half of it. */
  chroma: { size: 8192, hop: 4096 },
} as const;
