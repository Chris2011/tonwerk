import type { PluginContext, ServiceMap } from '@/plugin-api';

type PlayAdapter = Parameters<ServiceMap['playAlong']['registerAdapter']>[0];
type PitchFrame = { time: number; frequency: number | null; clarity: number; rms: number };

/** A sung note starting, or the pitch right now (null: silence), on the audio clock (s). */
export type Sung = { kind: 'note'; time: number; pitch: number };
export type Traced = { time: number; pitch: number | null };

/** A voice is less clear than a string: breath and vowels (measured with generated vowels). */
export const VOICE_CLARITY = 0.8;
/** Quieter than this is silence or the room (RMS, about -50 dBFS). */
export const VOICE_GATE = 0.003;
/** What a singer reaches: a low bass (C2) to a high soprano (C6). */
const LOWEST = 36;
const HIGHEST = 84;
/** A new note once the pitch moved this far (semitones) – less is vibrato or sliding into the note. */
const STEP = 0.75;
/** Frames a new pitch must hold to count as a note (two: about 90 ms). */
const HOLD = 2;
/** Frames of silence that end a note: a breath, or a consonant between two syllables on one pitch. */
const SILENCE = 2;

const midiOf = (hz: number) => 69 + 12 * Math.log2(hz / 440);

/**
 * Turns the pitch analysis of a voice into sung notes (ADR-005): a note starts when the voice sets in or moves to
 * another pitch and holds it for a moment – its time is the middle of the first window that heard it. The same pitch
 * sung again after a breath or a consonant (silence, or an onset) is a new note. Every frame is traced too, for the
 * pitch line.
 *
 * shortcut: one voice; a sung note slides and wobbles, so a note's pitch is its first frames, rounded – enough while the
 * octave does not count and only its start is judged (`play-along` matches notes by their start).
 */
export function createVoiceListener({
  pitchWindowS,
  heard,
  traced,
}: {
  /** Length of a pitch window, s. */
  pitchWindowS: number;
  heard: (note: Sung) => void;
  traced: (point: Traced) => void;
}) {
  /** The note being sung (its pitch, averaged), or undefined. */
  let current: { pitch: number; frames: number } | undefined;
  /** A pitch that may become the next note. */
  let next: { pitch: number; time: number; frames: number } | undefined;
  let silent = 0;

  return {
    pitch({ time, frequency, clarity, rms }: PitchFrame): void {
      const midi = frequency === null ? null : midiOf(frequency);
      const voiced = midi !== null && clarity >= VOICE_CLARITY && rms >= VOICE_GATE && midi >= LOWEST && midi <= HIGHEST;
      traced({ time, pitch: voiced ? midi : null });
      if (!voiced) {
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
    /** A syllable set in: the same pitch after it is a new note. */
    onset(): void {
      current = undefined;
    },
  };
}

/**
 * The voice by microphone: sung notes from the pitch (and onsets) of the shared analysis, in any octave – a man sings
 * a melody an octave below a woman, and the octave of a voice is often misheard. Times go on the page clock with the
 * round trip taken off, as for the guitar (ADR-005).
 */
export function microphoneVoice(ctx: PluginContext): PlayAdapter {
  return {
    id: 'play-vocals.microphone',
    title: 'play-vocals.microphone',
    lanes: ['voice'],
    anyOctaveOn: ['easy', 'medium', 'hard'],
    async start(report, trace) {
      const { input, latency } = ctx.services.get('input');
      const analysis = ctx.services.get('analysis');
      const { engine } = ctx.services.get('audio');
      await engine.resume();
      const handle = await input.acquire();
      const context = engine.context;
      const lateMs = () => latency.ms() ?? (context.outputLatency || context.baseLatency || 0) * 1000;
      const page = (time: number) => performance.now() - (context.currentTime - time) * 1000 - lateMs();
      const listener = createVoiceListener({
        pitchWindowS: analysis.windows.pitch.size / context.sampleRate,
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
