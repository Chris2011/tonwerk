import { chordAt, tidyChords } from './chords';
import { originOf } from './layClips';
import type {
  AudioClip,
  AudioTrack,
  ChordEvent,
  ClipTab,
  CompPart,
  InstrumentTrack,
  Marker,
  NoteClip,
  Project,
  Section,
  TempoEvent,
} from './types';

/** What time edits need besides the project: song time of a tick, the rate of a recording, fresh ids. */
export interface TimeContext {
  ms(tick: number): number;
  rateOf(sourceId: string): number;
  newId(): string;
}

/** What lay in a time range: everything in it, its ticks counted from the range's start. */
export interface TimePiece {
  length: number;
  audio: Map<string, AudioClip[]>;
  takes: Map<string, AudioClip[]>;
  comp: Map<string, CompPart[]>;
  notes: Map<string, NoteClip[]>;
  points: Map<string, { tick: number; value: number }[][]>;
  lyrics: Map<string, { tick: number; text: string; line?: boolean }[]>;
  sections: Section[];
  markers: Marker[];
  chords: ChordEvent[];
  tempos: TempoEvent[];
}

const audioTracks = (p: Project) => p.tracks.filter((t): t is AudioTrack => t.kind === 'audio');
const instrumentTracks = (p: Project) => p.tracks.filter((t): t is InstrumentTrack => t.kind === 'instrument');
/** A track's audio clip lists: what plays, and every take. */
const clipLists = (track: AudioTrack): AudioClip[][] => [track.clips, ...(track.takes ?? []).map((take) => take.clips)];
const inside = (tick: number, start: number, end: number) => tick >= start && tick < end;
const copy = <T extends object>(item: T, by: number, key: 'tick' | 'startTick' = 'tick'): T => ({
  ...item,
  [key]: (item as Record<string, number>)[key]! + by,
});
/** A clip of notes that shares nothing with the one it is of. */
const ownNotes = ({ tab, ...clip }: NoteClip): NoteClip => ({
  ...clip,
  ...originOf(clip),
  notes: clip.notes.map((n) => ({ ...n })),
  ...(tab && { tab: JSON.parse(JSON.stringify(tab)) as ClipTab }),
});
/** In place: keeps the items `keep` says yes to (Vue's proxies must not land in the project, so no `filter`). */
function keepOnly<T>(list: T[], keep: (item: T) => boolean): void {
  for (let i = list.length - 1; i >= 0; i--) {
    if (!keep(list[i]!)) {
      list.splice(i, 1);
    }
  }
}

/** Every clip that runs over `tick` is cut in two there, and the tempo and the chord there are written down, so ranges cut cleanly. */
export function cutAt(project: Project, tick: number, c: TimeContext): void {
  for (const track of audioTracks(project)) {
    for (const clips of clipLists(track)) {
      for (const clip of [...clips]) {
        const rate = c.rateOf(clip.sourceId);
        const at = Math.round(((c.ms(tick) - c.ms(clip.startTick)) / 1000) * rate);
        if (at > 0 && at < clip.lengthSamples) {
          clips.push({
            ...clip,
            id: c.newId(),
            startTick: tick,
            offsetSamples: clip.offsetSamples + at,
            lengthSamples: clip.lengthSamples - at,
            fadeInSamples: 0,
            fadeOutSamples: Math.min(clip.fadeOutSamples, clip.lengthSamples - at),
          });
          clip.lengthSamples = at;
          clip.fadeInSamples = Math.min(clip.fadeInSamples, at);
          clip.fadeOutSamples = 0;
        }
      }
    }
  }
  for (const track of instrumentTracks(project)) {
    for (const clip of [...track.clips]) {
      const at = tick - clip.startTick;
      if (at > 0 && at < clip.lengthTicks) {
        // shortcut: both pieces are notes only; cut the tab at its bar when someone misses it
        delete clip.tab;
        track.clips.push({
          ...clip,
          id: c.newId(),
          startTick: tick,
          lengthTicks: clip.lengthTicks - at,
          notes: clip.notes.filter((n) => n.tick >= at).map((n) => copy(n, -at)),
          ...originOf(clip, at),
        });
        keepOnly(clip.notes, (n) => n.tick < at);
        clip.lengthTicks = at;
      }
    }
  }
  if (project.chords?.length && !project.chords.some((chord) => chord.tick === tick)) {
    project.chords.push({ tick, chord: chordAt(project.chords, tick) });
    project.chords.sort((a, b) => a.tick - b.tick);
  }
  if (tick > 0 && !project.tempoMap.some((t) => t.tick === tick)) {
    const sorted = [...project.tempoMap].sort((a, b) => a.tick - b.tick);
    const last = sorted.filter((t) => t.tick < tick).at(-1);
    const next = sorted.find((t) => t.tick > tick);
    // inside a ramp: the tempo it has reached here, gliding on to the next change
    const gliding = last?.ramp && next;
    const bpm = gliding
      ? last.bpm + ((next.bpm - last.bpm) * (tick - last.tick)) / (next.tick - last.tick)
      : (last?.bpm ?? sorted[0]?.bpm ?? 120);
    project.tempoMap.push(gliding ? { tick, bpm, ramp: true } : { tick, bpm });
  }
}

