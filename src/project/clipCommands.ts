import type { CommandRegistry, JsonSchema } from '@/commands/registry';
import { AppError } from '@/shared/errors';
import type { Disposable } from '@/shared/events';
import type { ProjectStore } from './projectStore';
import { newId } from './schema';
import { timelineOf } from './timeline';
import type { AudioClip, AudioTrack, Note } from './types';

const CLIP_ID = { type: 'string', description: 'Clip id' } satisfies JsonSchema;
const START_TICK = { type: 'number', minimum: 0, description: '960 ticks a quarter note' } satisfies JsonSchema;

/** Editing audio clips. `sourceOf`: an audio source's rate and length, as clips count in its samples. */
export function registerClipCommands(
  commands: CommandRegistry,
  store: ProjectStore,
  sourceOf: (sourceId: string) => Promise<{ sampleRate: number; frames: number }>,
): Disposable[] {
  function audioTrack(id: string): AudioTrack {
    const track = store.project.tracks.find((t) => t.id === id);
    if (!track) {
      throw new AppError('track.notFound', 'Track not found', { id });
    }
    if (track.kind !== 'audio') {
      throw new AppError('track.invalidKind', 'Audio clips need an audio track', { kind: track.kind });
    }
    return track;
  }
  function find(id: string): { track: AudioTrack; clip: AudioClip } {
    for (const track of store.project.tracks) {
      const clip = track.kind === 'audio' && track.clips.find((c) => c.id === id);
      if (clip) {
        return { track: track as AudioTrack, clip };
      }
    }
    throw new AppError('clip.notFound', 'Clip not found', { id });
  }
  // in place: `filter` would put Vue's proxies into the project, and those cannot be cloned for undo
  const takeOut = (track: AudioTrack, clip: AudioClip) =>
    track.clips.splice(
      track.clips.findIndex((c) => c.id === clip.id),
      1,
    );
  /** The tick that is `samples` after the start of a clip. */
  async function tickIn(clip: AudioClip, samples: number): Promise<number> {
    const { sampleRate: rate } = await sourceOf(clip.sourceId);
    const timeline = timelineOf(store.project);
    return timeline.tick(timeline.ms(clip.startTick) + (samples / rate) * 1000);
  }

  return [
    commands.register({
      id: 'clip.add',
      title: 'commands.clipAdd',
      palette: false,
      undoable: true,
      description: 'Puts audio of the audio store on an audio track; returns the id of the clip.',
      params: {
        type: 'object',
        properties: {
          trackId: { type: 'string' },
          sourceId: { type: 'string', description: 'Id in the audio store' },
          startTick: START_TICK,
          offsetSamples: { type: 'integer', minimum: 0, description: 'Where in the audio the clip begins' },
          lengthSamples: { type: 'integer', minimum: 1 },
        },
        required: ['trackId', 'sourceId', 'startTick', 'lengthSamples'],
      },
      run: (p: { trackId: string; sourceId: string; startTick: number; offsetSamples?: number; lengthSamples: number }) => {
        const track = audioTrack(p?.trackId);
        const offsetSamples = p.offsetSamples ?? 0;
        if (!(p.startTick >= 0 && offsetSamples >= 0 && p.lengthSamples > 0)) {
          throw new AppError('clip.invalid', 'A clip needs a start, an offset and a length');
        }
        const id = newId();
        const { sourceId, startTick, lengthSamples } = p;
        track.clips.push({ id, sourceId, startTick, offsetSamples, lengthSamples, gainDb: 0, fadeInSamples: 0, fadeOutSamples: 0 });
        return id;
      },
    }),
    commands.register({
      id: 'noteClip.add',
      title: 'commands.noteClipAdd',
      palette: false,
      undoable: true,
      description:
        'Puts notes on an instrument track as a clip; note ticks count from the clip start, 960 a quarter note. Returns the id of the clip.',
      params: {
        type: 'object',
        properties: {
          trackId: { type: 'string' },
          startTick: START_TICK,
          lengthTicks: { type: 'number', minimum: 1, description: 'Default: to the end of the last note' },
          notes: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                tick: { type: 'number', minimum: 0 },
                durationTicks: { type: 'number', minimum: 1 },
                pitch: { type: 'integer', minimum: 0, maximum: 127 },
                velocity: { type: 'integer', minimum: 1, maximum: 127 },
              },
              required: ['tick', 'durationTicks', 'pitch'],
            },
          },
        },
        required: ['trackId', 'startTick', 'notes'],
      },
      run: (p: { trackId: string; startTick: number; lengthTicks?: number; notes: (Omit<Note, 'velocity'> & { velocity?: number })[] }) => {
        const track = store.project.tracks.find((t) => t.id === p?.trackId);
        if (!track) {
          throw new AppError('track.notFound', 'Track not found', { id: String(p?.trackId) });
        }
        if (track.kind !== 'instrument') {
          throw new AppError('track.invalidKind', 'Notes need an instrument track', { kind: track.kind });
        }
        const notes = (Array.isArray(p.notes) ? p.notes : []).map(({ tick, durationTicks, pitch, velocity = 100 }) => ({
          tick: Number(tick),
          durationTicks: Number(durationTicks),
          pitch: Math.round(Number(pitch)),
          velocity: Math.round(Number(velocity)),
        }));
        const fine = (n: Note) =>
          n.tick >= 0 && n.durationTicks > 0 && n.pitch >= 0 && n.pitch <= 127 && n.velocity >= 1 && n.velocity <= 127;
        const lengthTicks = p.lengthTicks ?? Math.max(0, ...notes.map((n) => n.tick + n.durationTicks));
        if (!(p.startTick >= 0 && lengthTicks > 0) || !notes.every(fine)) {
          throw new AppError('clip.invalid', 'Notes need a time, a length and a pitch');
        }
        const id = newId();
        track.clips.push({ id, startTick: p.startTick, lengthTicks, notes });
        return id;
      },
    }),
    commands.register({
      id: 'clip.move',
      title: 'commands.clipMove',
      palette: false,
      undoable: true,
      description: 'Moves an audio clip to another time, and to another audio track if `trackId` is given.',
      params: {
        type: 'object',
        properties: { id: CLIP_ID, startTick: START_TICK, trackId: { type: 'string' } },
        required: ['id', 'startTick'],
      },
      run: (p: { id: string; startTick: number; trackId?: string }) => {
        const { track, clip } = find(p?.id);
        if (!(p.startTick >= 0)) {
          throw new AppError('clip.invalid', 'A clip cannot begin before the song');
        }
        if (p.trackId !== undefined && p.trackId !== track.id) {
          const target = audioTrack(p.trackId);
          takeOut(track, clip);
          target.clips.push(clip);
        }
        clip.startTick = p.startTick;
      },
    }),
    commands.register({
      id: 'clip.set',
      title: 'commands.clipSet',
      palette: false,
      undoable: true,
      description:
        'Changes an audio clip: where it begins in the song and in its audio, how long it is, its fades (all in samples of its audio) and its volume.',
      params: {
        type: 'object',
        properties: {
          id: CLIP_ID,
          startTick: START_TICK,
          offsetSamples: { type: 'integer', minimum: 0 },
          lengthSamples: { type: 'integer', minimum: 1 },
          fadeInSamples: { type: 'integer', minimum: 0 },
          fadeOutSamples: { type: 'integer', minimum: 0 },
          gainDb: { type: 'number', minimum: -60, maximum: 12 },
        },
        required: ['id'],
      },
      run: async (p: { id: string } & Partial<Omit<AudioClip, 'id' | 'sourceId'>>) => {
        const { clip } = find(p?.id);
        const keys = ['startTick', 'offsetSamples', 'lengthSamples', 'fadeInSamples', 'fadeOutSamples', 'gainDb'] as const;
        const next = { ...clip };
        for (const key of keys) {
          if (p[key] !== undefined) {
            next[key] = Number(p[key]);
          }
        }
        const { frames } = await sourceOf(clip.sourceId);
        const whole = [next.offsetSamples, next.lengthSamples, next.fadeInSamples, next.fadeOutSamples].every(Number.isInteger);
        if (
          !whole ||
          !(next.startTick >= 0 && next.offsetSamples >= 0 && next.lengthSamples > 0) ||
          next.offsetSamples + next.lengthSamples > frames ||
          !(next.fadeInSamples >= 0 && next.fadeOutSamples >= 0 && next.fadeInSamples + next.fadeOutSamples <= next.lengthSamples) ||
          !(next.gainDb >= -60 && next.gainDb <= 12)
        ) {
          throw new AppError('clip.invalid', 'The clip would not fit its audio', { id: clip.id });
        }
        Object.assign(clip, next);
      },
    }),
    commands.register({
      id: 'clip.split',
      title: 'commands.clipSplit',
      palette: false,
      undoable: true,
      description: 'Cuts an audio clip in two, `atSamples` after its start; returns the id of the second part.',
      params: { type: 'object', properties: { id: CLIP_ID, atSamples: { type: 'integer', minimum: 1 } }, required: ['id', 'atSamples'] },
      run: async (p: { id: string; atSamples: number }) => {
        const { track, clip } = find(p?.id);
        const at = Math.round(p.atSamples);
        if (!(at > 0 && at < clip.lengthSamples)) {
          throw new AppError('clip.invalidSplit', 'The cut must lie inside the clip');
        }
        const second: AudioClip = {
          ...clip,
          id: newId(),
          startTick: await tickIn(clip, at),
          offsetSamples: clip.offsetSamples + at,
          lengthSamples: clip.lengthSamples - at,
          fadeInSamples: 0,
          fadeOutSamples: Math.min(clip.fadeOutSamples, clip.lengthSamples - at),
        };
        clip.lengthSamples = at;
        clip.fadeInSamples = Math.min(clip.fadeInSamples, at);
        clip.fadeOutSamples = 0;
        track.clips.push(second);
        return second.id;
      },
    }),
    commands.register({
      id: 'clip.copy',
      title: 'commands.clipCopy',
      palette: false,
      undoable: true,
      description: 'Copies an audio clip on its track: to `startTick`, or right behind it. Returns the id of the copy.',
      params: { type: 'object', properties: { id: CLIP_ID, startTick: START_TICK }, required: ['id'] },
      run: async (p: { id: string; startTick?: number }) => {
        const { track, clip } = find(p?.id);
        const startTick = p.startTick ?? (await tickIn(clip, clip.lengthSamples));
        if (!(startTick >= 0)) {
          throw new AppError('clip.invalid', 'A clip cannot begin before the song');
        }
        const copy = { ...clip, id: newId(), startTick };
        track.clips.push(copy);
        return copy.id;
      },
    }),
    commands.register({
      id: 'clip.remove',
      title: 'commands.clipRemove',
      palette: false,
      undoable: true,
      description: 'Removes an audio clip from its track. The recording itself is kept, so undo brings it back.',
      params: { type: 'object', properties: { id: CLIP_ID }, required: ['id'] },
      run: (p: { id: string }) => {
        const { track, clip } = find(p?.id);
        takeOut(track, clip);
      },
    }),
  ];
}
