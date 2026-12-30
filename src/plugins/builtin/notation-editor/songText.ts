import { tabOf, timelineOf, type ClipTab, type Note, type Project, type SongFormat } from '@/plugin-api';
import { barOfEnd, partOf, type ReadonlyProject } from './part';

type Track = Project['tracks'][number];
type Maps = Pick<Project, 'tempoMap' | 'meterMap' | 'keyMap'>;

/** How far a note may be from where it is written: a sixteenth. */
const NEAR = 240;

/** What a text changes in the song, as the commands take it; nothing where it says the same. */
export interface Change {
  title?: string;
  maps?: Partial<Maps>;
  notes?: { notes: Note[]; lengthTicks: number };
  tab?: ClipTab;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const encode = (text: string) => new TextEncoder().encode(text).buffer as ArrayBuffer;
/** The part a text is about: the first that has something in it. */
const lead = (song: Project): Track | undefined => song.tracks.find((t) => t.kind === 'instrument' || t.kind === 'tab');
const notesOf = (track?: Track): Note[] =>
  track?.kind === 'instrument' ? track.clips.flatMap((c) => c.notes.map((n) => ({ ...n, tick: n.tick + c.startTick }))) : [];
const said = (n: Note) => [n.tick, n.durationTicks, n.pitch, n.velocity, n.articulation, n.hand].join(' ');

/** A clip as text. */
export async function writeText(project: ReadonlyProject, clipId: string, format: SongFormat): Promise<string> {
  const { data } = await format.write!(partOf(project, clipId).song);
  const text = await data.text();
  return format.text!.tidy?.(text) ?? text;
}
/** A text as a song; one without a title has that of `project`. */
export async function readText(project: ReadonlyProject, text: string, format: SongFormat): Promise<Project> {
  const name = `${project.title}.${format.extensions[0]}`;
  const song = await format.read!({ name, type: '', data: encode(text) });
  return song.title === name ? { ...song, title: project.title } : song;
}

/**
 * What `next` changes in a clip whose own text reads as `before`. Only what differs is taken over, so notes played freely
 * keep their timing, and what a text cannot say stays.
 */
export function changeOf(project: ReadonlyProject, clipId: string, before: Project, next: Project): Change {
  const { clip, first, origin, end } = partOf(project, clipId);
  const change: Change = {};
  if (next.title !== before.title) {
    change.title = next.title;
  }
  // the song outside the part keeps its own
  const placed = <E extends object>(all: readonly E[], given: readonly E[], at: (e: E) => number, move: (e: E) => E, until: number) => {
    const from = given.map(move);
    return [...all.filter((e) => at(e) < at(from[0]!)), ...from, ...all.filter((e) => at(e) >= until)];
  };
  const maps: Partial<Maps> = {};
  const lastBar = timelineOf(project).bar(end - 1) + 1;
  if (!same(before.tempoMap, next.tempoMap)) {
    maps.tempoMap = placed(
      project.tempoMap,
      next.tempoMap,
      (e) => e.tick,
      (e) => ({ ...e, tick: e.tick + origin }),
      end,
    );
  }
  if (!same(before.meterMap, next.meterMap)) {
    maps.meterMap = placed(
      project.meterMap,
      next.meterMap,
      (e) => e.bar,
      (e) => ({ ...e, bar: e.bar + first }),
      lastBar,
    );
  }
  if (!same(before.keyMap, next.keyMap)) {
    maps.keyMap = placed(
      project.keyMap,
      next.keyMap,
      (e) => e.tick,
      (e) => ({ ...e, tick: e.tick + origin }),
      end,
    );
  }
  if (Object.keys(maps).length) {
    change.maps = maps;
  }

  const [was, is] = [lead(before), lead(next)];
  if (is?.kind === 'tab') {
    const known = tabOf(clip, timelineOf(project), project.ppq)?.tab;
    const old = was?.kind === 'tab' ? was : undefined;
    if (!old || !same([old.measures, old.tuning, old.capo], [is.measures, is.tuning, is.capo])) {
      const strings = known && known.tuning.length === is.tuning.length ? known.instrument : is.instrument;
      const kept = known && old && same(old.tuning, is.tuning) ? known.measures : [];
      change.tab = JSON.parse(
        JSON.stringify({
          instrument: strings,
          tuning: is.tuning,
          capo: is.capo,
          measures: is.measures.map((m, i) => (kept[i] && same(m, old?.measures[i]) ? kept[i] : m)),
        }),
      ) as ClipTab;
    }
    return change;
  }
  const [read, written] = [notesOf(was), notesOf(is)];
  if (same(read.map(said), written.map(said)) && was?.kind === is?.kind) {
    return change;
  }
  const offset = clip.startTick - origin;
  // each note of the song by what its text says
  const free = clip.notes.map((n) => ({ ...n }));
  const own = new Map<string, Note>();
  for (const n of read) {
    const far = (o: Note) => (o.pitch === n.pitch ? Math.abs(o.tick + offset - n.tick) : Infinity);
    const nearest = free.reduce<Note | undefined>((best, o) => (far(o) < (best ? far(best) : NEAR + 1) ? o : best), undefined);
    if (nearest) {
      free.splice(free.indexOf(nearest), 1);
      own.set(said(n), nearest);
    }
  }
  const notes = written.map((n) => own.get(said(n)) ?? { ...n, tick: Math.max(0, n.tick - offset) });
  const stop = (song: Note[]) => Math.max(1, ...song.map((n) => n.tick + n.durationTicks));
  const lengthTicks = stop(read) === stop(written) ? clip.lengthTicks : barOfEnd(next, stop(written)) - offset;
  change.notes = { notes, lengthTicks };
  return change;
}
