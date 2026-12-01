import type { Project } from '@/plugin-api';

export type ChordTrack = Extract<Project['tracks'][number], { kind: 'chords' }>;
type Line = ChordTrack['lines'][number];

/** A piece of a lyrics line with the chord that starts over it (none for the words before the first chord). */
export interface Segment {
  chord?: string;
  text: string;
}
/** What the sheet shows, in order: one line, or a block of tab lines kept together (one fixed-width box). */
export type Block = { kind: 'line'; line: Line } | { kind: 'tab'; lines: string[] };

/** "Hello world" with chords at 0 and 6 → [{G, "Hello "}, {C, "world"}]; a chord past the words gets no text. */
export function segments({ text, chords }: Line): Segment[] {
  const sorted = [...chords].sort((a, b) => a.at - b.at);
  const first = sorted[0]?.at ?? text.length;
  const out: Segment[] = first > 0 ? [{ text: text.slice(0, first) }] : [];
  sorted.forEach(({ at, chord }, i) => out.push({ chord, text: text.slice(at, sorted[i + 1]?.at ?? text.length) }));
  return out;
}

/** The sheet's lines as blocks: tab lines that follow each other go into one block. */
export function blocks(lines: readonly Line[]): Block[] {
  const out: Block[] = [];
  for (const line of lines) {
    const last = out.at(-1);
    if (line.type !== 'tab') {
      out.push({ kind: 'line', line });
    } else if (last?.kind === 'tab') {
      last.lines.push(line.text);
    } else {
      out.push({ kind: 'tab', lines: [line.text] });
    }
  }
  return out;
}