/** Everything that starts in [start, end), copied, its ticks from `start`. Call `cutAt` on both ends first. */
export function extract(project: Project, start: number, end: number): TimePiece {
  const from = <T extends object>(list: readonly T[], key: 'tick' | 'startTick' = 'tick') =>
    list.filter((item) => inside((item as Record<string, number>)[key]!, start, end)).map((item) => copy(item, -start, key));
  const piece: TimePiece = {
    length: end - start,
    audio: new Map(),
    takes: new Map(),
    comp: new Map(),
    notes: new Map(),
    points: new Map(),
    lyrics: new Map(),
    sections: project.sections
      .filter((s) => s.startTick >= start && s.endTick <= end)
      .map((s) => ({ ...s, startTick: s.startTick - start, endTick: s.endTick - start })),
    markers: from(project.markers),
    chords: from(project.chords ?? []),
    tempos: from(project.tempoMap),
  };
  for (const track of audioTracks(project)) {
    piece.audio.set(track.id, from(track.clips, 'startTick'));
    for (const take of track.takes ?? []) {
      piece.takes.set(take.id, from(take.clips, 'startTick'));
    }
    if (track.comp) {
      piece.comp.set(
        track.id,
        track.comp
          .filter((p) => p.startTick < end && p.endTick > start)
          .map((p) => ({ ...p, startTick: Math.max(p.startTick, start) - start, endTick: Math.min(p.endTick, end) - start })),
      );
    }
  }
  for (const track of instrumentTracks(project)) {
    piece.notes.set(track.id, from(track.clips, 'startTick').map(ownNotes));
    piece.lyrics.set(track.id, from(track.lyrics ?? []));
  }
  for (const track of project.tracks) {
    piece.points.set(
      track.id,
      (track.automation ?? []).map((lane) => from(lane.points)),
    );
  }
  return piece;
}

/** Moves every tick by `map` (the ends of ranges by `mapEnd`); what `drop` says lies in the removed time goes. */
function remap(project: Project, map: (tick: number) => number, drop: (tick: number) => boolean, mapEnd = map): void {
  const move = <T extends object>(list: T[], key: 'tick' | 'startTick' = 'tick') => {
    keepOnly(list, (item) => !drop((item as Record<string, number>)[key]!));
    for (const item of list) {
      (item as Record<string, number>)[key] = map((item as Record<string, number>)[key]!);
    }
  };
  const ranges = (list: { startTick: number; endTick: number }[]) => {
    for (const r of list) {
      [r.startTick, r.endTick] = [map(r.startTick), mapEnd(r.endTick)];
    }
    keepOnly(list, (r) => r.endTick > r.startTick);
  };
  for (const track of audioTracks(project)) {
    clipLists(track).forEach((clips) => move(clips, 'startTick'));
    if (track.comp) {
      ranges(track.comp);
    }
  }
  for (const track of instrumentTracks(project)) {
    move(track.clips, 'startTick');
    if (track.lyrics) {
      move(track.lyrics);
    }
  }
  for (const track of project.tracks) {
    track.automation?.forEach((lane) => move(lane.points));
  }
  move(project.markers);
  move(project.chords ?? []);
  move(project.keyMap);
  move(project.tempoMap);
  ranges(project.sections);
}

