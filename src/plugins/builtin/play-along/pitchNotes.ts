import type { PluginContext, ServiceMap } from '@/plugin-api';
import { channelOf, type PlayAdapter } from './adapters';
import type { Difficulty } from './engine/match';

type PitchFrame = { time: number; frequency: number | null; clarity: number; rms: number };
type Midi = Pick<ServiceMap['input']['midi'], 'connect' | 'onNote'>;

/** A note starting, or the pitch right now (null: silence), on the audio clock (s). */
export type HeardNote = { kind: 'note'; time: number; pitch: number };
export type Traced = { time: number; pitch: number | null };

/** A voice or a wind instrument is less clear than a string: breath (measured with generated sung vowels). */
export const NOTE_CLARITY = 0.8;
/** Quieter than this is silence or the room (RMS, about -50 dBFS). */
export const NOTE_GATE = 0.003;
/** A new note once the pitch moved this far (semitones) – less is vibrato or sliding into the note. */
const STEP = 0.75;
/** Frames a new pitch must hold to count as a note (two: about 90 ms). */
const HOLD = 2;
/** Frames of silence that end a note: a breath, or a consonant or a new bow stroke on one pitch. */
const SILENCE = 2;

const midiOf = (hz: number) => 69 + 12 * Math.log2(hz / 440);

/**
 * Turns the pitch analysis of one voice – sung, blown or bowed – into notes (ADR-005): a note starts when the sound
 * sets in or moves to another pitch and holds it for a moment – its time is the middle of the first window that heard
 * it. The same pitch again after a breath, a consonant or a new stroke (silence, or an onset) is a new note. Every
 * frame is traced too, for the pitch line.
 *
 * shortcut: one voice; a held note slides and wobbles, so a note's pitch is its first frames, rounded – enough while
 * only a note's start is judged (`play-along` matches notes by their start).
 */
export function createPitchNotes({
  pitchWindowS,
  lowest,
  highest,
  heard,
  traced,
}: {
  /** Length of a pitch window, s. */
  pitchWindowS: number;
  /** The range of the instrument (MIDI): anything outside is no note of it. */
  lowest: number;
  highest: number;
  heard: (note: HeardNote) => void;
  traced: (point: Traced) => void;
}) {
  /** The note sounding (its pitch, averaged), or undefined. */
  let current: { pitch: number; frames: number } | undefined;
  /** A pitch that may become the next note. */
  let next: { pitch: number; time: number; frames: number } | undefined;
  let silent = 0;

  return {
    pitch({ time, frequency, clarity, rms }: PitchFrame): void {
      const midi = frequency === null ? null : midiOf(frequency);
      const sounding = midi !== null && clarity >= NOTE_CLARITY && rms >= NOTE_GATE && midi >= lowest && midi <= highest;
      traced({ time, pitch: sounding ? midi : null });
      if (!sounding) {
        next = undefined;
        if (++silent >= SILENCE) {
          current = undefined;
        }
        return;
      }
      silent = 0;
      if (current && Math.abs(midi - current.pitch) < STEP) {
        current.pitch += (midi - current.pitch) / ++current.frames;
        next = undefined;
        return;
      }
      next = next && Math.abs(midi - next.pitch) < STEP ? { ...next, frames: next.frames + 1 } : { pitch: midi, time, frames: 1 };
      if (next.frames >= HOLD) {
        heard({ kind: 'note', time: next.time - pitchWindowS / 2, pitch: Math.round(next.pitch) });
        current = { pitch: next.pitch, frames: 1 };
        next = undefined;
      }
    },
    /** A syllable or a stroke set in: the same pitch after it is a new note. */
    onset(): void {
      current = undefined;
    },
  };
}

/** What a single-voice microphone input is: its adapter's id, name and lanes, the range, where any octave counts. */
export interface MicrophoneInput {
  id: string;
  title: string;
  lanes: string[];
  lowest: number;
  highest: number;
  anyOctaveOn?: Difficulty[];
}

/**
 * A single voice by microphone – a singer, a flute, a violin: notes from the pitch (and onsets) of the shared analysis,
 * traced for the pitch line. Times go on the page clock with the round trip taken off, as for the guitar (ADR-005).
 */
export function microphoneInput(ctx: PluginContext, { lowest, highest, ...adapter }: MicrophoneInput): PlayAdapter {
  return {
    ...adapter,
    input: 'microphone',
    async start(report, { trace, source } = {}) {
      const { input, latency } = ctx.services.get('input');
      const analysis = ctx.services.get('analysis');
      const { engine } = ctx.services.get('audio');
      await engine.resume();
      const handle = await input.acquire({ channel: channelOf(source) });
      const context = engine.context;
      const lateMs = () => latency.ms() ?? (context.outputLatency || context.baseLatency || 0) * 1000;
      const page = (time: number) => performance.now() - (context.currentTime - time) * 1000 - lateMs();
      const listener = createPitchNotes({
        pitchWindowS: analysis.windows.pitch.size / context.sampleRate,
        lowest,
        highest,
        heard: (note) => report({ ...note, time: page(note.time) }),
        traced: (point) => trace?.({ ...point, time: page(point.time) }),
      });
      const listening = await Promise.all([
        analysis.pitch.listen(handle.source, listener.pitch),
        analysis.onsets.listen(handle.source, listener.onset),
      ]).catch((error: unknown) => {
        handle.dispose();
        throw error;
      });
      return {
        stop() {
          listening.forEach((l) => l.dispose());
          handle.dispose();
        },
      };
    },
  };
}

/**
 * A MIDI instrument – a keyboard, a wind controller, a pickup: every note pressed, chords note by note, on the page
 * clock with the output latency taken off (MIDI itself is not late).
 */
export function midiInput(midi: Midi, latencyMs: () => number, adapter: Pick<PlayAdapter, 'id' | 'title' | 'lanes'>): PlayAdapter {
  return {
    ...adapter,
    input: 'midi',
    async start(report, { source } = {}) {
      await midi.connect();
      const listening = midi.onNote((event) => {
        if (event.type === 'on' && (!source || event.deviceId === source)) {
          report({ kind: 'note', pitch: event.note, time: event.time - latencyMs() });
        }
      });
      return { stop: () => listening.dispose() };
    },
  };
}
