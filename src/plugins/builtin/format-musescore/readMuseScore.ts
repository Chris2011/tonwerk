import { GM_DRUMS, PPQ, unzip, wholeBar, type Lyric, type Note, type Project, type ServiceMap } from '@/plugin-api';

type Build = Pick<ServiceMap['formats'], 'newProject' | 'newTrack'>;
type Track = Project['tracks'][number];
type InstrumentTrack = Extract<Track, { kind: 'instrument' }>;
type TabTrack = Extract<Track, { kind: 'tab' }>;
type TabBeat = TabTrack['measures'][number]['beats'][number];

/** Note values as MuseScore names them, in whole notes. */
const VALUES: Record<string, number> = {
  long: 4,
  breve: 2,
  whole: 1,
  half: 1 / 2,
  quarter: 1 / 4,
  eighth: 1 / 8,
  '16th': 1 / 16,
  '32nd': 1 / 32,
  '64th': 1 / 64,
  '128th': 1 / 128,
};
/** Note names by tonal pitch class (MuseScore's `tpc`): 14 is C, a fifth up is one more. */
const LETTERS = ['F', 'C', 'G', 'D', 'A', 'E', 'B'];
const tpcName = (tpc: number) => LETTERS[(((tpc + 1) % 7) + 7) % 7]! + (['bb', 'b', '', '#', '##'][Math.floor((tpc + 1) / 7)] ?? '');

/** Velocity of a written dynamic, when the file does not give one. */
const DYNAMICS: Record<string, number> = { ppp: 16, pp: 33, p: 49, mp: 64, mf: 80, f: 96, ff: 112, fff: 126 };

const child = (el: Element | undefined, name: string) => [...(el?.children ?? [])].find((c) => c.tagName === name);
const children = (el: Element | undefined, name: string) => [...(el?.children ?? [])].filter((c) => c.tagName === name);
const text = (el: Element | undefined, name: string) => child(el, name)?.textContent?.trim() ?? '';
const num = (el: Element | undefined, name: string, fallback = 0) => {
  const value = Number(text(el, name));
  return text(el, name) !== '' && Number.isFinite(value) ? value : fallback;
};
/** "3/4" as a number of whole notes. */
const fraction = (value: string | null | undefined) => {
  const [n, d] = (value ?? '').split('/').map(Number);
  return n !== undefined && d ? n / d : 0;
};
const ticks = (wholes: number) => Math.round(wholes * PPQ * 4);

/** The `.mscx` of a `.mscz` (a ZIP): the score the container names, else the first one outside the parts. */
async function scoreXml(data: ArrayBuffer): Promise<string> {
  const head = new Uint8Array(data, 0, Math.min(4, data.byteLength));
  if (head[0] !== 0x50 || head[1] !== 0x4b) {
    return new TextDecoder().decode(data);
  }
  const entries = await unzip(new Blob([data]));
  const container = entries.get('META-INF/container.xml');
  const named = container
    ? [...new DOMParser().parseFromString(await (await container()).text(), 'application/xml').querySelectorAll('rootfile')]
        .map((r) => r.getAttribute('full-path') ?? '')
        .find((p) => p.endsWith('.mscx'))
    : undefined;
  const path = named ?? [...entries.keys()].find((p) => p.endsWith('.mscx') && !p.startsWith('Excerpts/'));
  const open = path && entries.get(path);
  if (!open) {
    throw new Error('no score (.mscx) in the file');
  }
  return (await open()).text();
}

/** The duration of a chord or rest in whole notes: its value and dots, times the tuplet it is in. */
function lengthOf(el: Element, measure: number, tuplet: number): number {
  const type = text(el, 'durationType');
  if (type === 'measure') {
    return fraction(text(el, 'duration')) || measure;
  }
  const base = VALUES[type] ?? 1 / 4;
  const dots = num(el, 'dots');
  return base * (2 - 1 / 2 ** dots) * tuplet;
}

/** A tab note value (1 whole … 64), dots, from a length in whole notes – the nearest written value. */
function tabValue(el: Element): { duration: number; dots: number } {
  const value = VALUES[text(el, 'durationType')] ?? 1 / 4;
  return { duration: Math.min(64, Math.max(1, Math.round(1 / value))), dots: Math.min(2, num(el, 'dots')) };
}

interface Part {
  name: string;
  staves: string[];
  program: number;
  drums: boolean;
  /** MIDI notes of the strings, lowest first – a part with strings. */
  strings: number[];
}

