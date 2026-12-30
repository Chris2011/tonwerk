/**
 * Tonwerk project model, schema version 1. Plain JSON (no classes) so it can be cloned for undo,
 * stored in IndexedDB and exchanged. Audio data lives outside (OPFS) and is referenced by id.
 * Times are in ticks (PPQ ticks per quarter note) unless the name says otherwise.
 */

export const PPQ = 960;

/** The id the master is reached by where a track's would go: its effects (`insert.*`), its meter. */
export const MASTER = 'master';

export interface Project {
  schema: 1;
  id: string;
  title: string;
  artist?: string;
  ppq: typeof PPQ;
  sampleRate: number;
  tempoMap: TempoEvent[];
  meterMap: MeterEvent[];
  keyMap: KeyEvent[];
  tracks: Track[];
  /** The chords of the song, in order: which one sounds from when, until the next. None when not set. */
  chords?: ChordEvent[];
  markers: Marker[];
  sections: Section[];
  /** The master fader (dB); 0 when not set. */
  masterDb?: number;
  /** The effects on the whole mix, before the master fader (mastering); none when not set. */
  masterInserts?: EffectSlot[];
  /** Faders that move the level of several tracks at once (pro mode). */
  vcas?: Vca[];
  /** The tempo map the recordings were made for, while they have not followed a change of it yet (`audio.followTempo`). */
  followFrom?: TempoEvent[];
  meta: ProjectMeta;
}

export interface ProjectMeta {
  createdAt: string;
  updatedAt: string;
  source?: SourceInfo;
  license?: string;
}

export interface SourceInfo {
  /** Importer or source plugin id, e.g. `format-guitarpro`. */
  importer: string;
  fileName?: string;
  url?: string;
}

export interface TempoEvent {
  tick: number;
  bpm: number;
  /** From here the tempo glides evenly (by the beat) to the next change, instead of jumping there. */
  ramp?: boolean;
}

export interface MeterEvent {
  /** Zero-based bar index. */
  bar: number;
  numerator: number;
  denominator: number;
}

export interface KeyEvent {
  tick: number;
  /** Tonic as pitch class 0–11 (0 = C). */
  tonic: number;
  mode: 'major' | 'minor';
}

export interface ChordEvent {
  tick: number;
  /** A chord symbol (`Am7`, `C/G`); empty: no chord from here on. */
  chord: string;
}

export interface Marker {
  id: string;
  tick: number;
  name: string;
}

/** A VCA fader: its level is added to that of each track that follows it, its mute mutes them. Plays no sound itself. */
export interface Vca {
  id: string;
  name: string;
  volumeDb: number;
  mute: boolean;
}

/** Intro, verse, chorus … used for looping and practice. */
export interface Section {
  id: string;
  name: string;
  startTick: number;
  endTick: number;
}

export type TrackKind = Track['kind'];
export type Track = AudioTrack | InstrumentTrack | TabTrack | ChordTrack | BusTrack;

export interface TrackBase {
  id: string;
  name: string;
  color: string;
  mute: boolean;
  solo: boolean;
  /** Hidden in views (Songsterr-like) but still playing unless muted. */
  hidden: boolean;
  volumeDb: number;
  /** -1 (left) … 1 (right). */
  pan: number;
  /** Gain before the effects (dB, −24 … 24): a quiet recording brought up to where the effects work well. */
  trimDb?: number;
  /** The waveform turned upside down – two microphones on one instrument that cancel each other no longer do. */
  phase?: boolean;
  /** The VCA fader it follows, if any. */
  vca?: string;
  /** The folder it lies in (a bus with `folded`): it plays through that instead of straight into the mix. */
  folder?: string;
  /** Played as audio made beforehand, with its instrument and effects in it, to save the computer work (pro mode). */
  frozen?: boolean;
  inserts: EffectSlot[];
  sends: Send[];
  /** Knobs that turn several things at once (smart controls): plain words in simple mode, any parameters in pro mode. */
  controls?: SmartControl[];
  /** How volume or pan change over the song; a lane with points wins over the fader's own value. */
  automation?: AutomationLane[];
}

