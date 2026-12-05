import { shallowReactive } from 'vue';
import { createMatcher, HIT_WINDOWS, type MatchOptions, type Outcome } from './engine/match';
import { summarize, type RunSummary } from './engine/score';
import type { Target } from './engine/targets';
import type { PlayedInput } from './adapters';

/** Turns page time (`performance.now()`, ms) into song time (ADR-005). Whatever plays the song implements it. */
export interface SongClock {
  songTime(pageMs: number): number;
}

/**
 * The song clock for a run without a backing: song time runs on the page clock from `from` at `rate` (1 = as written)
 * while started, and stands still while paused.
 */
export function pageClock(from: number, rate = 1) {
  let songAt = from;
  /** Page time it was started at; undefined while paused. */
  let pageAt: number | undefined;
  const songTime = (pageMs: number) => (pageAt === undefined ? songAt : songAt + (pageMs - pageAt) * rate);
  return {
    songTime,
    start(pageMs: number) {
      pageAt ??= pageMs;
    },
    pause(pageMs: number) {
      songAt = songTime(pageMs);
      pageAt = undefined;
    },
    running: () => pageAt !== undefined,
  };
}
export type PageClock = ReturnType<typeof pageClock>;

/**
 * The song clock of the wait mode: the page clock from `from` at `rate`, standing still at the time of the next target
 * still to play (`next`) until it is played – then it goes on from there.
 */
export function waitingClock(from: number, rate: number, next: () => number | undefined) {
  let songAt = from;
  let pageAt: number | undefined;
  /** Where it stands and since when (page time): whatever is played from then on is played right at the note. */
  let held: { song: number; page: number } | undefined;
  /** The latest page time asked about: the note was played by then. */
  let latest = -Infinity;
  return {
    songTime(pageMs: number): number {
      if (pageAt === undefined) {
        return songAt;
      }
      const due = next();
      if (held && held.song !== due) {
        // played: on from the note, not from where the page clock got to meanwhile
        songAt = held.song;
        pageAt = Math.max(latest, held.page);
        held = undefined;
      }
      latest = Math.max(latest, pageMs);
      const at = songAt + (pageMs - pageAt) * rate;
      if (held) {
        // a microphone reports late: a note played while it waited still counts as at the note
        return pageMs >= held.page ? held.song : at;
      }
      if (due !== undefined && due >= songAt && at >= due) {
        held = { song: due, page: pageAt + (due - songAt) / rate };
        return due;
      }
      return at;
    },
    start(pageMs: number) {
      pageAt ??= pageMs;
    },
  };
}

/** A position report this close to where the clock already is changes nothing – so the notes do not jitter. */
const SYNC_TOLERANCE_MS = 40;

/**
 * The song clock of a run with a backing (ADR-005): a lead-in of `leadMs` on the page clock, held at `from` until the
 * backing reports where it is; from then on song time follows those reports, interpolated with the page clock between
 * them. A count-in of `countInMs` (song time) starts the backing that much earlier – it says nothing while it counts.
 */
export function backingClock(leadMs: number, rate = 1, from = 0, countInMs = 0) {
  const lead = pageClock(from - leadMs, rate);
  let anchor: { song: number; page: number } | undefined;
  const songTime = (pageMs: number) => (anchor ? anchor.song + (pageMs - anchor.page) * rate : Math.min(lead.songTime(pageMs), from));
  return {
    songTime,
    start: lead.start,
    /** True once the lead-in is over: time to start the backing. */
    due: (pageMs: number) => lead.songTime(pageMs) >= from - countInMs,
    /** The backing is at song time `songMs` at page time `pageMs`. */
    sync(songMs: number, pageMs: number) {
      // alphaTab reports the song's start once as it starts – before `from`, and before a count-in is over
      if (songMs < from - SYNC_TOLERANCE_MS || lead.songTime(pageMs) < from - SYNC_TOLERANCE_MS) {
        return;
      }
      if (!anchor || Math.abs(songTime(pageMs) - songMs) > SYNC_TOLERANCE_MS) {
        anchor = { song: songMs, page: pageMs };
      }
    },
  };
}

/**
 * One run through a track: played input (page clock, delay already off) goes through the song clock to the matcher;
 * `tick` ends the targets whose window has passed. Outcomes by target, reactive, for the view.
 */
export function createRun(targets: readonly Target[], options: MatchOptions, clock: SongClock) {
  const matcher = createMatcher(targets, options);
  const outcomes = shallowReactive(new Map<number, Outcome>());
  const keep = (outcome: Outcome | undefined) => outcome && outcomes.set(outcome.target, outcome);
  const last = targets.at(-1);
  /** Song time after which nothing is left to judge. */
  const end = last ? last.time + last.duration + HIT_WINDOWS[options.difficulty] * (options.rate ?? 1) : 0;
  return {
    outcomes,
    input(played: PlayedInput) {
      const time = clock.songTime(played.time);
      matcher.advance(time).forEach(keep);
      keep(matcher.play({ ...played, time }));
    },
    /** Ends what has passed by page time `pageMs`; true once the run is over. */
    tick(pageMs: number): boolean {
      const now = clock.songTime(pageMs);
      matcher.advance(now).forEach(keep);
      return now > end;
    },
    summary: () => summarize(targets, matcher.outcomes()),
    /** Song time of the next target still to play (the wait mode holds the song there). */
    waitingFor: () => matcher.waitingFor()?.time,
    /** Ends every target still open (a loop pass is over) and returns the summary. */
    finish(): RunSummary {
      matcher.advance(Infinity).forEach(keep);
      return summarize(targets, matcher.outcomes());
    },
  };
}
export type Run = ReturnType<typeof createRun>;