function partsOf(score: Element): Part[] {
  return children(score, 'Part').map((part) => {
    const instrument = child(part, 'Instrument');
    const channel = children(instrument, 'Channel').find((c) => !c.getAttribute('name')) ?? child(instrument, 'Channel');
    const staves = children(part, 'Staff');
    const drums =
      staves.some((s) => child(s, 'StaffType')?.getAttribute('group') === 'percussion') ||
      text(instrument, 'instrumentId').startsWith('drum.');
    return {
      name: text(part, 'trackName') || text(instrument, 'longName') || text(instrument, 'trackName'),
      staves: staves.map((s) => s.getAttribute('id') ?? ''),
      program: Number(child(channel, 'program')?.getAttribute('value') ?? 0),
      drums,
      strings: drums ? [] : children(child(instrument, 'StringData'), 'string').map((s) => Number(s.textContent)),
    };
  });
}

/** What a staff holds, read once: notes, beats for a tab, words, chord symbols, tempo, meter and key by measure. */
interface StaffRead {
  notes: Note[];
  beats: TabTrack['measures'];
  lyrics: Lyric[];
  chords: { tick: number; chord: string }[];
  tempos: { tick: number; bpm: number }[];
  meters: { bar: number; numerator: number; denominator: number }[];
  keys: { tick: number; fifths: number }[];
  /** Start tick of every measure, and the end. */
  starts: number[];
}

