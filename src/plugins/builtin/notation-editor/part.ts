import { AppError, asTabTrack, syllablesOf, timelineOf, type PluginContext, type Project } from '@/plugin-api';

export type ReadonlyProject = ReturnType<PluginContext['project']['get']>;
type InstrumentTrack = Extract<Project['tracks'][number], { kind: 'instrument' }>;

/** The end of the bar a tick is the end of. */
export function barOfEnd(project: ReadonlyProject | Project, tick: number): number {
  const timeline = timelineOf(project);
  return timeline.barStart(timeline.bar(tick - 1) + 1);
}

/** The changes from `from` to `to`, moved to begin at 0, with the one that counts at the start. */
function cut<E extends object>(all: readonly E[], key: 'tick' | 'bar', from: number, to: number): E[] {
  const at = (e: E) => (e as Record<string, number>)[key]!;
  const sorted = [...all].sort((a, b) => at(a) - at(b));
  const before = sorted.filter((e) => at(e) <= from).at(-1) ?? sorted[0];
  const later = sorted.filter((e) => at(e) > from && at(e) < to);
  return [...(before ? [{ ...before, [key]: 0 }] : []), ...later.map((e) => ({ ...e, [key]: at(e) - from }))];
}

/** One clip as a song of its own, from the bar line it begins in: a tab if it is one, without words if it is one. */
export function partOf(project: ReadonlyProject, clipId: string) {
  const found = project.tracks.find((t) => t.kind === 'instrument' && t.clips.some((c) => c.id === clipId));
  if (found?.kind !== 'instrument') {
    throw new AppError('clip.notFound', 'Clip not found', { id: clipId });
  }
  const { noteEffects: _effects, lyrics = [], ...track } = JSON.parse(JSON.stringify(found)) as InstrumentTrack;
  const clip = track.clips.find((c) => c.id === clipId)!;
  const timeline = timelineOf(project);
  const first = timeline.bar(clip.startTick);
  const origin = timeline.barStart(first);
  const end = barOfEnd(project, clip.startTick + clip.lengthTicks);
  const offset = clip.startTick - origin;
  const song = {
    ...(project as Project),
    tempoMap: cut(project.tempoMap, 'tick', origin, end),
    meterMap: cut(project.meterMap, 'bar', first, timeline.bar(end - 1) + 1),
    keyMap: cut(project.keyMap, 'tick', origin, end),
    chords: [],
  };
  // what lies past the end of a clip is not heard
  const notes = clip.notes.filter((n) => n.tick < clip.lengthTicks).map((n) => ({ ...n, tick: n.tick + offset }));
  const part = { ...track, clips: [{ ...clip, startTick: 0, lengthTicks: end - origin, notes }] };
  const words = syllablesOf(lyrics.filter((l) => l.tick >= clip.startTick && l.tick < clip.startTick + clip.lengthTicks));
  const sung = { ...part, ...(words.length && { lyrics: words.map((l) => ({ ...l, tick: l.tick - origin })) }) };
  song.tracks = [asTabTrack(part, song) ?? sung];
  return { song: song as Project, track: found, clip, first, origin, end };
}
