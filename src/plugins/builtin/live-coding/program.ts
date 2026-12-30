import { GM_DRUMS, type InstrumentRef, type TextProblem } from '@/plugin-api';
import { BAR, PatternError, readPattern, type Pattern, type Reading } from './pattern';

/** What a line can be for. */
export const PARTS: Record<string, { icon: string; instrument: InstrumentRef } & Partial<Reading>> = {
  drums: { icon: '🥁', instrument: { instrumentId: GM_DRUMS }, drums: true },
  bass: { icon: '🎚️', instrument: { gmProgram: 33 }, shift: -24, single: true },
  piano: { icon: '🎹', instrument: { gmProgram: 0 } },
  guitar: { icon: '🎸', instrument: { gmProgram: 25 }, shift: -12 },
  synth: { icon: '🎛️', instrument: { instrumentId: 'instruments-basic.synth' } },
  organ: { icon: '⛪', instrument: { gmProgram: 19 } },
  strings: { icon: '🎻', instrument: { gmProgram: 48 } },
  flute: { icon: '🎶', instrument: { gmProgram: 73 } },
  trumpet: { icon: '🎺', instrument: { gmProgram: 56 } },
};

export interface Line {
  /** Of `PARTS`. */
  part: string;
  pattern: Pattern;
}
export interface Program {
  bpm: number;
  lines: Line[];
  problems: TextProblem[];
}
const BPM = 110;

/** Reads lines such as `drums: kick snare` and `tempo: 120`. A line with a mistake is left out and told. */
export function readProgram(text: string): Program {
  const program: Program = { bpm: BPM, lines: [], problems: [] };
  text.split('\n').forEach((raw, i) => {
    const line = raw.replace(/\/\/.*/, '').trim();
    if (!line) {
      return;
    }
    try {
      const [, name, rest] = /^([a-z]+)\s*:(.*)$/i.exec(line) ?? [];
      const part = name?.toLowerCase();
      if (part === undefined) {
        throw new PatternError('line');
      }
      if (part === 'tempo') {
        const bpm = Number(rest);
        if (!(bpm >= 20 && bpm <= 400)) {
          throw new PatternError('tempo');
        }
        program.bpm = bpm;
        return;
      }
      if (!Object.hasOwn(PARTS, part)) {
        throw new PatternError('part', { word: name, names: Object.keys(PARTS).join(', ') });
      }
      const { drums = false, shift = 0, single = false } = PARTS[part]!;
      program.lines.push({ part, pattern: readPattern(rest!, { drums, shift, single }) });
    } catch (error) {
      if (!(error instanceof PatternError)) {
        throw error;
      }
      program.problems.push({ line: i + 1, error: true, text: `live-coding.problems.${error.text}`, params: error.params });
    }
  });
  return program;
}

/** The notes of a line in one bar, in ticks from its start. A bar of another length (3/4) is filled just the same. */
export const notesOfBar = ({ pattern }: Line, bar: number, ticks = BAR) =>
  pattern(bar)
    .map(({ at, length, pitch, velocity }) => ({
      tick: Math.min(ticks - 1, Math.max(0, Math.round(at * ticks))),
      durationTicks: Math.max(1, Math.round(length * ticks)),
      pitch,
      velocity,
    }))
    .sort((a, b) => a.tick - b.tick);