function readStaff(staff: Element, part: Part): StaffRead {
  const read: StaffRead = { notes: [], beats: [], lyrics: [], chords: [], tempos: [], meters: [], keys: [], starts: [] };
  let meter = 1;
  let at = 0;
  let velocity = 80;
  /** Notes tied on, by pitch: the next one of that pitch lengthens them. */
  const open = new Map<number, Note>();
  /** Slurs open in each voice, and whether the strings are plucked now. */
  const slurs: number[] = [];
  let plucked = false;
  children(staff, 'Measure').forEach((measure, bar) => {
    read.starts.push(at);
    const length = fraction(measure.getAttribute('len')) || meter;
    let voices: TabBeat[][] = [[], []];
    children(measure, 'voice').forEach((voice, v) => {
      let pos = 0;
      let tuplet = 1;
      const tuplets: number[] = [];
      let group: [number, number] | undefined;
      for (const el of voice.children) {
        const tick = at + ticks(pos);
        switch (el.tagName) {
          case 'TimeSig': {
            const [n, d] = [num(el, 'sigN', 4), num(el, 'sigD', 4)];
            meter = n / d;
            read.meters.push({ bar, numerator: n, denominator: d });
            break;
          }
          case 'KeySig':
            read.keys.push({ tick, fifths: child(el, 'concertKey') ? num(el, 'concertKey') : num(el, 'accidental') });
            break;
          case 'Tempo':
            // quarter notes a second
            read.tempos.push({ tick, bpm: Math.round(num(el, 'tempo', 2) * 60 * 100) / 100 });
            break;
          case 'Dynamic':
            velocity = num(el, 'velocity', DYNAMICS[text(el, 'subtype')] ?? velocity);
            break;
          case 'StaffText':
          case 'PlayTechAnnotation': {
            const word = text(el, 'playTechType') || text(el, 'text');
            plucked = /^pizz/i.test(word) || (plucked && !/^(arco|natural)/i.test(word));
            break;
          }
          case 'Harmony': {
            const root = child(el, 'root');
            if (root) {
              const bass = child(el, 'base');
              read.chords.push({
                tick,
                chord: tpcName(Number(root.textContent)) + text(el, 'name') + (bass ? `/${tpcName(Number(bass.textContent))}` : ''),
              });
            }
            break;
          }
          case 'Tuplet':
            tuplets.push(num(el, 'normalNotes', 1) / num(el, 'actualNotes', 1));
            group = [num(el, 'actualNotes', 1), num(el, 'normalNotes', 1)];
            tuplet = tuplets.reduce((a, b) => a * b, 1);
            break;
          case 'endTuplet':
            tuplets.pop();
            tuplet = tuplets.reduce((a, b) => a * b, 1);
            break;
          case 'location':
            pos += fraction(text(el, 'fractions'));
            break;
          case 'Rest':
          case 'Chord': {
            const wholes = lengthOf(el, length, tuplet);
            const duration = ticks(wholes);
            const articulations = children(el, 'Articulation').map((a) => text(a, 'subtype').toLowerCase());
            const staccato = articulations.some((a) => a.includes('staccat'));
            const accent = articulations.some((a) => a.includes('accent') || a.includes('marcato') || a.includes('sforzato'));
            const notes = el.tagName === 'Chord' ? children(el, 'Note') : [];
            const slurEnds = children(el, 'Spanner').filter((s) => s.getAttribute('type') === 'Slur');
            const slurred = (slurs[v] ?? 0) + slurEnds.reduce((n, s) => n + (child(s, 'next') ? 1 : 0) - (child(s, 'prev') ? 1 : 0), 0);
            slurs[v] = Math.max(0, slurred);
            if (v < 2 && part.strings.length) {
              const chord = v ? undefined : read.chords.find((c) => c.tick === tick)?.chord;
              // a voice may begin later in the bar, or leave a gap
              const own = wholeBar(voices[v]!, ticks(pos));
              voices = voices.map((beats, i) => (i === v ? own : beats));
              own.push({
                ...tabValue(el),
                ...(tuplets.length && group && { tuplet: group }),
                rest: !notes.length,
                notes: notes
                  .filter((n) => child(n, 'fret'))
                  .map((n) => {
                    const techniques = [
                      ...(children(n, 'Spanner').some((s) => s.getAttribute('type') === 'Tie' && child(s, 'prev'))
                        ? [{ type: 'tie' as const }]
                        : []),
                      ...(num(n, 'dead') ? [{ type: 'dead' as const }] : []),
                    ];
                    return {
                      string: part.strings.length - 1 - num(n, 'string'),
                      fret: num(n, 'fret'),
                      ...(techniques.length ? { techniques } : {}),
                    };
                  })
                  .sort((a, b) => a.string - b.string),
                ...(chord ? { chord } : {}),
              });
            }
            for (const n of notes) {
              const pitch = num(n, 'pitch', 60);
              const ties = children(n, 'Spanner').filter((s) => s.getAttribute('type') === 'Tie');
              const continues = ties.some((s) => child(s, 'prev')) || !!child(n, 'endSpanner');
              const goesOn = ties.some((s) => child(s, 'next')) || !!child(n, 'Tie');
              const before = continues ? open.get(pitch) : undefined;
              const note: Note = before ?? {
                tick,
                durationTicks: 0,
                pitch,
                velocity: Math.min(127, Math.round(velocity * (accent ? 1.2 : 1))),
              };
              // a dot at the end of a tie shortens only that end
              note.durationTicks += staccato && before && !goesOn ? Math.round(duration / 2) : duration;
              const articulation = plucked ? 'pizzicato' : staccato && !before && !goesOn ? 'staccato' : slurs[v] ? 'legato' : undefined;
              if (articulation && !part.drums) {
                note.articulation = articulation;
              }
              if (!before) {
                read.notes.push(note);
              }
              if (goesOn) {
                open.set(pitch, note);
              } else {
                open.delete(pitch);
              }
            }
            for (const words of v === 0 ? children(el, 'Lyrics') : []) {
              const verse = Number(text(words, 'no') || 0) + 1;
              const syllabic = text(words, 'syllabic') || 'single';
              // a syllable that ends a word is followed by a space, as our lyrics are kept
              read.lyrics.push({
                tick,
                text: text(words, 'text') + (syllabic === 'begin' || syllabic === 'middle' ? '' : ' '),
                ...(verse > 1 && { verse }),
              });
            }
            pos += wholes;
            break;
          }
        }
      }
    });
    const [beats, second] = voices as [TabBeat[], TabBeat[]];
    read.beats.push({ beats, ...(second.some((beat) => beat.notes.length) && { second }) });
    at += ticks(length);
  });
  read.starts.push(at);
  return read;
}

const pitchClass = (n: number) => ((n % 12) + 12) % 12;

/**
 * A MuseScore score (`.mscx`, or `.mscz` – a ZIP around it) → a Tonwerk `Project`. Own reader from scores we made
 * ourselves (MuseScore is GPL: no code taken). Each part becomes a track: one with strings a tab track (strings and
 * frets as written), drums the General MIDI kit, the others notes (all staves of a part together). Tempo, meter
 * and key from the first staff, chord symbols, lyrics with their syllables, dynamics and accents as velocity,
 * staccato, slurs and pizzicato as articulations. The sound a part uses is its MIDI program – the nearest one here.
 * shortcut: no page layout, repeats played once, a tab's first two voices only; the MuseSounds a score chose
 * (`audiosettings.json`) are not read yet – part 2 keeps them for saving back.
 */
