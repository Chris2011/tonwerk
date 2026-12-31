import { chordTonesOf, DRUM_NAMES, GM_DRUMS, PPQ, timelineOf, typedNote, type InstrumentRef, type PluginContext } from '@/plugin-api';
import type { ScriptData } from './sandbox';

/** Instruments a script can name; any other by its General MIDI number. */
export const SOUNDS: Record<string, InstrumentRef> = {
  drums: { instrumentId: GM_DRUMS },
  bass: { gmProgram: 33 },
  piano: { gmProgram: 0 },
  guitar: { gmProgram: 25 },
  synth: { instrumentId: 'instruments-basic.synth' },
  organ: { gmProgram: 19 },
  strings: { gmProgram: 48 },
  flute: { gmProgram: 73 },
  trumpet: { gmProgram: 56 },
};

const PITCHES: Record<string, number> = { ...DRUM_NAMES };
for (const letter of 'cdefgab') {
  for (const sign of ['', '#', 'b']) {
    for (const octave of [',,,,,', ',,,,', ',,,', ',,', ',', '', "'", "''", "'''", "''''", "'''''"]) {
      const { pitch } = typedNote(letter + sign + octave)!;
      if (pitch >= 0 && pitch <= 127) {
        PITCHES[letter + sign + octave] = pitch;
      }
    }
  }
}

/** The open song as a script sees it. */
export function dataOf(project: ReturnType<PluginContext['project']['get']>): ScriptData {
  const timeline = timelineOf(project);
  const { numerator, denominator } = timeline.meter(0);
  const tracks = project.tracks.map((track) => ({
    id: track.id,
    name: track.name,
    kind: track.kind,
    clips:
      track.kind === 'instrument'
        ? track.clips.map(({ id, startTick, lengthTicks, notes }) => ({ id, startTick, lengthTicks, notes }))
        : [],
  }));
  const chords = project.chords ?? [];
  const end = Math.max(0, ...tracks.flatMap((t) => t.clips.map((c) => c.startTick + c.lengthTicks)));
  return {
    song: {
      title: project.title,
      tempo: project.tempoMap[0]?.bpm ?? 120,
      beatsPerBar: (numerator * 4) / denominator,
      bars: end ? timeline.bar(end - 1) + 1 : 0,
      tracks,
      chords: chords.flatMap(({ tick, chord }, i) => {
        const found = chordTonesOf(chord);
        const next = chords[i + 1]?.tick;
        return found
          ? [{ start: tick / PPQ, ...(next !== undefined && { length: (next - tick) / PPQ }), name: chord, tones: found.tones }]
          : [];
      }),
    },
    pitches: PITCHES,
    sounds: SOUNDS,
  };
}
