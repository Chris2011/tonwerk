import type { DeepReadonly } from 'vue';
import type { ClipOrigin, NoteClip } from './types';

/** A clip of notes as `noteClip.setAll` takes it: a new one has no id yet. */
export type ClipToLay = Omit<DeepReadonly<NoteClip>, 'id'> & { id?: string };

/** What made a clip, for a copy of it that begins `skip` ticks later – free of Vue's proxies, which undo cannot clone. */
export const originOf = ({ made }: Pick<ClipToLay, 'made'>, skip = 0): { made?: ClipOrigin } =>
  made ? { made: { by: made.by, how: { ...made.how }, ...((made.skip || skip) && { skip: (made.skip ?? 0) + skip }) } } : {};

/** What is left of a clip between two ticks of the song, if anything. */
export function cutClip(clip: ClipToLay, from: number, to: number): ClipToLay[] {
  const start = Math.max(from, clip.startTick);
  const end = Math.min(to, clip.startTick + clip.lengthTicks);
  if (end <= start) {
    return [];
  }
  const [skip, lengthTicks] = [start - clip.startTick, end - start];
  if (!skip && lengthTicks === clip.lengthTicks) {
    return [clip];
  }
  const notes = clip.notes
    .filter((n) => n.tick >= skip && n.tick < skip + lengthTicks)
    .map((n) => ({ ...n, tick: n.tick - skip, durationTicks: Math.min(n.durationTicks, skip + lengthTicks - n.tick) }));
  // a piece of a tab is notes: a bar may be cut in two
  const { id, made: _made, tab: _tab, ...rest } = clip;
  return [
    {
      ...rest,
      // the first piece stays the clip it was; the other knows where in its phrase it begins
      ...(!skip && id !== undefined && { id }),
      ...originOf(clip, skip),
      startTick: start,
      lengthTicks,
      notes,
    },
  ];
}

/**
 * The clips of a track with `fresh` ones laid from `start` to `end`. What a plugin made there itself (`ours`) gives way;
 * undefined when something else lies there – notes someone played or changed.
 */
export function layClips(
  clips: readonly ClipToLay[],
  fresh: readonly ClipToLay[],
  start: number,
  end: number,
  ours: (clip: ClipToLay) => boolean,
): ClipToLay[] | undefined {
  if (clips.some((c) => !ours(c) && c.startTick < end && c.startTick + c.lengthTicks > start)) {
    return undefined;
  }
  const kept = clips.flatMap((c) => (ours(c) ? [...cutClip(c, 0, start), ...cutClip(c, end, Infinity)] : [c]));
  return [...kept, ...fresh].sort((a, b) => a.startTick - b.startTick);
}