export async function readMuseScore(data: ArrayBuffer, build: Build, source: { importer: string; fileName?: string }): Promise<Project> {
  const doc = new DOMParser().parseFromString(await scoreXml(data), 'application/xml');
  const score = doc.querySelector('museScore > Score');
  if (!score || doc.querySelector('parsererror')) {
    throw new Error('not a MuseScore file');
  }
  const meta = (name: string) =>
    children(score, 'metaTag')
      .find((m) => m.getAttribute('name') === name)
      ?.textContent?.trim() ?? '';
  const staves = new Map(children(score, 'Staff').map((s) => [s.getAttribute('id') ?? '', s]));
  const frameText = (style: string) =>
    [...score.querySelectorAll('Staff > VBox > Text')]
      .find((t) => text(t, 'style') === style)
      ?.querySelector('text')
      ?.textContent?.trim() ?? '';
  const title = meta('workTitle') || frameText('title') || source.fileName?.replace(/\.[^.]+$/, '') || 'Song';
  const project = build.newProject(title);
  project.artist = meta('composer') || frameText('composer') || meta('arranger') || undefined;
  project.meta.source = { importer: source.importer, fileName: source.fileName };

  const parts = partsOf(score);
  const read: StaffRead[] = [];
  project.tracks = parts.map((part, index) => {
    const reads = part.staves.flatMap((id) => (staves.has(id) ? [readStaff(staves.get(id)!, part)] : []));
    read.push(...reads);
    const main = reads[0];
    const end = main?.starts.at(-1) ?? 0;
    if (part.strings.length && main) {
      const tab = build.newTrack('tab', part.name, index) as TabTrack;
      return {
        ...tab,
        name: part.name || tab.name,
        instrument: part.program >= 32 && part.program <= 39 ? 'bass' : 'guitar',
        tuning: part.strings,
        capo: 0,
        sound: { gmProgram: part.program },
        measures: main.beats,
      } satisfies TabTrack;
    }
    const track = build.newTrack('instrument', part.name, index) as InstrumentTrack;
    const lyrics = reads.flatMap((r) => r.lyrics);
    return {
      ...track,
      name: part.name || track.name,
      instrument: part.drums ? { instrumentId: GM_DRUMS } : { gmProgram: part.program },
      clips: [
        {
          id: crypto.randomUUID(),
          startTick: 0,
          lengthTicks: end,
          // a piano: the right hand on the upper staff, the left on the one below
          notes: reads
            .flatMap((r, i) =>
              reads.length > 1 && !part.drums ? r.notes.map((n): Note => ({ ...n, hand: i ? 'left' : 'right' })) : r.notes,
            )
            .sort((a, b) => a.tick - b.tick || a.pitch - b.pitch),
        },
      ],
      ...(lyrics.length ? { lyrics } : {}),
    } satisfies InstrumentTrack;
  });

  const first = read[0];
  if (first) {
    const tempos = first.tempos.filter((t, i, all) => all.findIndex((o) => o.tick === t.tick) === i);
    project.tempoMap = tempos.length ? (tempos[0]!.tick > 0 ? [{ tick: 0, bpm: 120 }, ...tempos] : tempos) : [{ tick: 0, bpm: 120 }];
    project.meterMap = first.meters.length
      ? first.meters.filter((m, i, all) => all.findIndex((o) => o.bar === m.bar) === i)
      : [{ bar: 0, numerator: 4, denominator: 4 }];
    const keys = first.keys.filter((k, i, all) => all.findIndex((o) => o.tick === k.tick) === i);
    project.keyMap = (keys.length ? keys : [{ tick: 0, fifths: 0 }]).map(({ tick, fifths }) => ({
      tick,
      tonic: pitchClass(fifths * 7),
      mode: 'major' as const,
    }));
    // chord symbols of every staff, each time once
    const chords = read.flatMap((r) => r.chords).filter((c, i, list) => list.findIndex((o) => o.tick === c.tick) === i);
    if (chords.length) {
      project.chords = chords.sort((a, b) => a.tick - b.tick);
    }
  }
  return project;
}
