import { unzip, type Project, type ServiceMap } from '@/plugin-api';
import { readTg1 } from './readTg1';
import { toProject, type Technique, type TuxBeat, type TuxSong } from './tuxSong';

type Build = Pick<ServiceMap['formats'], 'newProject' | 'newTrack'>;

const child = (el: Element | undefined, name: string) => [...(el?.children ?? [])].find((c) => c.tagName === name);
const children = (el: Element | undefined, name: string) => [...(el?.children ?? [])].filter((c) => c.tagName === name);
const text = (el: Element | undefined, name: string) => child(el, name)?.textContent?.trim() ?? '';
const num = (value: string | null | undefined, fallback = 0) =>
  value != null && value !== '' && Number.isFinite(Number(value)) ? Number(value) : fallback;

/** The techniques of a TuxGuitar 2 note, as elements inside it. */
function techniquesOf(note: Element): Technique[] {
  const has = (name: string) => !!child(note, name);
  const bend = Math.max(0, ...children(child(note, 'bend'), 'point').map((p) => num(p.getAttribute('value'))));
  return [
    ...(has('deadNote') ? [{ type: 'dead' as const }] : []),
    ...(has('hammer') ? [{ type: 'hammer' as const }] : []),
    ...(has('slide') ? [{ type: 'slide' as const }] : []),
    // TuxGuitar counts bends in quarter tones
    ...(bend > 0 ? [{ type: 'bend' as const, semitones: bend / 2 }] : []),
    ...(has('vibrato') ? [{ type: 'vibrato' as const }] : []),
    ...(has('palmMute') ? [{ type: 'palmMute' as const }] : []),
    ...(has('letRing') ? [{ type: 'letRing' as const }] : []),
    ...(has('harmonic') ? [{ type: 'harmonic' as const }] : []),
  ];
}

/** TuxGuitar 2's `content.xml` as a song. */
function readTg2(xml: string): TuxSong {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const song = doc.querySelector('TuxGuitarFile > TGSong');
  if (!song || doc.querySelector('parsererror')) {
    throw new Error('not a TuxGuitar file');
  }
  const channels = new Map(
    children(song, 'TGChannel').map((c) => {
      const drums =
        num(text(c, 'bank')) === 128 ||
        children(c, 'TGChannelParameter').some((p) => p.getAttribute('value') === '9' && p.getAttribute('key')?.startsWith('gm-channel'));
      return [text(c, 'id'), { program: num(text(c, 'program')), drums }] as const;
    }),
  );
  return {
    name: text(song, 'name'),
    artist: text(song, 'artist'),
    headers: children(song, 'TGMeasureHeader').map((h) => {
      const meter = child(h, 'timeSignature');
      return {
        numerator: num(meter?.getAttribute('numerator'), 4),
        denominator: num(meter?.getAttribute('denominator'), 4),
        tempo: num(text(h, 'tempo'), 120),
      };
    }),
    tracks: children(song, 'TGTrack').map((track) => {
      const channel = channels.get(text(track, 'channelId')) ?? { program: 0, drums: false };
      const key = num(text(child(track, 'TGMeasure'), 'keySignature'));
      let velocity = 95;
      return {
        name: text(track, 'name'),
        ...channel,
        strings: children(track, 'TGString').map((s) => num(s.textContent)),
        capo: num(text(track, 'offset')),
        // sharps 1–7, flats 8–14
        fifths: key > 7 ? -(key - 7) : key,
        measures: children(track, 'TGMeasure').map((measure) => ({
          beats: children(measure, 'TGBeat').map((beat): TuxBeat => {
            const voice = child(beat, 'voice');
            const duration = child(voice, 'duration');
            const dotted = duration?.getAttribute('dotted');
            const division = child(duration, 'divisionType');
            return {
              value: num(duration?.getAttribute('value'), 4),
              dots: dotted === 'doubleDotted' ? 2 : dotted ? 1 : 0,
              enters: num(division?.getAttribute('enters'), 1),
              times: num(division?.getAttribute('times'), 1),
              notes: children(voice, 'note').map((n) => {
                velocity = num(n.getAttribute('velocity'), velocity);
                return {
                  string: num(n.getAttribute('string'), 1),
                  fret: num(n.getAttribute('value')),
                  velocity,
                  tied: n.getAttribute('tiedNote') === 'true',
                  techniques: techniquesOf(n),
                };
              }),
            };
          }),
        })),
      };
    }),
  };
}

/**
 * A TuxGuitar file → a Tonwerk `Project`, with readers of our own (TuxGuitar is LGPL: no code taken), from files
 * TuxGuitar 2.0 saved and exported for us: the `.tg` of TuxGuitar 2 – a ZIP with `version.txt` and `content.xml` – and
 * the binary `.tg` of TuxGuitar 1.0 to 1.5.
 */
export async function readTuxGuitar(data: ArrayBuffer, build: Build, source: { importer: string; fileName?: string }): Promise<Project> {
  const head = new Uint8Array(data, 0, Math.min(2, data.byteLength));
  if (head[0] !== 0x50 || head[1] !== 0x4b) {
    return toProject(readTg1(data), build, source);
  }
  const entries = await unzip(new Blob([data]));
  const version = entries.get('version.txt');
  const content = entries.get('content.xml');
  if (!content || !version || !/TuxGuitar_file_format\s+2\./.test(await (await version()).text())) {
    throw new Error('not a TuxGuitar file');
  }
  return toProject(readTg2(await (await content()).text()), build, source);
}
