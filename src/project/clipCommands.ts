import type { CommandRegistry, JsonSchema } from '@/commands/registry';
import { AppError } from '@/shared/errors';
import type { Disposable } from '@/shared/events';
import { originOf } from './layClips';
import type { ProjectStore } from './projectStore';
import { tabFrom } from './tabCommands';
import { COMP_FADE_MS, compClips, paint } from './comp';
import { createTrack, newId } from './schema';
import { timelineOf } from './timeline';
import type { Articulation, AudioClip, AudioTrack, CompPart, Hand, InstrumentTrack, Lyric, Note, NoteClip } from './types';

const CLIP_ID = { type: 'string', description: 'Clip id' } satisfies JsonSchema;
const START_TICK = { type: 'number', minimum: 0, description: '960 ticks a quarter note' } satisfies JsonSchema;
/** Where a punch meets the take around it, each side fades over this long (ms). */
const PUNCH_FADE_MS = 10;
const ARTICULATIONS: Articulation[] = ['staccato', 'legato', 'pizzicato'];
const HANDS: Hand[] = ['right', 'left'];
const NOTES = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      tick: { type: 'number', minimum: 0 },
      durationTicks: { type: 'number', minimum: 1 },
      pitch: { type: 'integer', minimum: 0, maximum: 127 },
      velocity: { type: 'integer', minimum: 1, maximum: 127, description: 'Default 100' },
      articulation: { type: 'string', enum: ARTICULATIONS, description: 'How it is played; legato binds it to the next note' },
      hand: { type: 'string', enum: HANDS, description: 'Staff of a piano; by the pitch if left out' },
    },
    required: ['tick', 'durationTicks', 'pitch'],
  },
} satisfies JsonSchema;

/** Notes as given by a caller, checked: each needs a time, a length, a pitch 0–127 and a velocity 1–127. */
function notesFrom(given: unknown): Note[] {
  const notes = (Array.isArray(given) ? given : []).map(
    ({ tick, durationTicks, pitch, velocity = 100, articulation, hand }: Partial<Note>) => ({
      tick: Number(tick),
      durationTicks: Number(durationTicks),
      pitch: Math.round(Number(pitch)),
      velocity: Math.round(Number(velocity)),
      ...(ARTICULATIONS.includes(articulation!) && { articulation }),
      ...(HANDS.includes(hand!) && { hand }),
    }),
  );
  const fine = (n: Note) => n.tick >= 0 && n.durationTicks > 0 && n.pitch >= 0 && n.pitch <= 127 && n.velocity >= 1 && n.velocity <= 127;
  if (!notes.every(fine)) {
    throw new AppError('clip.invalid', 'Notes need a time, a length and a pitch');
  }
  return notes;
}

const LYRICS = {
  type: 'array',
  description: 'Syllables, each at the tick of its note, from the clip start; a space behind the last one of a word',
  items: {
    type: 'object',
    properties: {
      tick: { type: 'number', minimum: 0 },
      text: { type: 'string' },
      line: { type: 'boolean', description: 'A new line of the song text begins here' },
      verse: { type: 'integer', minimum: 1, description: 'Which verse it belongs to, when the melody is sung more than once' },
    },
    required: ['tick', 'text'],
  },
} satisfies JsonSchema;

function lyricsFrom(given: unknown): Lyric[] {
  const lyrics = (Array.isArray(given) ? given : []).map(({ tick, text, line, verse }: Partial<Lyric>) => ({
    tick: Number(tick),
    text: String(text ?? ''),
    ...(line && { line: true }),
    ...(Number(verse) > 1 && { verse: Math.floor(Number(verse)) }),
  }));
  if (!lyrics.every((l) => l.tick >= 0 && l.text)) {
    throw new AppError('clip.invalid', 'Words need a time and a text');
  }
  return lyrics;
}

