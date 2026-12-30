import type { model } from '@coderline/alphatab';
import { asTabTrack, DRUM_NAMES, DYNAMICS, PPQ, tabBeatTicks, timelineOf, wholeBar, type Project } from '@/plugin-api';
import { noteName, STRINGS, TECHNIQUES, timeOf } from './names';

type Track<K> = Extract<Project['tracks'][number], { kind: K }>;
type TabBeat = Track<'tab'>['measures'][number]['beats'][number];

/** Notes that begin together, without their length: that is written only where it changes. */
interface Cell {
  at: number;
  ticks: number;
  /** What stands before it: loudness, a chord symbol. */
  before: string[];
  core: string;
  length: string;
  signs: string;
  words?: (string | undefined)[];
}
interface Voice {
  label: string;
  bars: Cell[][];
}

const BARS_A_LINE = 4;
const NAMES = new Map(Object.entries(DRUM_NAMES).map(([name, pitch]) => [pitch, name]));
const LETTERS = new Map(Object.entries(TECHNIQUES).map(([letter, type]) => [type as string, letter]));

const drumName = (pitch: number) => NAMES.get(pitch) ?? `#${pitch}`;
/** Middle C is `c`, the one above it `c'`, the one below `c,`. */
const pitchName = (pitch: number, flats: boolean) => {
  const up = Math.floor(pitch / 12) - 5;
  return noteName(pitch, flats) + (up > 0 ? "'" : ',').repeat(Math.abs(up));
};
const stringName = (pitch: number) => noteName(pitch, false).toUpperCase() + (Math.floor(pitch / 12) - 1);
const lengthOf = (duration: number, dots: number, tuplet?: readonly [number, number]) => {
  const [notes, time] = tuplet ?? [];
  const count = !notes ? '' : notes === 3 && time === 2 ? 't' : `t${notes}${time === timeOf(notes) ? '' : `:${time}`}`;
  return `${duration}${'.'.repeat(dots)}${count}`;
};
const chordOf = (notes: string[]) => (notes.length > 1 ? `(${notes.join(' ')})` : (notes[0] ?? 'r'));

/** The voices of a tab. */
function tabVoices({ measures, tuning }: Track<'tab'>, project: Project): Voice[] {
  const timeline = timelineOf(project);
  const two = measures.some((m) => m.second?.length);
  return (two ? (['beats', 'second'] as const) : (['beats'] as const)).map((of) => {
    const all: { cell: Cell; beat: TabBeat; ties: Set<number> }[] = [];
    const bars = measures.map((measure, bar) => {
      const start = timeline.barStart(bar);
      let at = start;
      // a bar with nothing in it is `R`
      const beats = measure[of]?.some((b) => b.notes.length) ? wholeBar(measure[of], timeline.barStart(bar + 1) - start) : [];
      return beats.map((beat) => {
        const ticks = tabBeatTicks(beat, PPQ);
        const length = lengthOf(beat.duration, beat.dots, beat.tuplet);
        const before = beat.chord ? [`"${beat.chord}"`] : [];
        const cell: Cell = { at: Math.round(at), ticks, before, core: '', length, signs: '' };
        at += ticks;
        // a tie is written where it begins
        for (const note of beat.notes.filter((n) => n.techniques?.some((t) => t.type === 'tie'))) {
          const held = all.at(-1);
          if (held?.beat.notes.some((n) => n.string === note.string)) {
            held.ties.add(note.string);
          }
        }
        all.push({ cell, beat, ties: new Set() });
        return cell;
      });
    });
    for (const { cell, beat, ties } of all) {
      const single = beat.notes.length === 1;
      const notes = beat.rest
        ? []
        : beat.notes.map(({ string, fret, techniques = [] }) => {
            const dead = techniques.some((t) => t.type === 'dead');
            const how = techniques.map((t) => (t.type === 'bend' ? `b${t.semitones}` : (LETTERS.get(t.type) ?? '')));
            return `${tuning.length - string}/${dead ? 'x' : fret}${how.join('')}${!single && ties.has(string) ? '~' : ''}`;
          });
      cell.core = chordOf(notes);
      cell.signs = single && ties.size ? '~' : '';
    }
    return { label: two ? (of === 'beats' ? 'first: ' : 'second: ') : '', bars };
  });
}

/** The staves of an instrument: two are the hands of a piano. */
function noteVoices(track: model.Track): Voice[] {
  const hands = track.staves.length > 1;
  return track.staves.map((staff, s) => {
    let loud = 'mf';
    const bars = staff.bars.map((bar) =>
      (bar.voices[0]?.beats ?? []).map((beat): Cell => {
        const notes = beat.notes.map((n) => {
          const name = staff.isPercussion ? drumName(n.percussionArticulation) : pitchName(n.realValue, bar.keySignature < 0);
          return name + (n.isTieOrigin && beat.notes.length > 1 ? '~' : '');
        });
        const level = beat.showDynamics && notes.length ? DYNAMICS[beat.dynamics]!.name : loud;
        const before = level === loud ? [] : [`!${level}`];
        loud = level;
        const signs = [
          notes.length === 1 && beat.notes[0]!.isTieOrigin ? '~' : '',
          beat.notes.some((n) => n.isStaccato) ? '*' : beat.isLegatoOrigin ? '_' : '',
        ];
        return {
          at: beat.absolutePlaybackStart,
          ticks: beat.playbackDuration,
          before,
          core: chordOf(notes),
          length: lengthOf(beat.duration, beat.dots, beat.hasTuplet ? [beat.tupletNumerator, beat.tupletDenominator] : undefined),
          signs: notes.length ? signs.join('') : '',
          // a held note takes no word
          ...(notes.length && !beat.notes.every((n) => n.isTieDestination) && { words: beat.lyrics ?? [] }),
        };
      }),
    );
    return { label: hands ? (s ? 'left: ' : 'right: ') : '', bars: bars.map((b) => (b.every((c) => c.core === 'r') ? [] : b)) };
  });
}

