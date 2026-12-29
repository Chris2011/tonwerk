/** What a tab can be written for: its strings, the lowest first as a tab has them, and its General MIDI sound. */
export const INSTRUMENTS = {
  guitar: { icon: '🎸', tuning: [40, 45, 50, 55, 59, 64], gmProgram: 25 },
  bass: { icon: '🎵', tuning: [28, 33, 38, 43], gmProgram: 33 },
  ukulele: { icon: '🌴', tuning: [67, 60, 64, 69], gmProgram: 24 },
} as const;
export type Instrument = keyof typeof INSTRUMENTS;

/** What notes on a staff can be begun for; any other sound is chosen in the studio. */
export const ON_STAFF = {
  piano: { icon: '🎹', gmProgram: 0 },
  violin: { icon: '🎻', gmProgram: 40 },
  flute: { icon: '🎶', gmProgram: 73 },
} as const;

export const instrumentOf = (id: unknown) => (Object.hasOwn(INSTRUMENTS, String(id)) ? INSTRUMENTS[id as Instrument] : undefined);