/** A knob that turns several things at once: each of its targets from `from` (knob at 0) to `to` (knob at 1). */
export interface SmartControl {
  id: string;
  /** As the user named it, or an i18n key for the knobs simple mode offers. */
  name: string;
  /** 0 … 1. */
  value: number;
  maps: { target: Exclude<AutomationTarget, `control:${string}`>; from: number; to: number }[];
}

/** What a lane of automation moves. */
export type AutomationTarget = 'volume' | 'pan' | `insert:${string}:${string}` | `control:${string}`;

/** A line through points: the value at a tick, straight from one point to the next, held before the first and after the last. */
export interface AutomationLane {
  target: AutomationTarget;
  /** In order of `tick`; values in dB (volume), −1 … 1 (pan), or in the unit of an effect's knob (`insert:<slot>:<knob>`). */
  points: { tick: number; value: number }[];
}

export interface EffectSlot {
  id: string;
  /** Effect id registered by a plugin, e.g. `fx-basic.reverb`. */
  effect: string;
  bypass: boolean;
  params: Record<string, number>;
  /** What it keeps beside its knobs, as text only it understands – an effect of others with a window of its own. */
  state?: string;
  /** The track whose sound drives it (sidechain), for an effect that listens to one – a ducking, a gate. */
  key?: string;
}

export interface NoteEffectSlot {
  id: string;
  /** Note effect id registered by a plugin, e.g. `midi-effects.arp`. */
  effect: string;
  bypass: boolean;
  params: Record<string, number>;
}

export interface Send {
  id: string;
  /** Target track id (bus) */
  target: string;
  levelDb: number;
  preFader: boolean;
}

/** A bus: plays nothing itself, only what tracks send to it (a shared reverb, say). It sends to nothing itself, unless it is a folder. */
export interface BusTrack extends TrackBase {
  kind: 'bus';
  /** Set on a folder only: the tracks in it (`folder`), which follow it in the list, are shown as one row. */
  folded?: boolean;
}

export interface AudioTrack extends TrackBase {
  kind: 'audio';
  /** What plays: the chosen take's clips, or clips of its own. */
  clips: AudioClip[];
  /** Recordings of the same part, one a pass of a loop; the one chosen plays (its clips are copied to `clips`). */
  takes?: Take[];
  activeTake?: string;
  /** Parts of several takes put together instead of one take (its clips are built into `clips`). */
  comp?: CompPart[];
  /** Length of the crossfade where two parts of the comp meet. */
  compFadeMs?: number;
}

/** One recording of a part. */
export interface Take {
  id: string;
  name: string;
  clips: AudioClip[];
}

/** A time of the song that plays from one take; a track's comp puts such parts together. */
export interface CompPart {
  takeId: string;
  startTick: number;
  endTick: number;
}

export interface AudioClip {
  id: string;
  /** Reference into the audio store (OPFS). */
  sourceId: string;
  startTick: number;
  /** Offset into the source and length, both in samples. */
  offsetSamples: number;
  lengthSamples: number;
  gainDb: number;
  fadeInSamples: number;
  fadeOutSamples: number;
  /** It keeps its speed when the tempo changes (pro mode): a sound effect, a sample that must not stretch. */
  fixedTempo?: boolean;
}

export interface InstrumentTrack extends TrackBase {
  kind: 'instrument';
  instrument: InstrumentRef;
  clips: NoteClip[];
  /** What happens to its notes on their way to the instrument, one after the other; the clips keep what was played. */
  noteEffects?: NoteEffectSlot[];
  /** The words sung to this part (karaoke): syllables in time, a syllable on a note sits at that note's tick. */
  lyrics?: Lyric[];
}