/** The words of some bars, a line for each verse. */
function wordLines(cells: Cell[]): string[] {
  const sung = cells.flatMap((c) => (c.words ? [c.words] : []));
  const verses = Math.max(0, ...sung.map((w) => w.length));
  const lines = Array.from({ length: verses }, (_, v) =>
    sung.map((w) => {
      const word = w[v];
      return word?.trim() ? word.trim().replace(/-/g, '\\-').replace(/ /g, '~') + (/\s$/.test(word) ? '' : '-') : '_';
    }),
  );
  // a verse without words here still needs its line when one below has some
  const until = lines.map((l) => l.some((w) => w !== '_')).lastIndexOf(true) + 1;
  return lines.slice(0, until).map((l) => `words: ${l.join(' ').replace(/(?<!\\)- (?!_)/g, '-')}`.replace(/( _)+$/, ''));
}

/**
 * A song as TonScript: what is the same for all at the top, then each part, four bars a line. `toScore` cuts notes that
 * were played freely into written ones.
 * shortcut: chord symbols and changes of the tempo inside a long note move to where that begins.
 */
export async function writeTonScript(project: Project, toScore: (project: Project) => Promise<model.Score>): Promise<string> {
  const timeline = timelineOf(project);
  const key = ({ tonic, mode }: Project['keyMap'][number]) => (mode === 'minor' ? MINOR : MAJOR)[tonic]! + (mode === 'minor' ? 'm' : '');
  const meter = ({ numerator, denominator }: Project['meterMap'][number]) => `${numerator}/${denominator}`;
  const [tempo, time, tone] = [project.tempoMap[0], project.meterMap[0], project.keyMap[0]];
  const out = [
    `title: ${project.title}`,
    ...(project.artist ? [`by: ${project.artist}`] : []),
    `tempo: ${Math.round((tempo?.bpm ?? 120) * 100) / 100}`,
    `time: ${time ? meter(time) : '4/4'}`,
    `key: ${tone ? key(tone) : 'C'}`,
  ];
  /** What changes later, for the first voice of the first part to say. */
  const changes = [
    ...project.meterMap.slice(1).map((m) => ({ at: timeline.barStart(m.bar), text: `time=${meter(m)}` })),
    ...project.keyMap.slice(1).map((k) => ({ at: k.tick, text: `key=${key(k)}` })),
    ...project.tempoMap.slice(1).map((t) => ({ at: t.tick, text: `tempo=${Math.round(t.bpm * 100) / 100}` })),
    ...(project.chords ?? []).filter((c) => c.chord).map((c) => ({ at: c.tick, text: `"${c.chord}"` })),
  ].sort((a, b) => a.at - b.at);

  for (const track of project.tracks) {
    if (track.kind !== 'instrument' && track.kind !== 'tab') {
      continue;
    }
    const tab = track.kind === 'tab' ? track : track.lyrics?.length ? undefined : asTabTrack(track, project);
    const sound = track.kind === 'tab' ? track.sound : track.instrument;
    const score = tab ? undefined : await toScore({ ...project, chords: [], tracks: [track] });
    const voices = tab ? tabVoices(tab, project) : score!.tracks[0] ? noteVoices(score!.tracks[0]) : [];
    out.push('', `part: ${track.name}`);
    if ('gmProgram' in sound) {
      out.push(`sound: ${sound.gmProgram + 1}`);
    }
    if (tab) {
      const named = Object.entries(STRINGS).find(([, strings]) => strings.join() === tab.tuning.join())?.[0];
      out.push(`tab: ${named ?? tab.tuning.map(stringName).join(' ')}`, ...(tab.capo ? [`capo: ${tab.capo}`] : []));
    }
    const bars = Math.max(1, ...voices.map((v) => v.bars.length));
    for (let from = 0; from < bars; from += BARS_A_LINE) {
      for (const voice of voices) {
        let length = '';
        const line = Array.from({ length: Math.min(BARS_A_LINE, bars - from) }, (_, i) => {
          const cells = voice.bars[from + i] ?? [];
          const until = (tick: number) =>
            voice === voices[0] ? changes.splice(0, changes.filter((c) => c.at < tick).length).map((c) => c.text) : [];
          if (!cells.length) {
            return [...until(timeline.barStart(from + i + 1)), 'R'].join(' ');
          }
          return cells
            .flatMap((cell) => {
              const said = until(cell.at + cell.ticks).filter((c) => !cell.before.includes(c));
              // a number would run into that of a fret or a drum
              const own =
                cell.length === length ? '' : (/\d$/.test(cell.core) || /\/\d+[a-z\d.]*$/.test(cell.core) ? ':' : '') + cell.length;
              length = cell.length;
              return [...said, ...cell.before, cell.core + own + cell.signs];
            })
            .join(' ');
        });
        out.push(`${voice.label}${line.join(' | ')} |`, ...wordLines(voice.bars.slice(from, from + BARS_A_LINE).flat()));
      }
    }
  }
  return `${out.join('\n')}\n`;
}

const MAJOR = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const MINOR = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];

/** A single part needs neither its name nor its sound while it is typed. */
export const tidyTonScript = (text: string) => (text.match(/^part:/gm)?.length === 1 ? text.replace(/^(part|sound): .*\n/gm, '') : text);
