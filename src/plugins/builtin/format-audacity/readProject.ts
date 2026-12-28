import { AppError } from '@/plugin-api';
import { readDocument, type Element } from './document';
import { readOldProject, type Files } from './readOldProject';
import { openDatabase, type Value } from './sqlite';

/** The samples of one channel of a clip, in blocks of the file. */
export interface Sequence {
  length: number;
  /** Where each block begins; an id of −n is n samples of silence. */
  blocks: { start: number; id: number }[];
}

export interface Clip {
  /** Where the sequence would begin in the song without its trims (seconds); all times here are as it is heard. */
  start: number;
  /** Not heard at both ends (seconds). */
  trimLeft: number;
  trimRight: number;
  /** How much longer it lasts than it was recorded. */
  stretch: number;
  semitones: number;
  /** Volume over time from `start`: between two points it changes evenly in dB. */
  envelope: { t: number; value: number }[];
  /** One a channel. */
  channels: Sequence[];
}

export interface AudacityTrack {
  name: string;
  rate: number;
  mute: boolean;
  solo: boolean;
  /** Times the samples: 1 is as recorded. */
  gain: number;
  /** −1 … 1. */
  pan: number;
  clips: Clip[];
}

/** What a project holds that is not read. */
export type LeftOut = 'effects' | 'missing' | 'notes' | 'speed';

export interface AudacityProject {
  /** Samples a second of the mix; clips begin on one of them. */
  rate: number;
  bpm?: number;
  meter?: [numerator: number, denominator: number];
  tracks: AudacityTrack[];
  labels: { t: number; title: string }[];
  leftOut: LeftOut[];
  /** The samples of a block. */
  block(id: number): Promise<Float32Array>;
}

/** Effects can be switched off, one by one or all of a track. */
const isOn = (element: Element) => element.attributes.active !== false;
const all = (element: Element, name: string) => element.children.filter((c) => c.name === name);
const number = (element: Element, name: string, fallback = 0): number => {
  const value = Number(element.attributes[name] ?? fallback);
  return Number.isFinite(value) ? value : fallback;
};

/** The numbers Audacity gives the three ways it keeps samples; each is little-endian. */
function samplesOf(format: Value, bytes: Uint8Array): Float32Array {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  switch (format) {
    case 0x0002_0001:
      return Float32Array.from({ length: bytes.length >> 1 }, (_, i) => view.getInt16(i * 2, true) / 0x8000);
    case 0x0004_0001:
      return Float32Array.from({ length: bytes.length >> 2 }, (_, i) => view.getInt32(i * 4, true) / 0x80_0000);
    case 0x0004_000f:
      // begins anywhere in the row: copied to where floats may begin
      return new Float32Array(bytes.slice().buffer, 0, bytes.length >> 2);
    default:
      throw new RangeError(`Samples of an unknown kind (${String(format)})`);
  }
}

function clipOf(element: Element, bpm: number | undefined): Clip {
  const recorded = number(element, 'rawAudioTempo');
  // Audacity 4 keeps the tempo a clip was fitted to with the clip, 3 with the project
  const fitted = number(element, 'clipTempo') || bpm || 0;
  const stretch = (number(element, 'clipStretchRatio', 1) || 1) * (recorded > 0 && fitted > 0 ? recorded / fitted : 1);
  return {
    start: number(element, 'offset'),
    trimLeft: Math.max(0, number(element, 'trimLeft')),
    trimRight: Math.max(0, number(element, 'trimRight')),
    stretch: stretch > 0 ? stretch : 1,
    semitones: number(element, 'centShift') / 100,
    envelope: all(element, 'envelope')
      .flatMap((e) => all(e, 'controlpoint'))
      .map((p) => ({ t: number(p, 't'), value: number(p, 'val', 1) })),
    channels: all(element, 'sequence').map((s) => ({
      length: number(s, 'numsamples'),
      blocks: all(s, 'waveblock').map((b) => ({ start: number(b, 'start'), id: number(b, 'blockid') })),
    })),
  };
}

/** Both channels hold clips of the same times, so that each pair is one stereo clip. */
const alike = (a: Clip, b: Clip, rate: number) =>
  a.channels.length === 1 &&
  b.channels.length === 1 &&
  a.channels[0]!.length === b.channels[0]!.length &&
  [a.start - b.start, a.trimLeft - b.trimLeft, a.trimRight - b.trimRight].every((d) => Math.abs(d) * rate < 1) &&
  a.stretch === b.stretch &&
  a.semitones === b.semitones &&
  // written with the left one only, it is for both
  (!b.envelope.length || JSON.stringify(a.envelope) === JSON.stringify(b.envelope));

