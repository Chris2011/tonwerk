import { GM_DRUMS, PPQ, unzip, type Note, type Project, type ServiceMap } from '@/plugin-api';

type Build = Pick<ServiceMap['formats'], 'newProject' | 'newTrack'>;
type Track = Project['tracks'][number];
type InstrumentTrack = Extract<Track, { kind: 'instrument' }>;
type TabTrack = Extract<Track, { kind: 'tab' }>;
type TabBeat = TabTrack['measures'][number]['beats'][number];

/** TuxGuitar's time: a quarter note is 2,882,880 of its units (`preciseStart`), and the song starts one quarter in. */
const QUARTER = 2_882_880;
const child = (el: Element | undefined, name: string) => [...(el?.children ?? [])].find((c) => c.tagName === name);
const children = (el: Element | undefined, name: string) => [...(el?.children ?? [])].filter((c) => c.tagName === name);
const text = (el: Element | undefined, name: string) => child(el, name)?.textContent?.trim() ?? '';
const num = (value: string | null | undefined, fallback = 0) =>
  value != null && value !== '' && Number.isFinite(Number(value)) ? Number(value) : fallback;
/** GM programs of guitars and basses: their parts open as tabs, the rest as notes. */
const onStrings = (program: number) => program >= 24 && program <= 39;

/** The `content.xml` of a TuxGuitar 2 file (a ZIP with `version.txt` "TuxGuitar_file_format 2.0"). */
async function contentOf(data: ArrayBuffer): Promise<string> {
  const entries = await unzip(new Blob([data]));
  const version = entries.get('version.txt');
  const content = entries.get('content.xml');
  if (!content || !version || !/TuxGuitar_file_format\s+2\./.test(await (await version()).text())) {
    throw new Error('not a TuxGuitar 2 file (older .tg files: open them in TuxGuitar 2 and save them again)');
  }
  return (await content()).text();
}

/** A beat's length in ticks: its note value, dots and tuplet (`divisionType`: `enters` notes in the time of `times`). */
function lengthOf(duration: Element | undefined): { ticks: number; value: number; dots: number } {
  const value = num(duration?.getAttribute('value'), 4);
  const dotted = duration?.getAttribute('dotted');
  const dots = dotted === 'doubleDotted' || duration?.getAttribute('doubleDotted') ? 2 : dotted ? 1 : 0;
  const division = child(duration, 'divisionType');
  const tuplet = num(division?.getAttribute('times'), 1) / num(division?.getAttribute('enters'), 1);
  return { ticks: Math.round(((PPQ * 4) / value) * (2 - 1 / 2 ** dots) * tuplet), value, dots };
}

/**
 * A TuxGuitar 2 file (`.tg`: a ZIP around `content.xml`) → a Tonwerk `Project`. Own reader from files TuxGuitar 2.0
 * saved for us (TuxGuitar is LGPL: no code taken). Title and artist; tempo and meter per measure; the key; every track
 * – guitars and basses as tabs (strings, frets, ties, dead notes), drums as the General MIDI kit, the rest as notes
 * from string and fret.
 * shortcut: the first voice only; lyrics, chords and effects other than ties and dead notes are not read; the binary
 * `.tg` of TuxGuitar 1.x is not – TuxGuitar 2 opens it and saves it anew.
 */