/** A syllable or word of the lyrics at its time. */
export interface Lyric {
  tick: number;
  /** As written, spaces included: "Hel", "lo " – joined they make the line. */
  text: string;
  /** It starts a new line of the lyrics. */
  line?: boolean;
  /** Sung when the melody comes again: 2, 3 …; the first verse has none. */
  verse?: number;
}

/** `state`: what the instrument keeps beside its knobs, as text only it understands. */
export type InstrumentRef = { gmProgram: number } | { instrumentId: string; params?: Record<string, number>; state?: string };

/** `instrumentId` of the General MIDI drum kit (MIDI channel 10): the note numbers are drums, not pitches. */
export const GM_DRUMS = 'gm-drums';

export interface NoteClip {
  id: string;
  /** Shown on the clip; the beat maker tells its beats apart by it (A, B, C). */
  name?: string;
  startTick: number;
  lengthTicks: number;
  notes: Note[];
  /** Made by a plugin (a loop, the band), which plays it anew when the chords change; gone once its notes are edited. */
  made?: ClipOrigin;
  /** How it is written for strings. Counts only while it says what `notes` say (`tabOf`). */
  tab?: ClipTab;
}

/** Strings and frets of a clip of notes; its first bar is the bar the clip begins with. */
export type ClipTab = Pick<TabTrack, 'instrument' | 'tuning' | 'capo' | 'measures'>;

export interface ClipOrigin {
  /** Plugin id. */
  by: string;
  /** What it needs to play it again; its own business. */
  how: Record<string, string | number | boolean>;
  /** The clip begins this far into what was played (ticks), where it was cut. */
  skip?: number;
}

export interface Note {
  tick: number;
  durationTicks: number;
  /** MIDI note number 0–127. */
  pitch: number;
  velocity: number;
  articulation?: Articulation;
  /** Which of the two staves of a piano it is on; by its pitch where nothing says so. */
  hand?: Hand;
}
export type Hand = 'right' | 'left';

/**
 * How a note is played, apart from how hard (that is its velocity, accents too): short, bound to the next one, or
 * plucked instead of bowed.
 */
export type Articulation = 'staccato' | 'legato' | 'pizzicato';

export interface TabTrack extends TrackBase {
  kind: 'tab';
  instrument: 'guitar' | 'bass' | 'ukulele' | (string & {});
  /** MIDI note per string, lowest string first. Standard guitar: [40, 45, 50, 55, 59, 64]. */
  tuning: number[];
  capo: number;
  sound: InstrumentRef;
  measures: TabMeasure[];
}

export interface TabMeasure {
  beats: TabBeat[];
  /** A second voice with a rhythm of its own, from the start of the bar too: the bass below a melody. */
  second?: TabBeat[];
}

export interface TabBeat {
  /** Duration as fraction of a whole note: 1, 2, 4, 8, 16, 32, 64. */
  duration: number;
  dots: number;
  /** So many notes in the time of so many: `[3, 2]` is a triplet. Not every reader keeps it. */
  tuplet?: [notes: number, time: number];
  rest: boolean;
  notes: TabNote[];
  chord?: string;
}

export interface TabNote {
  /** Zero-based string index, lowest string first. */
  string: number;
  fret: number;
  techniques?: TabTechnique[];
}

export type TabTechnique =
  | { type: 'hammer' | 'pull' | 'slide' | 'vibrato' | 'palmMute' | 'letRing' | 'dead' | 'harmonic' | 'tie' }
  | { type: 'bend'; semitones: number };

export interface ChordTrack extends TrackBase {
  kind: 'chords';
  lines: ChordSheetLine[];
  /** The fret the capo sits on for these chords (0 or none: no capo). */
  capo?: number;
}

export interface ChordSheetLine {
  type: 'lyrics' | 'heading' | 'comment' | 'tab' | 'empty';
  text: string;
  /** Chords anchored at character positions of `text`. */
  chords: { at: number; chord: string }[];
}
