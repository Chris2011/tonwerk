import { PPQ, type Note } from '@/project/types';
import type { NoteToPlay } from '@/instruments/instruments';

/** A legato note reaches this far into the next one (ticks), so that no gap is heard. */
const OVERLAP = PPQ / 16;
/** The next note of a phrase begins about where this one ends: up to this much before, or this much after. */
const EARLY = PPQ / 8;
const LATE = PPQ / 2;
/** Further than an octave away is another part, not the next note of the phrase. */
const LEAP = 12;

/**
 * What the articulations of notes make of them: staccato is half as long, legato lasts into the next note – the one
 * nearest in pitch where it ends – which then begins without a stroke of its own, pizzicato is plucked.
 */
export function phrased(notes: readonly Note[]): (Note & Pick<NoteToPlay, 'how'>)[] {
  if (!notes.some((n) => n.articulation)) {
    return [...notes];
  }
  const order = [...notes].sort((a, b) => a.tick - b.tick);
  /** Index in `order` of the first note at `tick` or later. */
  const firstFrom = (tick: number) => {
    let [low, high] = [0, order.length];
    while (low < high) {
      const middle = (low + high) >> 1;
      if (order[middle]!.tick < tick) {
        low = middle + 1;
      } else {
        high = middle;
      }
    }
    return low;
  };
  const bound = new Set<Note>();
  const reached = new Map<Note, number>();
  for (const note of order) {
    if (note.articulation !== 'legato') {
      continue;
    }
    const end = note.tick + note.durationTicks;
    const from = firstFrom(Math.max(note.tick + 1, end - EARLY));
    const at = order[from]?.tick;
    if (at === undefined || at > end + LATE) {
      continue;
    }
    let next: Note | undefined;
    for (let i = from; order[i]?.tick === at; i++) {
      const candidate = order[i]!;
      if (!next || Math.abs(candidate.pitch - note.pitch) < Math.abs(next.pitch - note.pitch)) {
        next = candidate;
      }
    }
    // the same pitch again needs a new stroke
    if (next && next.pitch !== note.pitch && Math.abs(next.pitch - note.pitch) <= LEAP) {
      bound.add(next);
      reached.set(note, Math.max(note.durationTicks, at + OVERLAP - note.tick));
    }
  }
  return notes.map((note) => {
    const how = note.articulation === 'pizzicato' ? 'plucked' : bound.has(note) ? 'bound' : undefined;
    const durationTicks =
      note.articulation === 'staccato' ? Math.max(1, Math.round(note.durationTicks / 2)) : (reached.get(note) ?? note.durationTicks);
    return { ...note, durationTicks, ...(how && { how }) };
  });
}
