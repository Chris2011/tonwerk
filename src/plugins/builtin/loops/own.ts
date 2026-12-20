import { AppError, PPQ, timelineOf, type PluginContext } from '@/plugin-api';
import { scaleOf, type Loop } from './loops';

interface Kept {
  id: string;
  name: string;
  /** It has no key: it sounds the same in every one. */
  drums: boolean;
  /** The tonic (pitch class) of the major key with its notes. */
  scale: number;
  lengthTicks: number;
}
/** A clip of notes kept as a loop. */
export type NoteLoop = Kept & Loop;
/** A recording kept as a loop: a copy of its own in the audio store, cut to whole beats. */
export interface RecordedLoop extends Kept {
  sourceId: string;
  /** The tempo it was played in. */
  bpm: number;
}
export type OwnLoop = NoteLoop | RecordedLoop;
export const isRecorded = (loop: object): loop is RecordedLoop => 'sourceId' in loop;

/** A loop is a phrase, not a song: at most 16 bars. */
const MAX_BEATS = 64;
/** Short fades where a recording was cut, so that it goes round without a click (seconds). */
const EDGE_S = { in: 0.002, out: 0.005 };

const KEY = 'own';

/** The scale of the open song; one that says no key is taken to be in C major. */
export const songScale = (ctx: PluginContext): number => scaleOf(ctx.project.get().keyMap[0] ?? { tonic: 0, mode: 'major' });

/** Loops of one's own, newest first, in the plugin's storage. */
export function createOwn(ctx: PluginContext) {
  const list = () => ctx.storage.get<OwnLoop[]>(KEY, []);
  const store = (all: OwnLoop[]) => ctx.storage.set(KEY, all);
  const change = async (id: string, to: (loop: OwnLoop) => Partial<Kept>) =>
    store((await list()).map((loop) => (loop.id === id ? { ...loop, ...to(loop) } : loop)));

  type AudioClip = Extract<ReturnType<typeof ctx.project.get>['tracks'][number], { kind: 'audio' }>['clips'][number];
  /** A recording as it sounds in the song, cut – or filled up with silence – to whole beats. */
  async function record(name: string, clip: AudioClip): Promise<RecordedLoop> {
    const audio = ctx.services.get('audio').store;
    const { sampleRate } = await audio.info(clip.sourceId);
    const timeline = timelineOf(ctx.project.get());
    const start = timeline.ms(clip.startTick);
    const beats = Math.max(1, Math.round((timeline.tick(start + (clip.lengthSamples / sampleRate) * 1000) - clip.startTick) / PPQ));
    if (beats > MAX_BEATS) {
      throw new AppError('loops.tooLong', 'A loop has at most 64 beats', { max: MAX_BEATS });
    }
    const lengthTicks = beats * PPQ;
    const seconds = (timeline.ms(clip.startTick + lengthTicks) - start) / 1000;
    const frames = Math.round(seconds * sampleRate);
    const channels = (await audio.read(clip.sourceId, clip.offsetSamples, Math.min(frames, clip.lengthSamples))).map((read) => {
      const out = new Float32Array(frames);
      const fadeIn = Math.max(clip.fadeInSamples, EDGE_S.in * sampleRate);
      const fadeOut = Math.max(clip.fadeOutSamples, EDGE_S.out * sampleRate);
      const end = Math.min(frames, clip.lengthSamples);
      const gain = 10 ** (clip.gainDb / 20);
      read.forEach(
        (v, i) => (out[i] = v * gain * Math.min(1, i / fadeIn, (clip.lengthSamples - i) / fadeOut, (end - i) / (EDGE_S.out * sampleRate))),
      );
      return out;
    });
    const writer = await audio.create({ sampleRate, channels: channels.length });
    writer.write(channels);
    const source = await writer.finish();
    if (source.frames < frames) {
      throw new AppError('audio.full', 'No room for the loop');
    }
    return {
      id: crypto.randomUUID(),
      name,
      drums: false,
      scale: songScale(ctx),
      lengthTicks,
      sourceId: source.id,
      bpm: Math.round(((beats * 60) / seconds) * 100) / 100,
    };
  }
  return {
    list,
    async keep(clipId: string): Promise<string> {
      for (const track of ctx.project.get().tracks) {
        const audio = track.kind === 'audio' ? track.clips.find((c) => c.id === clipId) : undefined;
        if (audio) {
          const loop = await record(track.name, audio);
          await store([loop, ...(await list())]);
          return loop.id;
        }
        const clip = track.kind === 'instrument' ? track.clips.find((c) => c.id === clipId) : undefined;
        if (track.kind !== 'instrument' || !clip) {
          continue;
        }
        const type = ctx.services.get('instruments').forTrack(track.instrument);
        const loop: NoteLoop = {
          id: crypto.randomUUID(),
          name: clip.name ? `${track.name} – ${clip.name}` : track.name,
          // an imported track names a General MIDI program: the instrument that plays it here
          instrumentId: 'instrumentId' in track.instrument ? track.instrument.instrumentId : (type?.id ?? ''),
          drums: !!type?.drums,
          scale: songScale(ctx),
          lengthTicks: clip.lengthTicks,
          notes: clip.notes.map((n) => ({ ...n })),
        };
        await store([loop, ...(await list())]);
        return loop.id;
      }
      throw new AppError('clip.notFound', 'No clip has this id', { id: clipId });
    },
    async rename(id: string, name: string): Promise<void> {
      await change(id, (loop) => ({ name: name.trim() || loop.name }));
    },
    /** Whether a recording goes to the key of the song; a beat should not. */
    async setInKey(id: string, inKey: boolean): Promise<void> {
      await change(id, (loop) => (isRecorded(loop) ? { drums: !inKey } : {}));
    },
    async remove(id: string): Promise<void> {
      await store((await list()).filter((loop) => loop.id !== id));
    },
  };
}
