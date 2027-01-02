import { AppError, PPQ, timelineOf, type PluginContext } from '@/plugin-api';
import type { Ear } from './ear';
import { notesIn } from './notes';
import type { Activity } from './pieces';
import { clipOf, INSTRUMENTS, type Instrument } from './write';

export interface Asked {
  clipId: string;
  instrument?: Instrument;
  sensitivity?: number;
  shortestMs?: number;
  /** Notes on sixteenths of a whole note; off: as they were played. */
  snap?: boolean;
  /** The song's tempo follows the recording. */
  beat?: boolean;
  /** A track written before, which this one takes the place of. */
  instead?: string;
}
/** `left`: notes no string has, left out of the tab. `steady`: false when a beat was asked for and none was heard. */
export interface Written {
  trackId: string;
  clipId: string;
  notes: number;
  left: number;
  steady: boolean;
}

type Song = ReturnType<PluginContext['project']['get']>;
export const recordingsOf = ({ tracks }: Song) =>
  tracks.flatMap((track) => (track.kind === 'audio' ? track.clips.map((clip) => ({ track, clip })) : []));
/** Whether the song is this recording alone: then its tempo may follow it. */
export const isAlone = ({ tracks }: Song, instead?: string) =>
  tracks.filter((t) => t.id !== instead && 'clips' in t).reduce((sum, t) => sum + ('clips' in t ? t.clips.length : 0), 0) === 1;

/** From a recording of the song to notes beside it: heard first, which takes a while, then written in one undo step. */
export function registerTranscribe(ctx: PluginContext, ear: Ear): void {
  const { store } = ctx.services.get('audio');
  const has = (id: string) => ctx.commands.list().some((c) => c.id === id);
  async function run<R>(id: string, params: unknown): Promise<R> {
    const result = await ctx.commands.execute<R>(id, params);
    if (!result.ok) {
      throw result.error;
    }
    return result.value;
  }
  function find(id: string) {
    const found = recordingsOf(ctx.project.get()).find(({ clip }) => clip.id === id);
    if (!found) {
      throw new AppError('clip.notFound', 'No audio clip has this id', { id: String(id) });
    }
    return found;
  }

  // the recording heard last: written again with other settings in a moment
  let last: { key: string; activity: Activity } | undefined;
  async function activityOf(clipId: string): Promise<Activity> {
    const { sourceId, offsetSamples, lengthSamples } = find(clipId).clip;
    const key = [sourceId, offsetSamples, lengthSamples].join();
    if (last?.key !== key) {
      const channels = await store.read(sourceId, offsetSamples, lengthSamples);
      last = { key, activity: await ear.hear(channels, (await store.info(sourceId)).sampleRate) };
    }
    return last.activity;
  }

  ctx.commands.register({
    id: 'transcribe.clip',
    title: 'transcribe.commands.clip',
    palette: false,
    description:
      'Listens to a recording in the open song (an audio clip) and writes the notes it hears on a new track beside it: a tab for `guitar`, `bass` and `ukulele`, notes for `piano` and `voice` (one note at a time, also for wind and bowed instruments). Best with one instrument alone. A draft to correct. Takes about a third of the length of the recording. Returns `trackId`, `clipId`, how many `notes`, how many no string has (`left`), and `steady`: whether a beat was found.',
    params: {
      type: 'object',
      properties: {
        clipId: { type: 'string', description: 'An audio clip of project.get' },
        instrument: { type: 'string', enum: Object.keys(INSTRUMENTS), description: 'Default: guitar' },
        sensitivity: {
          type: 'number',
          minimum: 0,
          maximum: 1,
          description: 'Default: 0.5; more writes quieter notes, and more wrong ones',
        },
        shortestMs: { type: 'number', minimum: 20, maximum: 500, description: 'Shorter notes are left out; default: 60' },
        snap: { type: 'boolean', description: 'Default: true, notes begin on sixteenths; false keeps them as played' },
        beat: {
          type: 'boolean',
          description: "Whether the song's tempo follows the recording; default: when nothing else is in the song",
        },
        instead: { type: 'string', description: 'A track written before, to take its place' },
      },
      required: ['clipId'],
    },
    run: async (p: Asked) => {
      const instrument = p?.instrument ?? 'guitar';
      const within = (v: number | undefined, lo: number, hi: number) => v === undefined || (v >= lo && v <= hi);
      if (!Object.hasOwn(INSTRUMENTS, instrument) || !within(p.sensitivity, 0, 1) || !within(p.shortestMs, 20, 500)) {
        throw new AppError('transcribe.invalid', 'An instrument of the list, a sensitivity from 0 to 1, a shortest note of 20 to 500 ms');
      }
      await activityOf(p.clipId);
      return run<Written>('transcribe.write', { ...p, instrument });
    },
  });
  ctx.commands.register({
    id: 'transcribe.write',
    title: 'transcribe.commands.clip',
    palette: false,
    remote: false,
    undoable: true,
    run: async (p: Asked & { instrument: Instrument }): Promise<Written> => {
      const { icon: _, tab, gmProgram, ...range } = INSTRUMENTS[p.instrument];
      const activity = await activityOf(p.clipId);
      const heard = notesIn(activity, { ...range, sensitivity: p.sensitivity ?? 0.5, shortestMs: p.shortestMs ?? 60 });
      if (!heard.length) {
        throw new AppError('transcribe.nothing', 'No notes heard in the recording');
      }
      let steady = true;
      if ((p.beat ?? isAlone(ctx.project.get(), p.instead)) && has('audio-tools.smartTempo')) {
        const followed = await ctx.commands.execute('audio-tools.smartTempo', { id: p.clipId });
        if (!followed.ok && followed.error.code !== 'audio-tools.noBeat') {
          throw followed.error;
        }
        steady = followed.ok;
      }
      const { track: recorded, clip } = find(p.clipId);
      const timeline = timelineOf(ctx.project.get());
      const written = clipOf(heard, timeline.ms(clip.startTick), timeline, p.snap === false ? undefined : PPQ / 4)!;
      if (p.instead !== undefined && ctx.project.get().tracks.some((t) => t.id === p.instead)) {
        await run('track.remove', { id: p.instead });
      }
      const name = ctx.i18n.t('transcribe.track', { name: recorded.name });
      const trackId = await run<string>('track.addLike', { track: { kind: 'instrument', name, instrument: { gmProgram } } });
      const clipId = await run<string>('noteClip.add', { trackId, ...written });
      const left =
        tab && has('notation-editor.fromNotes') ? await run<number>('notation-editor.fromNotes', { clipId, instrument: p.instrument }) : 0;
      return { trackId, clipId, notes: written.notes.length, left, steady };
    },
  });
}
