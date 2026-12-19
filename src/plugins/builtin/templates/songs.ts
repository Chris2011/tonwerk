/** A track of a template; its name is `templates.tracks.<id>`. */
export interface TrackPlan {
  id: string;
  kind: 'audio' | 'instrument';
  instrumentId?: string;
  volumeDb?: number;
  /** Effects by id, each with one of its presets. */
  effects?: readonly (readonly [effect: string, preset: string])[];
  /** The knobs of the mixer's simple mode (0 … 1). */
  knobs?: Readonly<Partial<Record<'bright' | 'warm' | 'punch' | 'room', number>>>;
  /** Lies in the folder of the voices. */
  voice?: boolean;
  /** Its effects listen to the folder of the voices (ducking). */
  ducked?: boolean;
}
export interface SongPlan {
  id: string;
  icon: string;
  bpm: number;
  /** A beat of the beat maker, played through the song. */
  beat?: string;
  /** The parts of the song, one after the other: `templates.parts.<id>` and how many bars. */
  parts: readonly (readonly [id: string, bars: number])[];
  tracks: readonly TrackPlan[];
}

const SONG_PARTS = [
  ['intro', 4],
  ['verse', 8],
  ['chorus', 8],
  ['verse', 8],
  ['chorus', 8],
  ['outro', 4],
] as const;

/** Songs to begin with. Only what sets them up is said here; how it is done stays with the beat maker, mixer and studio. */
export const SONGS: readonly SongPlan[] = [
  {
    id: 'rock',
    icon: '🎸',
    bpm: 112,
    beat: 'rock',
    parts: SONG_PARTS,
    tracks: [
      { id: 'guitar', kind: 'audio', volumeDb: -3, effects: [['fx-basic.amp', 'crunch']], knobs: { room: 0.2 } },
      { id: 'bass', kind: 'instrument', instrumentId: 'sounds.bass' },
      { id: 'voice', kind: 'audio', knobs: { bright: 0.65, punch: 0.4, room: 0.25 } },
    ],
  },
  {
    id: 'hiphop',
    icon: '🎤',
    bpm: 88,
    beat: 'hiphop',
    parts: SONG_PARTS,
    tracks: [
      { id: 'voice', kind: 'audio', knobs: { bright: 0.6, punch: 0.6, room: 0.1 } },
      { id: 'keys', kind: 'instrument', instrumentId: 'sounds.piano', volumeDb: -4, knobs: { warm: 0.7, room: 0.2 } },
      { id: 'bass', kind: 'instrument', instrumentId: 'instruments-basic.synth' },
    ],
  },
  {
    id: 'acoustic',
    icon: '🪕',
    bpm: 92,
    parts: SONG_PARTS,
    tracks: [
      { id: 'acousticGuitar', kind: 'audio', volumeDb: -2, knobs: { bright: 0.6, punch: 0.2, room: 0.25 } },
      { id: 'voice', kind: 'audio', knobs: { warm: 0.5, punch: 0.4, room: 0.3 } },
      { id: 'secondVoice', kind: 'audio', volumeDb: -6, knobs: { punch: 0.4, room: 0.4 } },
    ],
  },
  {
    id: 'podcast',
    icon: '🎙️',
    bpm: 120,
    parts: [],
    tracks: [
      { id: 'host', kind: 'audio', voice: true, effects: [['fx-basic.gate', 'light']], knobs: { warm: 0.5, punch: 0.5 } },
      { id: 'guest', kind: 'audio', voice: true, effects: [['fx-basic.gate', 'light']], knobs: { warm: 0.5, punch: 0.5 } },
      { id: 'music', kind: 'audio', volumeDb: -6, ducked: true, effects: [['fx-basic.duck', 'clear']] },
    ],
  },
];
