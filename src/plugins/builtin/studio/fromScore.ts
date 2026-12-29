import { playedTab, timelineOf, type Project, type Track } from '@/plugin-api';

type TabTrack = Extract<Track, { kind: 'tab' }>;

/** A song read from a score as the studio plays it: tabs become notes that know their strings, chord sheets have nothing to play. */
export function fromScore(project: Project): Project {
  const tracks = project.tracks.filter((t) => t.kind !== 'chords').map((t) => (t.kind === 'tab' ? played(t, project) : t));
  return { ...project, tracks };
}

function played({ kind: _kind, instrument, tuning, capo, sound, measures, ...base }: TabTrack, project: Project): Track {
  const tab = { instrument, tuning, capo, measures };
  const clip = { id: crypto.randomUUID(), startTick: 0, tab, ...playedTab(tab, timelineOf(project), 0, project.ppq) };
  return { ...base, kind: 'instrument', instrument: sound, clips: clip.notes.length ? [clip] : [] };
}
