import { tabBeatTicks, timelineOf, type Articulation, type Note, type Project, type Track } from '@/plugin-api';

type TabTrack = Extract<Track, { kind: 'tab' }>;
type Technique = NonNullable<TabTrack['measures'][number]['beats'][number]['notes'][number]['techniques']>[number]['type'];

/** Tabs do not say how hard a note is played. */
const VELOCITY = 92;
const HOW: Partial<Record<Technique, Articulation>> = { hammer: 'legato', pull: 'legato', slide: 'legato', palmMute: 'staccato' };

/** A song read from a score as the studio plays it: tabs become notes, chord sheets have nothing to play. */
export function fromScore(project: Project): Project {
  const tracks = project.tracks.filter((t) => t.kind !== 'chords').map((t) => (t.kind === 'tab' ? played(t, project) : t));
  return { ...project, tracks };
}

/** The notes of a tab as an instrument track: ties lengthen, dead notes are silent, bends stay on their fret. */
function played({ kind: _kind, instrument: _family, tuning, capo, sound, measures, ...base }: TabTrack, project: Project): Track {
  const timeline = timelineOf(project);
  const notes: Note[] = [];
  /** The last note on each string, for ties. */
  const last = new Map<number, Note>();
  measures.forEach(({ beats }, bar) => {
    const start = timeline.barStart(bar);
    const length = timeline.barStart(bar + 1) - start;
    const written = beats.reduce((sum, beat) => sum + tabBeatTicks(beat, project.ppq), 0);
    // shortcut: readers that drop tuplets write bars too long; squeezed in, right for whole bars of them – until they keep them
    const squeeze = written > length ? length / written : 1;
    let at = start;
    for (const beat of beats) {
      const end = at + tabBeatTicks(beat, project.ppq) * squeeze;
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
  });
  const clip = { id: crypto.randomUUID(), startTick: 0, lengthTicks: timeline.barStart(measures.length), notes };
  return { ...base, kind: 'instrument', instrument: sound, clips: notes.length ? [clip] : [] };
}