/** A clip of notes as given by a caller. */
interface GivenClip {
  id?: string;
  name?: string;
  startTick: number;
  lengthTicks?: number;
  notes: unknown;
  made?: NoteClip['made'];
  tab?: unknown;
}
/** A new clip from it, checked. */
function noteClipFrom({ name, startTick, lengthTicks, notes: given, made, tab }: GivenClip): NoteClip {
  const notes = notesFrom(given);
  const length = lengthTicks ?? Math.max(0, ...notes.map((n) => n.tick + n.durationTicks));
  if (!(startTick >= 0 && length > 0)) {
    throw new AppError('clip.invalid', 'A clip needs a start and a length');
  }
  return {
    id: newId(),
    ...(name && { name: String(name) }),
    startTick,
    lengthTicks: length,
    notes,
    ...(typeof made?.by === 'string' && originOf({ made })),
    ...(tab !== undefined && { tab: tabFrom(tab) }),
  };
}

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
  function instrumentTrack(id: string): InstrumentTrack {
    const track = store.project.tracks.find((t) => t.id === id);
    if (!track) {
      throw new AppError('track.notFound', 'Track not found', { id: String(id) });
    }
    if (track.kind !== 'instrument') {
      throw new AppError('track.invalidKind', 'Notes need an instrument track', { kind: track.kind });
    }
    return track;
  }
  type Found = { track: AudioTrack; clip: AudioClip; audio: true } | { track: InstrumentTrack; clip: NoteClip; audio: false };
  /** A clip of either kind, with its track. */
  function findAny(id: string): Found {
    for (const track of store.project.tracks) {
      if (track.kind === 'audio' || track.kind === 'instrument') {
        const clip = (track.clips as (AudioClip | NoteClip)[]).find((c) => c.id === id);
        if (clip) {
          return { track, clip, audio: track.kind === 'audio' } as Found;
        }
      }
    }
    throw new AppError('clip.notFound', 'Clip not found', { id });
  }
  /** An audio clip, with its track. */
  function find(id: string): { track: AudioTrack; clip: AudioClip } {
    const found = findAny(id);
    if (!found.audio) {
      throw new AppError('clip.notFound', 'No audio clip has this id', { id });
    }
    return found;
  }
  // in place: `filter` would put Vue's proxies into the project, and those cannot be cloned for undo
  const takeOut = ({ track, clip }: Pick<Found, 'track' | 'clip'>) =>
    (track.clips as unknown[]).splice(
      (track.clips as { id: string }[]).findIndex((c) => c.id === clip.id),
      1,
    );
  /** A take plays: a copy of its clips is what the track plays. */
  function choose(track: AudioTrack, takeId: string): void {
    const take = track.takes?.find((t) => t.id === takeId);
    if (!take) {
      throw new AppError('take.notFound', 'Take not found', { id: takeId });
    }
    track.clips.splice(0, track.clips.length, ...take.clips.map((clip) => ({ ...clip, id: newId() })));
    track.activeTake = takeId;
    delete track.comp;
  }
  /** The comp plays: its clips built from the takes. */
  async function playComp(track: AudioTrack): Promise<void> {
    const sources = [...new Set((track.takes ?? []).flatMap((take) => take.clips.map((c) => c.sourceId)))];
    const rates = new Map(await Promise.all(sources.map(async (id) => [id, (await sourceOf(id)).sampleRate] as const)));
    const clock = timelineOf(store.project);
    const clips = compClips(track.takes ?? [], track.comp ?? [], track.compFadeMs ?? COMP_FADE_MS, clock, (id) => rates.get(id)!, newId);
    track.clips.splice(0, track.clips.length, ...clips);
    delete track.activeTake;
  }
  /** Where a take lies in the song, in ticks. */
  async function spanOf(take: { clips: AudioClip[] }): Promise<CompPart[]> {
    const clock = timelineOf(store.project);
    return Promise.all(
      take.clips.map(async (clip) => ({
        takeId: '',
        startTick: clip.startTick,
        endTick: clock.tick(clock.ms(clip.startTick) + (clip.lengthSamples / (await sourceOf(clip.sourceId)).sampleRate) * 1000),
      })),
    );
  }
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
      id: 'clip.punch',
      title: 'commands.clipPunch',
      palette: false,
      undoable: true,
      description:
        'Puts a recording over a time of an audio track (punch in and out): what played there gives way, with short crossfades at both edges. `offsetSamples` is where `startTick` lies in the recording. Returns the id of the clip.',
      params: {
        type: 'object',
        properties: {
          trackId: { type: 'string' },
          sourceId: { type: 'string' },
          startTick: START_TICK,
          endTick: START_TICK,
          offsetSamples: { type: 'integer', minimum: 0 },
        },
        required: ['trackId', 'sourceId', 'startTick', 'endTick', 'offsetSamples'],
      },
      run: async (p: { trackId: string; sourceId: string; startTick: number; endTick: number; offsetSamples: number }) => {
        const track = audioTrack(p?.trackId);
        if (!(p.startTick >= 0 && p.endTick > p.startTick && p.offsetSamples >= 0)) {
          throw new AppError('clip.invalid', 'A punch needs a time and where it lies in the recording');
        }
        const timeline = timelineOf(store.project);
        const { sampleRate: rate, frames } = await sourceOf(p.sourceId);
        const half = PUNCH_FADE_MS / 2;
        const [from, to] = [timeline.ms(p.startTick), timeline.ms(p.endTick)];
        // the recording reaches half a fade over each edge, as far as it has audio there
        const before = Math.min(Math.round((half / 1000) * rate), p.offsetSamples);
        const offsetSamples = p.offsetSamples - before;
        const lengthSamples = Math.min(
          frames - offsetSamples,
          Math.round(((to - from) / 1000) * rate) + before + Math.round((half / 1000) * rate),
        );
        if (lengthSamples <= before) {
          throw new AppError('clip.invalid', 'The recording does not reach that time');
        }
        // what played there gives way: kept up to half a fade into the punch on each side
        const [a, b] = [from + half, to - half];
        const fade = (r: number) => Math.round((PUNCH_FADE_MS / 1000) * r);
        for (const clip of [...track.clips]) {
          const r = (await sourceOf(clip.sourceId)).sampleRate;
          const start = timeline.ms(clip.startTick);
          const end = start + (clip.lengthSamples / r) * 1000;
          if (end <= a || start >= b) {
            continue;
          }
          if (end > b) {
            const cut = Math.round(((b - start) / 1000) * r);
            track.clips.push({
              ...clip,
              id: newId(),
              startTick: timeline.tick(b),
              offsetSamples: clip.offsetSamples + cut,
              lengthSamples: clip.lengthSamples - cut,
              fadeInSamples: fade(r),
            });
          }
          if (start < a) {
            clip.lengthSamples = Math.round(((a - start) / 1000) * r);
            clip.fadeOutSamples = Math.min(clip.lengthSamples, fade(r));
            clip.fadeInSamples = Math.min(clip.fadeInSamples, clip.lengthSamples);
          } else {
            takeOut({ track, clip });
          }
        }
        const id = newId();
        track.clips.push({
          id,
          sourceId: p.sourceId,
          startTick: timeline.tick(from - (before / rate) * 1000),
          offsetSamples,
          lengthSamples,
          gainDb: 0,
          fadeInSamples: before ? fade(rate) : 0,
          fadeOutSamples: Math.min(lengthSamples, fade(rate)),
        });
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
          notes: NOTES,
        },
        required: ['trackId', 'startTick', 'notes'],
      },
      run: (p: GivenClip & { trackId: string }) => {
        const track = instrumentTrack(p?.trackId);
        const clip = noteClipFrom(p);
        track.clips.push(clip);
        return clip.id;
      },
    }),
    commands.register({
      id: 'noteClip.setAll',
      title: 'commands.noteClipSetAll',
      palette: false,
      undoable: true,
      description:
        'Puts these clips on an instrument track in place of all it has (a part laid out anew). A clip with the `id` of one on the track stays that one. With `lyrics` the words of the track are replaced too (ticks of the song). Returns the ids.',
      params: {
        type: 'object',
        properties: {
          trackId: { type: 'string' },
          clips: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: CLIP_ID,
                name: { type: 'string' },
                startTick: START_TICK,
                lengthTicks: { type: 'number', minimum: 1 },
                notes: NOTES,
                tab: { type: 'object', description: 'How it is written for strings, as `project.get` gives it' },
                made: { type: 'object', description: 'The plugin that made it (`by`) and what it needs to play it again (`how`)' },
              },
              required: ['startTick', 'notes'],
            },
          },
          lyrics: LYRICS,
        },
        required: ['trackId', 'clips'],
      },
      run: (p: { trackId: string; clips: GivenClip[]; lyrics?: unknown }) => {
        const track = instrumentTrack(p?.trackId);
        const lyrics = p.lyrics === undefined ? track.lyrics : lyricsFrom(p.lyrics);
        const free = new Set(track.clips.map((c) => c.id));
        const clips = (Array.isArray(p.clips) ? p.clips : []).map((given) => ({
          ...noteClipFrom(given),
          // each id once, and none of another track
          ...(given.id !== undefined && free.delete(given.id) && { id: given.id }),
        }));
        track.clips.splice(0, track.clips.length, ...clips);
        if (lyrics?.length) {
          track.lyrics = lyrics;
        } else {
          delete track.lyrics;
        }
        return clips.map((c) => c.id);
      },
    }),
    commands.register({
      id: 'noteClip.setNotes',
      title: 'commands.noteClipSetNotes',
      palette: false,
      undoable: true,
      description:
        'Replaces the notes of a note clip (ticks from the clip start, 960 a quarter note); the clip grows to its last note, or to `lengthTicks`. With `lyrics` the words sung in the clip too; without, they stay.',
      params: {
        type: 'object',
        properties: { id: CLIP_ID, notes: NOTES, lengthTicks: { type: 'number', minimum: 1 }, lyrics: LYRICS },
        required: ['id', 'notes'],
      },
      run: (p: { id: string; notes: unknown; lengthTicks?: number; lyrics?: unknown }) => {
        const found = findAny(p?.id);
        if (found.audio) {
          throw new AppError('clip.notFound', 'No note clip has this id', { id: p.id });
        }
        const notes = notesFrom(p.notes);
        const end = Math.max(0, ...notes.map((n) => n.tick + n.durationTicks));
        const lengthTicks = Math.max(Number(p.lengthTicks ?? found.clip.lengthTicks), end);
        if (!(lengthTicks > 0)) {
          throw new AppError('clip.invalid', 'A clip needs a length');
        }
        if (p.lyrics !== undefined) {
          const { startTick, lengthTicks: length } = found.clip;
          const words = lyricsFrom(p.lyrics).map((l) => ({ ...l, tick: l.tick + startTick }));
          const others = (found.track.lyrics ?? []).filter((l) => l.tick < startTick || l.tick >= startTick + length);
          const all = [...others.map((l) => ({ ...l })), ...words].sort((a, b) => a.tick - b.tick);
          if (all.length) {
            found.track.lyrics = all;
          } else {
            delete found.track.lyrics;
          }
        }
        found.clip.notes = notes;
        // somebody's own now
        delete found.clip.made;
        delete found.clip.tab;
        found.clip.lengthTicks = lengthTicks;
      },
    }),
    commands.register({
      id: 'takes.add',
      title: 'commands.takesAdd',
      palette: false,
      undoable: true,
      description:
        'Adds takes – passes of a loop, parts of one recording – to an audio track (a new one without `trackId`); the last plays. Returns the track id.',
      params: {
        type: 'object',
        properties: {
          trackId: { type: 'string' },
          name: { type: 'string', description: 'Name of a new track' },
          sourceId: { type: 'string' },
          startTick: START_TICK,
          passes: {
            type: 'array',
            items: {
              type: 'object',
              properties: { offsetSamples: { type: 'integer' }, lengthSamples: { type: 'integer' } },
              required: ['offsetSamples', 'lengthSamples'],
            },
          },
        },
        required: ['sourceId', 'startTick', 'passes'],
      },
      run: (p: {
        trackId?: string;
        name?: string;
        sourceId: string;
        startTick: number;
        passes: { offsetSamples: number; lengthSamples: number }[];
      }) => {
        const passes = (Array.isArray(p?.passes) ? p.passes : []).filter((pass) => pass.offsetSamples >= 0 && pass.lengthSamples > 0);
        if (!passes.length || !(p.startTick >= 0) || !p.sourceId) {
          throw new AppError('clip.invalid', 'Takes need a recording and at least one pass');
        }
        let track: AudioTrack;
        if (p.trackId) {
          track = audioTrack(p.trackId);
        } else {
          track = createTrack('audio', p.name ?? 'Takes', store.project.tracks.length) as AudioTrack;
          store.project.tracks.push(track);
          track = store.project.tracks.at(-1) as AudioTrack;
        }
        const takes = (track.takes ??= []);
        for (const pass of passes) {
          const clip = {
            id: newId(),
            sourceId: p.sourceId,
            startTick: p.startTick,
            ...pass,
            gainDb: 0,
            fadeInSamples: 0,
            fadeOutSamples: 0,
          };
          takes.push({ id: newId(), name: `Take ${takes.length + 1}`, clips: [clip] });
        }
        choose(track, takes.at(-1)!.id);
        return track.id;
      },
    }),
    commands.register({
      id: 'takes.choose',
      title: 'commands.takesChoose',
      palette: false,
      undoable: true,
      description: 'Plays another take of an audio track: its clips take the place of what played.',
      params: { type: 'object', properties: { trackId: { type: 'string' }, takeId: { type: 'string' } }, required: ['trackId', 'takeId'] },
      run: (p: { trackId: string; takeId: string }) => choose(audioTrack(p?.trackId), p.takeId),
    }),
    commands.register({
      id: 'takes.comp',
      title: 'commands.takesComp',
      palette: false,
      undoable: true,
      description:
        'Plays a time of the song from another take: the comp of the track takes that part from it, crossfaded with its neighbours.',
      params: {
        type: 'object',
        properties: { trackId: { type: 'string' }, takeId: { type: 'string' }, startTick: START_TICK, endTick: START_TICK },
        required: ['trackId', 'takeId', 'startTick', 'endTick'],
      },
      run: async (p: { trackId: string; takeId: string; startTick: number; endTick: number }) => {
        const track = audioTrack(p?.trackId);
        if (!track.takes?.some((take) => take.id === p.takeId)) {
          throw new AppError('take.notFound', 'Take not found', { id: p.takeId });
        }
        if (!(p.startTick >= 0) || !(p.endTick > p.startTick)) {
          throw new AppError('clip.invalid', 'A part needs a start before its end');
        }
        let comp = track.comp;
        const playing = track.takes.find((take) => take.id === track.activeTake);
        if (!comp && playing) {
          comp = (await spanOf(playing)).map((part) => ({ ...part, takeId: playing.id }));
        }
        track.comp = paint(comp ?? [], { takeId: p.takeId, startTick: p.startTick, endTick: p.endTick });
        await playComp(track);
      },
    }),
    commands.register({
      id: 'takes.fade',
      title: 'commands.takesFade',
      palette: false,
      undoable: true,
      description: 'Sets how long the parts of a comp crossfade where they meet, in milliseconds.',
      params: {
        type: 'object',
        properties: { trackId: { type: 'string' }, fadeMs: { type: 'number', minimum: 0, maximum: 500 } },
        required: ['trackId', 'fadeMs'],
      },
      merge: (p: { trackId: string }) => `takes.fade:${p?.trackId}`,
      run: async (p: { trackId: string; fadeMs: number }) => {
        const track = audioTrack(p?.trackId);
        if (!(p.fadeMs >= 0 && p.fadeMs <= 500)) {
          throw new AppError('clip.invalid', 'A crossfade lasts 0 to 500 ms');
        }
        track.compFadeMs = p.fadeMs;
        if (track.comp) {
          await playComp(track);
        }
      },
    }),
    commands.register({
      id: 'takes.remove',
      title: 'commands.takesRemove',
      palette: false,
      undoable: true,
      description:
        'Removes a take; when it was playing, the one before it plays (or nothing, when none is left). Its parts leave the comp.',
      params: { type: 'object', properties: { trackId: { type: 'string' }, takeId: { type: 'string' } }, required: ['trackId', 'takeId'] },
      run: async (p: { trackId: string; takeId: string }) => {
        const track = audioTrack(p?.trackId);
        const takes = track.takes ?? [];
        const at = takes.findIndex((take) => take.id === p.takeId);
        if (at < 0) {
          throw new AppError('take.notFound', 'Take not found', { id: p.takeId });
        }
        takes.splice(at, 1);
        // the time of its parts goes to the part before (or after) it, so no silence is left
        let comp = track.comp?.filter((part) => part.takeId !== p.takeId).map((part) => ({ ...part }));
        for (const gone of track.comp?.filter((part) => part.takeId === p.takeId) ?? []) {
          const next = comp?.find((part) => part.endTick === gone.startTick) ?? comp?.find((part) => part.startTick === gone.endTick);
          if (comp && next) {
            comp = paint(comp, { takeId: next.takeId, startTick: gone.startTick, endTick: gone.endTick });
          }
        }
        if (comp?.length) {
          track.comp = comp;
          await playComp(track);
        } else if (track.activeTake === p.takeId || comp) {
          const next = takes[Math.max(0, at - 1)];
          if (next) {
            choose(track, next.id);
          } else {
            track.clips.splice(0, track.clips.length);
            delete track.activeTake;
            delete track.comp;
          }
        }
      },
    }),
    commands.register({
      id: 'clip.move',
      title: 'commands.clipMove',
      palette: false,
      undoable: true,
      description: 'Moves a clip to another time, and to another track of its kind if `trackId` is given.',
      params: {
        type: 'object',
        properties: { id: CLIP_ID, startTick: START_TICK, trackId: { type: 'string' } },
        required: ['id', 'startTick'],
      },
      run: (p: { id: string; startTick: number; trackId?: string }) => {
        const found = findAny(p?.id);
        if (!(p.startTick >= 0)) {
          throw new AppError('clip.invalid', 'A clip cannot begin before the song');
        }
        if (p.trackId !== undefined && p.trackId !== found.track.id) {
          const target = store.project.tracks.find((t) => t.id === p.trackId);
          if (!target) {
            throw new AppError('track.notFound', 'Track not found', { id: p.trackId });
          }
          if (target.kind !== found.track.kind) {
            throw new AppError('track.invalidKind', 'A clip goes only to a track of its kind', { kind: target.kind });
          }
          takeOut(found);
          (target.clips as unknown[]).push(found.clip);
        }
        found.clip.startTick = p.startTick;
      },
    }),
    commands.register({
      id: 'clip.set',
      title: 'commands.clipSet',
      palette: false,
      undoable: true,
      description:
        'Changes an audio clip: where it begins in the song and in its audio, how long it is, its fades (all in samples of its audio), its volume, and whether it keeps its speed when the tempo changes (`fixedTempo`).',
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
          fixedTempo: { type: 'boolean' },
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
        if (p.fixedTempo !== undefined) {
          if (p.fixedTempo) {
            clip.fixedTempo = true;
          } else {
            delete clip.fixedTempo;
          }
        }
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
      description: 'Copies a clip on its track: to `startTick`, or right behind it. Returns the id of the copy.',
      params: { type: 'object', properties: { id: CLIP_ID, startTick: START_TICK }, required: ['id'] },
      run: async (p: { id: string; startTick?: number }) => {
        const found = findAny(p?.id);
        const behind = found.audio ? await tickIn(found.clip, found.clip.lengthSamples) : found.clip.startTick + found.clip.lengthTicks;
        const startTick = p.startTick ?? behind;
        if (!(startTick >= 0)) {
          throw new AppError('clip.invalid', 'A clip cannot begin before the song');
        }
        const id = newId();
        if (found.audio) {
          found.track.clips.push({ ...found.clip, id, startTick });
        } else {
          found.track.clips.push({ ...found.clip, ...originOf(found.clip), id, startTick, notes: found.clip.notes.map((n) => ({ ...n })) });
        }
        return id;
      },
    }),
    commands.register({
      id: 'clip.remove',
      title: 'commands.clipRemove',
      palette: false,
      undoable: true,
      description: 'Removes a clip from its track. A recording itself is kept, so undo brings it back.',
      params: { type: 'object', properties: { id: CLIP_ID }, required: ['id'] },
      run: (p: { id: string }) => {
        takeOut(findAny(p?.id));
      },
    }),
  ];
}
