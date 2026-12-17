import type { AutomationLane, AutomationTarget, SmartControl } from './types';

type Points = readonly { readonly tick: number; readonly value: number }[];

/** Where a lane's values lie: volume in dB (its lowest is "off"), pan from left to right. */
export const AUTOMATION_RANGE: Record<'volume' | 'pan', readonly [number, number]> = { volume: [-60, 6], pan: [-1, 1] };

/** The id of a smart control's line, or undefined for anything else. */
export function controlTarget(target: AutomationTarget): string | undefined {
  return /^control:([^:]+)$/.exec(target)?.[1];
}

/**
 * What a line moves in the end, and how its value becomes theirs: itself, or – for a smart control (0 … 1) – each of
 * the control's targets between its two ends.
 */
export function reach(
  target: AutomationTarget,
  controls: readonly SmartControl[] | undefined,
): { target: SmartControl['maps'][number]['target']; scale(value: number): number }[] {
  const id = controlTarget(target);
  if (!id) {
    return [{ target: target as SmartControl['maps'][number]['target'], scale: (value) => value }];
  }
  return (controls?.find((c) => c.id === id)?.maps ?? []).map(({ target: to, from, to: end }) => ({
    target: to,
    scale: (value) => from + (end - from) * value,
  }));
}

/** The slot and knob of an effect's line, or undefined for volume and pan. */
export function insertTarget(target: AutomationTarget): { slot: string; knob: string } | undefined {
  const match = /^insert:([^:]+):([^:]+)$/.exec(target);
  return match ? { slot: match[1]!, knob: match[2]! } : undefined;
}

/** The value of a line at a tick: straight between points, held before the first and after the last. */
export function valueAt(points: Points, tick: number): number {
  if (!points.length) {
    return 0;
  }
  if (tick <= points[0]!.tick) {
    return points[0]!.value;
  }
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1]!, points[i]!];
    if (tick <= b.tick) {
      return b.tick === a.tick ? b.value : a.value + ((b.value - a.value) * (tick - a.tick)) / (b.tick - a.tick);
    }
  }
  return points.at(-1)!.value;
}

/** The lanes that move something: with points. */
export const activeLanes = (lanes: readonly AutomationLane[] | undefined): readonly AutomationLane[] =>
  (lanes ?? []).filter((lane) => lane.points.length);

/**
 * Where the line of a lane is between two seconds of the song, as values to ramp to: at `from`, at every point between,
 * and at `to`. `step` (seconds) adds values in between – a straight line in dB is a curve in gain.
 */
export function automationEvents(
  points: Points,
  ticksAt: { secondsAt(tick: number): number; tickAt(seconds: number): number },
  from: number,
  to: number,
  step?: number,
): { at: number; value: number }[] {
  const times = new Set([from, to]);
  for (const p of points) {
    const at = ticksAt.secondsAt(p.tick);
    if (at > from && at < to) {
      times.add(at);
    }
  }
  if (step) {
    for (let at = from + step; at < to; at += step) {
      times.add(at);
    }
  }
  return [...times].sort((a, b) => a - b).map((at) => ({ at, value: valueAt(points, ticksAt.tickAt(at)) }));
}