/** Takes [start, end) out of the song: what starts in it goes, what follows moves up. Call `cutAt` on both ends first. */
export function removeTime(project: Project, start: number, end: number): void {
  const length = end - start;
  remap(
    project,
    (t) => (t < start ? t : t < end ? start : t - length),
    (t) => inside(t, start, end),
  );
}

/** Opens `length` ticks of silence at `at`; what lies from there on moves back. Call `cutAt(at)` first. */
export function insertTime(project: Project, at: number, length: number): void {
  remap(
    project,
    (t) => (t < at ? t : t + length),
    () => false,
    // a range that ends where the silence opens stays as it is
    (t) => (t <= at ? t : t + length),
  );
}

/** Puts a piece in the silence opened at `at` (`insertTime` with its length); a copy gives its parts and markers new ids. */
export function place(project: Project, piece: TimePiece, at: number, c: TimeContext, copied = true): void {
  const id = (old: string) => (copied ? c.newId() : old);
  for (const track of audioTracks(project)) {
    track.clips.push(...(piece.audio.get(track.id) ?? []).map((clip) => ({ ...copy(clip, at, 'startTick'), id: c.newId() })));
    for (const take of track.takes ?? []) {
      take.clips.push(...(piece.takes.get(take.id) ?? []).map((clip) => ({ ...copy(clip, at, 'startTick'), id: c.newId() })));
    }
    const parts = piece.comp.get(track.id);
    if (track.comp && parts) {
      track.comp.push(...parts.map((p) => ({ ...p, startTick: p.startTick + at, endTick: p.endTick + at })));
      track.comp.sort((a, b) => a.startTick - b.startTick);
    }
  }
  for (const track of instrumentTracks(project)) {
    track.clips.push(...(piece.notes.get(track.id) ?? []).map((clip) => ({ ...ownNotes(copy(clip, at, 'startTick')), id: c.newId() })));
    const lyrics = piece.lyrics.get(track.id) ?? [];
    if (lyrics.length) {
      (track.lyrics ??= []).push(...lyrics.map((l) => copy(l, at)));
      track.lyrics.sort((a, b) => a.tick - b.tick);
    }
  }
  for (const track of project.tracks) {
    piece.points.get(track.id)?.forEach((points, i) => {
      const lane = track.automation?.[i];
      if (lane) {
        lane.points.push(...points.map((p) => copy(p, at)));
        lane.points.sort((a, b) => a.tick - b.tick);
      }
    });
  }
  project.sections.push(...piece.sections.map((s) => ({ ...s, id: id(s.id), startTick: s.startTick + at, endTick: s.endTick + at })));
  project.sections.sort((a, b) => a.startTick - b.startTick);
  project.markers.push(...piece.markers.map((m) => ({ ...copy(m, at), id: id(m.id) })));
  project.chords?.push(...piece.chords.map((chord) => copy(chord, at)));
  project.chords?.sort((a, b) => a.tick - b.tick);
  keepOnly(project.tempoMap, (t) => !piece.tempos.some((p) => p.tick + at === t.tick));
  project.tempoMap.push(...piece.tempos.map((t) => copy(t, at)));
  project.tempoMap.sort((a, b) => a.tick - b.tick);
}

/** Tempo and chord changes that change nothing go. */
export function tidyMaps(project: Project): void {
  project.chords?.splice(0, project.chords.length, ...tidyChords(project.chords));
  project.tempoMap.sort((a, b) => a.tick - b.tick);
  keepOnly(project.tempoMap, (t) => {
    const i = project.tempoMap.indexOf(t);
    const before = project.tempoMap[i - 1];
    // the same tempo again changes nothing – unless a ramp leads to it or from it
    return i === 0 || before!.bpm !== t.bpm || !!before!.ramp || !!t.ramp;
  });
}
