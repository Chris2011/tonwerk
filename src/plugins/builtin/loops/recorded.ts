import { AppError, PPQ, resample, stretch, timelineOf, type Instrument, type PluginContext } from '@/plugin-api';
import { shiftOf } from './loops';
import { songScale, type RecordedLoop } from './own';

/**
 * The id of a recording made from a loop: the loop, its length in frames and the semitones it was moved. It stays with
 * a clip that is cut or copied, so the clip can be moved to another key later; made twice, it is the same recording.
 */
export const madeId = (loopId: string, frames: number, semitones: number): string => `loop_${loopId}_${frames}_${semitones}`;
export function madeFrom(sourceId: string): { loopId: string; frames: number; semitones: number } | undefined {
  const [, loopId, frames, semitones] = /^loop_([\w-]+)_(\d+)_(-?\d+)$/.exec(sourceId) ?? [];
  return loopId === undefined ? undefined : { loopId, frames: Number(frames), semitones: Number(semitones) };
}

/** What plays a loop that is heard. */
export type Player = Pick<Instrument, 'play' | 'silence' | 'dispose'>;
export type MakePlayer = (context: BaseAudioContext, out: AudioNode) => Player;

/** Audio in another length and key, stretched once for both. */
export function fitted(audio: Float32Array, frames: number, semitones: number, rate: number): Float32Array {
  const ratio = 2 ** (semitones / 12);
  if (frames === audio.length && !semitones) {
    return audio;
  }
  return resample(stretch(audio, (frames * ratio) / audio.length, rate), frames);
}

/** The loops that are recordings: how they sound at a place of the song. */
export function createRecorded(ctx: PluginContext) {
  const { store } = ctx.services.get('audio');

  /** A drum stays as it is, anything else goes to the key of the song. */
  const semitonesFor = (loop: RecordedLoop) => (loop.drums ? 0 : shiftOf(loop.scale, songScale(ctx)));
  /** How long the loop lasts from a tick of the song on, in seconds. */
  function secondsAt(loop: RecordedLoop, tick: number): number {
    const timeline = timelineOf(ctx.project.get());
    return (timeline.ms(tick + loop.lengthTicks) - timeline.ms(tick)) / 1000;
  }
  async function audioOf(loop: RecordedLoop, frames: number, semitones: number) {
    const { sampleRate: rate, frames: all } = await store.info(loop.sourceId);
    const channels = await store.read(loop.sourceId, 0, all);
    return { rate, channels: channels.map((c) => fitted(c, frames, semitones, rate)) };
  }

  /** The loop as a recording of `frames`, moved by `semitones`: one made before, or a new one. */
  async function sourceOf(loop: RecordedLoop, frames: number, semitones: number): Promise<string> {
    const id = madeId(loop.id, frames, semitones);
    const there = await store.info(id).catch(() => undefined);
    // fewer frames: the app was closed while it was made
    if (there?.frames !== frames) {
      const { rate, channels } = await audioOf(loop, frames, semitones);
      await store.remove(id);
      const writer = await store.create({ sampleRate: rate, channels: channels.length }, undefined, id);
      writer.write(channels);
      if ((await writer.finish()).frames < frames) {
        throw new AppError('audio.full', 'No room for the loop');
      }
    }
    return id;
  }

  return {
    semitonesFor,
    secondsAt,
    sourceOf,
    /** The recording that plays the loop from a tick of the song on. */
    async at(loop: RecordedLoop, tick: number): Promise<{ sourceId: string; frames: number; rate: number }> {
      const { sampleRate: rate } = await store.info(loop.sourceId);
      const frames = Math.round(secondsAt(loop, tick) * rate);
      return { sourceId: await sourceOf(loop, frames, semitonesFor(loop)), frames, rate };
    },
    /** Plays the loop as if it were an instrument, whose note n is its nth beat: so it can come in on any of them. */
    async instrument(loop: RecordedLoop, seconds: number): Promise<MakePlayer> {
      const { sampleRate } = await store.info(loop.sourceId);
      const { channels, rate } = await audioOf(loop, Math.round(seconds * sampleRate), semitonesFor(loop));
      return (context, out) => {
        const buffer = context.createBuffer(channels.length, channels[0]!.length, rate);
        channels.forEach((c, i) => buffer.copyToChannel(new Float32Array(c), i));
        const beat = (buffer.duration * PPQ) / loop.lengthTicks;
        const sounding = new Set<AudioBufferSourceNode>();
        const silence = () => {
          sounding.forEach((source) => source.stop());
          sounding.clear();
        };
        return {
          play({ pitch, time, duration }) {
            const source = context.createBufferSource();
            source.buffer = buffer;
            source.connect(out);
            source.onended = () => sounding.delete(source);
            source.start(time, pitch * beat, duration);
            sounding.add(source);
          },
          silence,
          dispose: silence,
        };
      };
    },
  };
}

/** A note for each beat of a recorded loop, for its `instrument`. */
export const beatsOf = (lengthTicks: number) =>
  Array.from({ length: lengthTicks / PPQ }, (_, beat) => ({ tick: beat * PPQ, durationTicks: PPQ, pitch: beat, velocity: 100 }));
