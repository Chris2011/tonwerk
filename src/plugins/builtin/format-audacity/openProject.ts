import { AppError, timelineOf, type Project, type ServiceMap } from '@/plugin-api';
import type { Files } from './readOldProject';
import { readProject, type AudacityTrack, type Clip, type LeftOut } from './readProject';
import { heard, isPlain, soundOf } from './sound';

/** A stretch of a recording, or of silence, as the sound editor puts them one after the other. */
interface Piece {
  sourceId?: string;
  offset: number;
  length: number;
}

export interface Opened {
  leftOut: LeftOut[];
  /** One track and nothing else, for the sound editor. */
  sound?: { name: string; sampleRate: number; channels: number; pieces: Piece[] };
  /** Anything more, for the studio. */
  song?: Project;
}

/** What a track's fader reaches (dB); what is louder goes before the effects. */
const FADER = { least: -96, most: 12 };

/** What every browser mixes at, and no less than instruments added later need; outside of it the song keeps its own rate. */
const RATE = { least: 44_100, most: 96_000 };

/**
 * Audacity makes the far side quieter and leaves the near one; here the far side moves over to the near one. For a mono
 * sound this place and gain give both sides the same level as there.
 */
export function panOf(pan: number): { pan: number; gain: number } {
  const place = 1 - (4 / Math.PI) * Math.atan(1 - Math.abs(pan));
  return { pan: Math.sign(pan) * place, gain: 1 / (1 + Math.sin((place * Math.PI) / 2)) };
}

/** How loud Audacity leaves the two sides of a stereo track; our panner would move one over to the other instead. */
const sidesOf = ({ pan, clips }: AudacityTrack): [left: number, right: number] | undefined =>
  pan && clips.length && clips.every((clip) => clip.channels.length === 2) ? [Math.min(1, 1 - pan), Math.min(1, 1 + pan)] : undefined;

interface PlacedClip {
  clip: Clip;
  sourceId: string;
  /** In the song, in frames of the track. */
  at: number;
  offset: number;
  length: number;
}

/**
 * An Audacity project as recordings on this device and what plays them. One track alone becomes a sound for
 * the sound editor unless `toEditor` is false. `progress` is told how much is done, 0 … 1. What was written is thrown
 * away when it fails.
 */