/** The wave tracks: a stereo one is written as two, the first of them linked to the second. */
function tracksOf(root: Element, bpm: number | undefined): AudacityTrack[] {
  const waves = all(root, 'wavetrack').map((element) => ({
    linked: number(element, 'linked') > 0,
    track: {
      name: String(element.attributes.name ?? ''),
      rate: number(element, 'rate', 44_100) || 44_100,
      mute: number(element, 'mute') !== 0,
      solo: number(element, 'solo') !== 0,
      gain: Math.max(0, number(element, 'gain', 1)),
      pan: Math.max(-1, Math.min(1, number(element, 'pan'))),
      // a clip inside a clip is what was cut out of it
      clips: all(element, 'waveclip').map((clip) => clipOf(clip, bpm)),
    } satisfies AudacityTrack,
  }));
  const tracks: AudacityTrack[] = [];
  for (let i = 0; i < waves.length; i++) {
    const { linked, track } = waves[i]!;
    const right = linked ? waves[i + 1]?.track : undefined;
    if (!right) {
      tracks.push(track);
      continue;
    }
    i++;
    const same = track.rate === right.rate && track.gain === right.gain && track.pan === right.pan;
    if (same && track.clips.length === right.clips.length && track.clips.every((clip, k) => alike(clip, right.clips[k]!, track.rate))) {
      tracks.push({
        ...track,
        clips: track.clips.map((clip, k) => ({ ...clip, channels: [clip.channels[0]!, right.clips[k]!.channels[0]!] })),
      });
    } else {
      // each side cut on its own: two tracks, one to each ear, as loud there as the pan of the two left it
      const { name, mute, solo } = track;
      tracks.push(
        { ...track, pan: -1, gain: track.gain * Math.min(1, 1 - track.pan) },
        { ...right, name, mute, solo, pan: 1, gain: right.gain * Math.min(1, 1 + right.pan) },
      );
    }
  }
  return tracks;
}

/** An Audacity 3 or 4 project (`.aup3`, `.aup4`): a database with the tracks as one document and the samples in blocks. */
async function readDatabase(file: Blob) {
  const db = await openDatabase(file).catch(() => undefined);
  if (db?.application !== 'AUDY') {
    throw new AppError('format-audacity.notProject', 'Not an Audacity 3 or 4 project');
  }
  // what was not saved before a crash counts more, as in Audacity
  const row = (await db.row('autosave', 1)) ?? (await db.row('project', 1));
  const [, dict, doc] = row ?? [];
  if (!(dict instanceof Uint8Array && doc instanceof Uint8Array)) {
    throw new AppError('format-audacity.empty', 'The project was never saved');
  }
  return {
    root: readDocument(dict, doc),
    missing: false,
    async block(id: number) {
      const found = await db.row('sampleblocks', id);
      const samples = found?.at(-1);
      if (!(samples instanceof Uint8Array)) {
        throw new RangeError(`Block ${id} is missing`);
      }
      return samplesOf(found![1]!, samples);
    },
  };
}

/**
 * A project of Audacity; an old one (`.aup`) finds its sound among `files`. The samples stay where they are until they
 * are asked for. Throws `format-audacity.notProject`, `.broken`, `.empty`, or `.noFolder`.
 */
export async function readProject(file: File, files: Files = new Map()): Promise<AudacityProject> {
  const broken = (error: unknown) => (error instanceof AppError ? error : new AppError('format-audacity.broken', String(error)));
  try {
    const isOld = (await file.slice(0, 5).text()) === '<?xml';
    const { root, missing, block } = await (isOld ? readOldProject(file, files) : readDatabase(file));
    const bpm = number(root, 'time_signature_tempo') || undefined;
    const meter = [number(root, 'time_signature_upper'), number(root, 'time_signature_lower')] as const;
    const effects = [root, ...all(root, 'wavetrack')].some((e) =>
      all(e, 'effects').some((list) => isOn(list) && all(list, 'effect').some(isOn)),
    );
    return {
      rate: number(root, 'rate', 44_100),
      bpm: bpm && Math.max(20, Math.min(400, bpm)),
      meter: meter[0] >= 1 && [1, 2, 4, 8, 16, 32].includes(meter[1]) ? [Math.round(meter[0]), meter[1]] : undefined,
      tracks: tracksOf(root, bpm),
      labels: all(root, 'labeltrack')
        .flatMap((track) => all(track, 'label'))
        .map((label) => ({ t: Math.max(0, number(label, 't')), title: String(label.attributes.title ?? '') }))
        .sort((a, b) => a.t - b.t),
      leftOut: [
        ...(missing ? (['missing'] as const) : []),
        ...(effects ? (['effects'] as const) : []),
        ...(all(root, 'notetrack').length ? (['notes'] as const) : []),
        ...(all(root, 'timetrack').length ? (['speed'] as const) : []),
      ],
      async block(id) {
        try {
          return await block(id);
        } catch (error) {
          throw broken(error);
        }
      },
    };
  } catch (error) {
    throw broken(error);
  }
}
