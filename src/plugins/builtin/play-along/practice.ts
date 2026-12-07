import { LEVELS, ORIGINAL, type Level } from './engine/arrangement';

/** Speed of a run as a factor: 25–100 % in steps of 5 %. alphaTab changes the tempo of the backing, never its pitch. */
export const SPEED = { min: 0.25, max: 1, step: 0.05 } as const;

/** The practice tools of one song; kept per song. */
export interface Practice {
  /** Arrangement level of the played part: 1 the easiest … 5 as written. */
  level: Level;
  speed: number;
  /** Bars played over and over (zero-based, `to` included) while `on`. */
  loop: { on: boolean; from: number; to: number };
  /** A bar of clicks before the backing starts. */
  countIn: boolean;
  /** Clicks on every beat while the backing plays. */
  metronome: boolean;
  /** The song stands still at every note until it is played; without the backing. */
  wait: boolean;
}
export const DEFAULT_PRACTICE: Practice = {
  level: ORIGINAL,
  speed: 1,
  loop: { on: false, from: 0, to: 0 },
  countIn: false,
  metronome: false,
  wait: false,
};

const bar = (value: unknown) => (Number.isInteger(value) && (value as number) >= 0 ? (value as number) : 0);

/** A stored value made safe: unknown or out-of-range fields fall back, the speed snaps to its steps. */
export function checkedPractice(stored: Partial<Practice> | undefined): Practice {
  const speed = Number(stored?.speed);
  const snapped = Math.round(Math.round(speed / SPEED.step) * SPEED.step * 100) / 100;
  const from = bar(stored?.loop?.from);
  return {
    level: LEVELS.find((level) => level === stored?.level) ?? ORIGINAL,
    speed: Number.isFinite(speed) ? Math.min(SPEED.max, Math.max(SPEED.min, snapped)) : DEFAULT_PRACTICE.speed,
    loop: { on: stored?.loop?.on === true, from, to: Math.max(from, bar(stored?.loop?.to)) },
    countIn: stored?.countIn === true,
    metronome: stored?.metronome === true,
    wait: stored?.wait === true,
  };
}

/** "Practise these bars" makes the song this much slower (never below SPEED.min). */
export const PRACTISE_SLOWER = 0.25;

/**
 * The practice tools for "practise these bars" after a run: loop the bar with the most mistakes and the next one (the
 * last bar alone at the end of the song), slower – the other tools stay as they were.
 */
export function practiseBars(practice: Practice, worstBar: number, bars: number): Practice {
  const from = Math.max(0, Math.min(worstBar, bars - 1));
  const speed = Math.max(SPEED.min, Math.round((practice.speed - PRACTISE_SLOWER) * 100) / 100);
  return { ...practice, speed, loop: { on: true, from, to: Math.min(from + 1, bars - 1) } };
}