export async function openProject(
  file: File,
  { store }: Pick<ServiceMap['audio'], 'store'>,
  { newProject, newTrack }: Pick<ServiceMap['formats'], 'newProject' | 'newTrack'>,
  { files, toEditor = true, progress = () => {} }: { files?: Files; toEditor?: boolean; progress?: (done: number) => void } = {},
): Promise<Opened> {
  const project = await readProject(file, files);
  const { tracks, labels, leftOut } = project;
  const isHeard = (track: AudacityTrack) => (clip: Clip) => {
    const { from, to } = heard(clip, track.rate);
    return to > from;
  };
  const filled = tracks.filter((track) => track.clips.some(isHeard(track)));
  if (!filled.length) {
    throw new AppError('format-audacity.empty', 'The project holds no sound');
  }
  const only = toEditor && tracks.length === 1 && !labels.length && tracks[0]!.pan === 0;
  const name = file.name.replace(/\.[^.]+$/, '').trim() || file.name;

  /** Clips cut from one recording name the same blocks: it is written once. */
  const keyOf = (track: AudacityTrack, clip: Clip) =>
    JSON.stringify([
      track.rate,
      clip.channels,
      sidesOf(track),
      isPlain(clip) ? 0 : [clip.trimLeft, clip.trimRight, clip.stretch, clip.semitones, clip.envelope],
    ]);
  const jobs = new Map(
    filled.flatMap((track) => track.clips.filter(isHeard(track)).map((clip) => [keyOf(track, clip), { track, clip }] as const)),
  );
  const sizeOf = ({ track, clip }: { track: AudacityTrack; clip: Clip }) => {
    const { from, to } = heard(clip, track.rate);
    return clip.channels.length * (isPlain(clip) ? Math.max(...clip.channels.map((c) => c.length)) : (to - from) * clip.stretch);
  };
  const total = [...jobs.values()].reduce((sum, job) => sum + sizeOf(job), 0);
  const room = await store.free();
  if (room !== undefined && room < total * Float32Array.BYTES_PER_ELEMENT) {
    throw new AppError('audio.full', 'No room for the recordings');
  }

  const made = new Map<string, { id: string; frames: number }>();
  let done = 0;
  try {
    for (const [key, { track, clip }] of jobs) {
      const writer = await store.create({ sampleRate: track.rate, channels: clip.channels.length });
      let frames = 0;
      const gains = sidesOf(track) ?? clip.channels.map(() => (only ? track.gain : 1));
      try {
        for await (const channels of soundOf(clip, track.rate, gains, project.block)) {
          writer.write(channels);
          // the disk may be slower than the file is read
          await writer.written();
          frames += channels[0]!.length;
          done += channels[0]!.length * channels.length;
          progress(Math.min(1, done / total));
        }
      } catch (error) {
        await writer.discard().catch(() => {});
        throw error;
      }
      const source = await writer.finish();
      made.set(key, source);
      if (source.frames < frames) {
        throw new AppError('audio.full', 'No room for the recordings');
      }
    }
  } catch (error) {
    await Promise.all([...made.values()].map(({ id }) => store.remove(id).catch(() => {})));
    throw error;
  }

  /** The heard clips of a track in order; what lies before the beginning of the song is not heard. */
  const placed = (track: AudacityTrack): PlacedClip[] =>
    track.clips
      .filter(isHeard(track))
      .flatMap((clip) => {
        const { id: sourceId, frames } = made.get(keyOf(track, clip))!;
        const { from, to } = heard(clip, track.rate);
        const plain = isPlain(clip);
        const at = Math.round((clip.start + clip.trimLeft) * track.rate);
        const before = Math.max(0, -at);
        const length = (plain ? to - from : frames) - before;
        return length > 0 ? [{ clip, sourceId, at: at + before, offset: (plain ? from : 0) + before, length }] : [];
      })
      .sort((a, b) => a.at - b.at);

  if (only) {
    const [track] = tracks;
    const pieces: Piece[] = [];
    let end = 0;
    for (const { sourceId, at, offset, length } of placed(track!)) {
      // rounded to a sample, two clips that touch may overlap by one
      const over = Math.max(0, end - at);
      if (at > end) {
        pieces.push({ offset: 0, length: at - end });
      }
      if (length > over) {
        pieces.push({ sourceId, offset: offset + over, length: length - over });
        end = at + length;
      }
    }
    const channels = Math.max(...track!.clips.map((c) => c.channels.length));
    return { leftOut, sound: { name, sampleRate: track!.rate, channels, pieces } };
  }

  const song = newProject(name);
  song.meta.source = { importer: 'format-audacity', fileName: file.name };
  // mixed as there: at another rate every clip would begin a part of a sample off, and the tracks not fit as before
  if (project.rate >= RATE.least && project.rate <= RATE.most) {
    song.sampleRate = project.rate;
  }
  if (project.bpm) {
    song.tempoMap = [{ tick: 0, bpm: project.bpm }];
  }
  if (project.meter) {
    song.meterMap = [{ bar: 0, numerator: project.meter[0], denominator: project.meter[1] }];
  }
  const timeline = timelineOf(song);
  song.markers = labels.map(({ t, title }) => ({ id: crypto.randomUUID(), tick: Math.round(timeline.tick(t * 1000)), name: title }));
  song.tracks = tracks.map((track, i) => {
    const place = panOf(sidesOf(track) ? 0 : track.pan);
    const db = 20 * Math.log10(Math.max(1e-6, track.gain * place.gain));
    const volumeDb = Math.max(FADER.least, Math.min(FADER.most, db));
    return {
      ...newTrack('audio', track.name || `${i + 1}`, i),
      mute: track.mute,
      solo: track.solo,
      pan: place.pan,
      volumeDb,
      ...(db > FADER.most ? { trimDb: Math.min(24, db - FADER.most) } : {}),
      kind: 'audio' as const,
      clips: placed(track).map(({ sourceId, at, offset, length }) => ({
        id: crypto.randomUUID(),
        sourceId,
        // not rounded: clips that touch still do
        startTick: timeline.tick((at / track.rate) * 1000),
        offsetSamples: offset,
        lengthSamples: length,
        gainDb: 0,
        fadeInSamples: 0,
        fadeOutSamples: 0,
      })),
    };
  });
  return { leftOut, song };
}
