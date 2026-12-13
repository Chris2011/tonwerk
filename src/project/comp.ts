import type { AudioClip, CompPart, Take } from './types';

/** Crossfade where two parts of a comp meet, unless the track says otherwise: short enough to keep the timing. */
export const COMP_FADE_MS = 20;

/** Song time of the timeline, in both directions. */
interface Clock {
  ms(tick: number): number;
  tick(ms: number): number;
}

/** The comp after taking `part` from its take: what lay there is cut away, touching parts of one take join. */
export function paint(comp: readonly CompPart[], part: CompPart): CompPart[] {
  const kept: CompPart[] = [];
  for (const p of comp) {
    if (p.endTick <= part.startTick || p.startTick >= part.endTick) {
      kept.push({ ...p });
      continue;
    }
    if (p.startTick < part.startTick) {
      kept.push({ ...p, endTick: part.startTick });
    }
    if (p.endTick > part.endTick) {
      kept.push({ ...p, startTick: part.endTick });
    }
  }
  kept.push({ ...part });
  kept.sort((a, b) => a.startTick - b.startTick);
  return kept.reduce<CompPart[]>((joined, p) => {
    const last = joined.at(-1);
    if (last && last.takeId === p.takeId && last.endTick >= p.startTick) {
      last.endTick = Math.max(last.endTick, p.endTick);
    } else {
      joined.push(p);
    }
    return joined;
  }, []);
}

/**
 * The clips a comp plays: of each part the audio of its take in that time. Where two parts touch, each reaches half
 * a crossfade over the edge and fades there, so one take fades out while the next fades in.
 */
export function compClips(
  takes: readonly Take[],
  comp: readonly CompPart[],
  fadeMs: number,
  clock: Clock,
  rateOf: (sourceId: string) => number,
  newId: () => string,
): AudioClip[] {
  const half = fadeMs / 2;
  const clips: AudioClip[] = [];
  comp.forEach((part, i) => {
    const take = takes.find((t) => t.id === part.takeId);
    const joinsBefore = comp[i - 1]?.endTick === part.startTick;
    const joinsAfter = comp[i + 1]?.startTick === part.endTick;
    const from = clock.ms(part.startTick) - (joinsBefore ? half : 0);
    const to = clock.ms(part.endTick) + (joinsAfter ? half : 0);
    for (const clip of take?.clips ?? []) {
      const rate = rateOf(clip.sourceId);
      const samples = (ms: number) => Math.round((ms / 1000) * rate);
      const start = clock.ms(clip.startTick);
      const end = start + (clip.lengthSamples / rate) * 1000;
      const a = Math.max(from, start);
      const b = Math.min(to, end);
      if (b <= a) {
        continue;
      }
      const length = samples(b - a);
      const fade = samples(fadeMs);
      const edgeFade = (atClipEdge: boolean, joins: boolean, own: number) => Math.min(length, joins ? fade : atClipEdge ? own : 0);
      clips.push({
        id: newId(),
        sourceId: clip.sourceId,
        startTick: clock.tick(a),
        offsetSamples: clip.offsetSamples + samples(a - start),
        lengthSamples: length,
        gainDb: clip.gainDb,
        fadeInSamples: edgeFade(a === start, joinsBefore && a === from, clip.fadeInSamples),
        fadeOutSamples: edgeFade(b === end, joinsAfter && b === to, clip.fadeOutSamples),
      });
    }
  });
  return clips;
}
