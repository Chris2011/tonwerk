import type { Drum, Target } from './targets';

/** What the player played, in song time (the adapter took its delay off, the song clock mapped it; ADR-005). */
export type Played =
  | { kind: 'note'; time: number; pitch: number }
  | { kind: 'chord'; time: number; pitchClasses: number[] }
  /** `rough`: only told apart by its sound (a microphone) – kick, snare or cymbal, see ROUGH_DRUM. */
  | { kind: 'hit'; time: number; drum: Drum; rough?: boolean };

/** What a rough hit can tell: a tom sounds like a snare, a hi-hat like a cymbal. */
export const ROUGH_DRUM: Record<Drum, Drum> = { kick: 'kick', snare: 'snare', tom: 'snare', hihat: 'cymbal', cymbal: 'cymbal' };

export type Difficulty = 'easy' | 'medium' | 'hard';
/** Hit windows in played time (ms either side): the player feels them the same at any tempo. */
export const HIT_WINDOWS: Record<Difficulty, number> = { easy: 200, medium: 120, hard: 70 };
/** Within this share of the window a hit is perfect. */
const PERFECT_SHARE = 1 / 3;

export interface MatchOptions {
  difficulty: Difficulty;
  /** How fast song time runs: 1 = as written, 0.5 = half tempo. */
  rate?: number;
  /** A note counts in any octave (beginners). */
  anyOctave?: boolean;
  /** A hit counts on any drum: only its timing matters (a microphone on easy). */
  anyDrum?: boolean;
}

/** How a target ended: hit (with how early or late, ms of song time; `perfect` inside a third of the window), played wrong, or missed. */
export type Outcome =
  | { target: number; result: 'hit'; offset: number; perfect: boolean }
  | { target: number; result: 'wrong' }
  | { target: number; result: 'missed' };

const pc = (pitch: number) => ((pitch % 12) + 12) % 12;
/** Pitch classes of a chord a played chord must share: all of a triad, three of a bigger one. */
const chordFits = (target: number[], played: number[]) => {
  const want = new Set(target.map(pc));
  const got = new Set(played);
  const shared = [...got].filter((p) => want.has(p)).length;
  return [...got].every((p) => want.has(p)) && shared >= Math.min(3, want.size);
};

/**
 * Judges played events against targets as the song runs (ADR-005): each event goes to the nearest open target of its
 * kind inside the window; the right one is a hit, another a wrong try (the target stays open); nothing near is an
 * extra. A target whose window has passed ends as wrong (tried) or missed. Chord targets take a played chord, or –
 * from MIDI – most of their notes one by one.
 */
export function createMatcher(targets: readonly Target[], options: MatchOptions) {
  const window = HIT_WINDOWS[options.difficulty] * (options.rate ?? 1);
  const open = new Set(targets.map((t) => t.id));
  const tried = new Set<number>();
  /** Notes played into a chord target so far (pitch classes). */
  const chordNotes = new Map<number, Set<number>>();
  const outcomes: Outcome[] = [];
  let extras = 0;
  let next = 0;

  const close = (outcome: Outcome) => {
    open.delete(outcome.target);
    outcomes.push(outcome);
    return outcome;
  };
  const hit = (target: Target, time: number) => {
    const offset = Math.round(time - target.time);
    return close({ target: target.id, result: 'hit', offset, perfect: Math.abs(offset) <= window * PERFECT_SHARE });
  };
  const near = (time: number) =>
    targets
      .slice(next)
      .filter((t) => open.has(t.id) && Math.abs(t.time - time) <= window)
      .sort((a, b) => Math.abs(a.time - time) - Math.abs(b.time - time));
  const samePitch = (a: number, b: number) => (options.anyOctave ? pc(a) === pc(b) : a === b);

  return {
    /** Judges one played event; returns the outcome it ended, or undefined (a wrong try, or an extra). */
    play(played: Played): Outcome | undefined {
      const candidates = near(played.time);
      if (played.kind === 'hit') {
        const right = candidates.find(
          (t) =>
            t.kind === 'hit' &&
            (options.anyDrum || t.drum === played.drum || (played.rough === true && ROUGH_DRUM[t.drum] === played.drum)),
        );
        if (right) {
          return hit(right, played.time);
        }
      } else if (played.kind === 'chord') {
        const right = candidates.find((t) => t.kind === 'chord' && chordFits(t.pitches, played.pitchClasses));
        if (right) {
          return hit(right, played.time);
        }
      } else {
        const note = candidates.find((t) => t.kind === 'note' && samePitch(t.pitch, played.pitch));
        if (note) {
          return hit(note, played.time);
        }
        const chord = candidates.find(
          (t): t is Extract<Target, { kind: 'chord' }> => t.kind === 'chord' && t.pitches.some((p) => pc(p) === pc(played.pitch)),
        );
        if (chord) {
          const got = chordNotes.get(chord.id) ?? new Set<number>();
          got.add(pc(played.pitch));
          chordNotes.set(chord.id, got);
          return chordFits(chord.pitches, [...got]) ? hit(chord, played.time) : undefined;
        }
      }
      // a try on the nearest target of the same kind of lane (drums with drums, notes with notes and chords)
      const wrong = candidates.find((t) => (t.kind === 'hit') === (played.kind === 'hit'));
      if (wrong) {
        tried.add(wrong.id);
      } else {
        extras++;
      }
      return undefined;
    },
    /** Ends the targets whose window has passed by song time `now`; returns them. */
    advance(now: number): Outcome[] {
      const ended: Outcome[] = [];
      while (next < targets.length && targets[next]!.time + window < now) {
        const target = targets[next]!;
        if (open.has(target.id)) {
          ended.push(close({ target: target.id, result: tried.has(target.id) ? 'wrong' : 'missed' }));
        }
        next++;
      }
      return ended;
    },
    /** The next target still to play – what the wait mode waits for. */
    waitingFor: (): Target | undefined => targets.find((t) => open.has(t.id)),
    outcomes: (): readonly Outcome[] => outcomes,
    extras: () => extras,
  };
}
export type Matcher = ReturnType<typeof createMatcher>;

/** Judges a whole run at once (tests, replays): every event in time order, then the end of the song. */
export function judgeRun(targets: readonly Target[], played: readonly Played[], options: MatchOptions) {
  const matcher = createMatcher(targets, options);
  for (const event of [...played].sort((a, b) => a.time - b.time)) {
    matcher.advance(event.time);
    matcher.play(event);
  }
  matcher.advance(Infinity);
  return { outcomes: [...matcher.outcomes()].sort((a, b) => a.target - b.target), extras: matcher.extras() };
}