export async function readTuxGuitar(data: ArrayBuffer, build: Build, source: { importer: string; fileName?: string }): Promise<Project> {
  const doc = new DOMParser().parseFromString(await contentOf(data), 'application/xml');
  const song = doc.querySelector('TuxGuitarFile > TGSong');
  if (!song || doc.querySelector('parsererror')) {
    throw new Error('not a TuxGuitar file');
  }
  const project = build.newProject(text(song, 'name') || source.fileName?.replace(/\.[^.]+$/, '') || 'Song');
  project.artist = text(song, 'artist') || undefined;
  project.meta.source = { importer: source.importer, fileName: source.fileName };

  // measure headers: each measure's meter and tempo
  const headers = children(song, 'TGMeasureHeader');
  let at = 0;
  project.tempoMap = [];
  project.meterMap = [];
  headers.forEach((header, bar) => {
    const meter = child(header, 'timeSignature');
    const numerator = num(meter?.getAttribute('numerator'), 4);
    const denominator = num(meter?.getAttribute('denominator'), 4);
    const bpm = num(text(header, 'tempo'), 120);
    const before = project.meterMap.at(-1);
    if (!before || before.numerator !== numerator || before.denominator !== denominator) {
      project.meterMap.push({ bar, numerator, denominator });
    }
    if (project.tempoMap.at(-1)?.bpm !== bpm) {
      project.tempoMap.push({ tick: at, bpm });
    }
    at += (numerator * PPQ * 4) / denominator;
  });
  if (!project.tempoMap.length) {
    project.tempoMap = [{ tick: 0, bpm: 120 }];
  }
  if (!project.meterMap.length) {
    project.meterMap = [{ bar: 0, numerator: 4, denominator: 4 }];
  }

  const channels = new Map(
    children(song, 'TGChannel').map((c) => {
      const params = children(c, 'TGChannelParameter');
      const drums =
        num(text(c, 'bank')) === 128 ||
        params.some((p) => p.getAttribute('value') === '9' && p.getAttribute('key')?.startsWith('gm-channel'));
      return [text(c, 'id'), { program: num(text(c, 'program')), drums }] as const;
    }),
  );

  const tracks = children(song, 'TGTrack');
  // the key: the first track's first measure – TuxGuitar counts sharps 1–7 and flats 8–14
  const key = num(text(child(tracks[0], 'TGMeasure'), 'keySignature'));
  const fifths = key > 7 ? -(key - 7) : key;
  const major = (((fifths * 7) % 12) + 12) % 12;
  project.keyMap = [{ tick: 0, tonic: major, mode: 'major' }];

  project.tracks = tracks.map((el, index) => {
    const name = text(el, 'name') || `Track ${index + 1}`;
    const channel = channels.get(text(el, 'channelId')) ?? { program: 0, drums: false };
    // strings highest first, as TuxGuitar lists them; its string 1 is the highest
    const strings = children(el, 'TGString').map((s) => num(s.textContent));
    const measures = children(el, 'TGMeasure');
    if (onStrings(channel.program) && !channel.drums) {
      const tab = build.newTrack('tab', name, index) as TabTrack;
      return {
        ...tab,
        name,
        instrument: channel.program >= 32 ? 'bass' : 'guitar',
        tuning: [...strings].reverse(),
        capo: 0,
        sound: { gmProgram: channel.program },
        measures: measures.map((measure) => ({
          beats: children(measure, 'TGBeat').map((beat): TabBeat => {
            const voice = child(beat, 'voice');
            const { value, dots } = lengthOf(child(voice, 'duration'));
            const notes = children(voice, 'note').map((n) => {
              const techniques = [
                ...(n.getAttribute('tiedNote') === 'true' ? [{ type: 'tie' as const }] : []),
                ...(child(n, 'deadNote') ? [{ type: 'dead' as const }] : []),
              ];
              return {
                string: strings.length - num(n.getAttribute('string'), 1),
                fret: num(n.getAttribute('value')),
                ...(techniques.length ? { techniques } : {}),
              };
            });
            return {
              duration: Math.min(64, Math.max(1, value)),
              dots,
              rest: !notes.length,
              notes: notes.sort((a, b) => a.string - b.string),
            };
          }),
        })),
      } satisfies TabTrack;
    }
    const notes: Note[] = [];
    const tied = new Map<number, Note>();
    let velocity = 95;
    for (const measure of measures) {
      for (const beat of children(measure, 'TGBeat')) {
        const voice = child(beat, 'voice');
        const tick = Math.round(((num(text(beat, 'preciseStart'), QUARTER) - QUARTER) * PPQ) / QUARTER);
        const { ticks } = lengthOf(child(voice, 'duration'));
        for (const n of children(voice, 'note')) {
          velocity = num(n.getAttribute('velocity'), velocity);
          const fret = num(n.getAttribute('value'));
          const pitch = channel.drums ? fret : (strings[num(n.getAttribute('string'), 1) - 1] ?? 0) + fret;
          const before = n.getAttribute('tiedNote') === 'true' ? tied.get(pitch) : undefined;
          if (before) {
            before.durationTicks = tick + ticks - before.tick;
          } else {
            const note = { tick, durationTicks: ticks, pitch, velocity };
            notes.push(note);
            tied.set(pitch, note);
          }
        }
      }
    }
    const track = build.newTrack('instrument', name, index) as InstrumentTrack;
    return {
      ...track,
      name,
      instrument: channel.drums ? { instrumentId: GM_DRUMS } : { gmProgram: channel.program },
      clips: [
        { id: crypto.randomUUID(), startTick: 0, lengthTicks: at, notes: notes.sort((a, b) => a.tick - b.tick || a.pitch - b.pitch) },
      ],
    } satisfies InstrumentTrack;
  });
  return project;
}
