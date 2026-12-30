import type { DeepReadonly } from 'vue';
import { tabBeatTicks } from './tabBeat';
import { timelineOf, type Timeline } from './timeline';
import type { Articulation, ClipTab, InstrumentTrack, Note, NoteClip, Project, TabBeat, TabMeasure, TabTechnique, TabTrack } from './types';

type Technique = TabTechnique['type'];

/** Tabs do not say how hard a note is played. */
const VELOCITY = 92;
const HOW: Partial<Record<Technique, Articulation>> = { hammer: 'legato', pull: 'legato', slide: 'legato', palmMute: 'staccato' };

/**
 * What a tab sounds like, as a clip that begins with the bar `first`: ties lengthen, dead notes are silent, bends stay
 * on their fret.
 */
export function playedTab(
  { tuning, capo, measures }: DeepReadonly<ClipTab>,
  timeline: Timeline,
  first: number,
  ppq: number,
): Pick<NoteClip, 'notes' | 'lengthTicks'> {
  const from = timeline.barStart(first);
  const notes: Note[] = [];
  const voice = (of: (measure: DeepReadonly<TabMeasure>) => DeepReadonly<TabBeat[]> | undefined) => {
    /** The last note on each string, for ties. */
    const last = new Map<number, Note>();
    measures.forEach((measure, i) => bar(of(measure) ?? [], i, last));
  };
  const bar = (beats: DeepReadonly<TabBeat[]>, i: number, last: Map<number, Note>) => {
    const start = timeline.barStart(first + i) - from;
    const length = timeline.barStart(first + i + 1) - from - start;
    const written = beats.reduce((sum, beat) => sum + tabBeatTicks(beat, ppq), 0);
    // shortcut: readers that drop tuplets write bars too long; squeezed in, right for whole bars of them – until they keep them
    const squeeze = written > length ? length / written : 1;
    let at = start;
    for (const beat of beats) {
      const end = at + tabBeatTicks(beat, ppq) * squeeze;
      const [tick, until] = [Math.round(at), Math.round(end)];
      for (const { string, fret, techniques = [] } of beat.rest ? [] : beat.notes) {
        const has = (type: Technique) => techniques.some((t) => t.type === type);
        const before = last.get(string);
        if (has('tie') && before) {
          before.durationTicks = until - before.tick;
        } else if (!has('dead')) {
          const articulation = techniques.map((t) => HOW[t.type]).find(Boolean);
          const pitch = tuning[string]! + capo + fret;
          const note: Note = { tick, durationTicks: until - tick, pitch, velocity: VELOCITY, ...(articulation && { articulation }) };
          notes.push(note);
          last.set(string, note);
        }
      }
      at = end;
    }
  };
  voice((m) => m.beats);
  voice((m) => m.second);
  return { notes, lengthTicks: timeline.barStart(first + measures.length) - from };
}

const said = (notes: readonly DeepReadonly<Note>[]) =>
  notes
    .map((n) => `${n.tick} ${n.durationTicks} ${n.pitch} ${n.articulation ?? ''}`)
    .sort()
    .join();

/**
 * The tab of a clip and the bar it begins with – as long as it says what the notes say. Notes changed elsewhere (piano
 * roll, a cut, another meter) win: then there is none.
 */
export function tabOf(
  clip: DeepReadonly<NoteClip>,
  timeline: Timeline,
  ppq: number,
): { tab: DeepReadonly<ClipTab>; first: number } | undefined {
  const first = timeline.bar(clip.startTick);
  if (!clip.tab || timeline.barStart(first) !== clip.startTick) {
    return undefined;
  }
  return said(playedTab(clip.tab, timeline, first, ppq).notes) === said(clip.notes) ? { tab: clip.tab, first } : undefined;
}

/** An instrument track as a tab track, when all its clips are tabs of the same strings. */
export function asTabTrack(track: InstrumentTrack, project: Project, timeline = timelineOf(project)): TabTrack | undefined {
  const tabs = track.clips.map((clip) => tabOf(clip, timeline, project.ppq));
  const strings = tabs[0]?.tab;
  const same = tabs.every((t) => t && t.tab.capo === strings!.capo && t.tab.tuning.join() === strings!.tuning.join());
  if (!strings || !same) {
    return undefined;
  }
  const { kind: _kind, instrument: sound, clips: _clips, noteEffects: _effects, lyrics: _lyrics, ...base } = track;
  const measures: TabTrack['measures'] = [];
  for (const { tab, first } of tabs as { tab: ClipTab; first: number }[]) {
    tab.measures.forEach((measure, i) => (measures[first + i] = measure));
  }
  return {
    ...base,
    kind: 'tab',
    instrument: strings.instrument,
    tuning: [...strings.tuning],
    capo: strings.capo,
    sound,
    // bars between the clips are empty
    measures: Array.from(measures, (measure) => measure ?? { beats: [] }),
  };
}

/** A song for a score: tracks written as tab are tabs again – unless they have words, which a tab cannot keep. */
export function withTabs(project: Project): Project {
  const timeline = timelineOf(project);
  return {
    ...project,
    tracks: project.tracks.map((t) => (t.kind === 'instrument' && !t.lyrics?.length && asTabTrack(t, project, timeline)) || t),
  };
}
