import { AppError, GRIDS, pitchShift, stretch, timelineOf, type Grid, type PluginContext } from '@/plugin-api';
import { normaliseDb, peakOf, soundRanges } from './analyse';
import { beatsOf, bpmOf } from './beats';
import { endsOf, notesOf, pitchTrack, shiftPitch, shiftsOf, sourceOf, type NoteEdit } from './tune';
import { attacksOf, slicesOf } from './quantise';

/** Fades where silence was cut away (ms): no click at the new edges. */
const EDGE_MS = 5;

/** Tools for a clip of a recording; each one undo step, built of the core's clip commands. */
export function registerAudioTools(ctx: PluginContext): void {
  const store = ctx.services.get('audio').store;
  function find(id: string) {
    for (const track of ctx.project.get().tracks) {
      const clip = track.kind === 'audio' ? track.clips.find((c) => c.id === id) : undefined;
      if (clip) {
        return { trackId: track.id, clip: { ...clip } };
      }
    }
    throw new AppError('clip.notFound', 'No audio clip has this id', { id });
  }
  async function run<R>(id: string, params: unknown): Promise<R> {
    const result = await ctx.commands.execute<R>(id, params);
    if (!result.ok) {
      throw result.error;
    }
    return result.value;
  }
  const audioOf = async (clip: { sourceId: string; offsetSamples: number; lengthSamples: number }) => ({
    channels: await store.read(clip.sourceId, clip.offsetSamples, clip.lengthSamples),
    rate: (await store.info(clip.sourceId)).sampleRate,
  });
  const CLIP = { type: 'string', description: 'Clip id' } as const;
  type Found = ReturnType<typeof find>;
  /** New audio in the place of a clip: kept as a recording of its own, the clip's gain and fades kept. Returns the new clip id. */
  async function replaceWith({ trackId, clip }: Found, channels: Float32Array[], rate: number, swapFades = false): Promise<string> {
    const writer = await store.create({ sampleRate: rate, channels: channels.length });
    writer.write(channels);
    const source = await writer.finish();
    const id = await run<string>('clip.add', {
      trackId,
      sourceId: source.id,
      startTick: clip.startTick,
      offsetSamples: 0,
      lengthSamples: source.frames,
    });
    const [fadeIn, fadeOut] = swapFades ? [clip.fadeOutSamples, clip.fadeInSamples] : [clip.fadeInSamples, clip.fadeOutSamples];
    await run('clip.set', {
      id,
      gainDb: clip.gainDb,
      fadeInSamples: Math.min(fadeIn, source.frames),
      fadeOutSamples: Math.min(fadeOut, source.frames),
    });
    await run('clip.remove', { id: clip.id });
    return id;
  }

  ctx.commands.register({
    id: 'audio-tools.normalise',
    title: 'audio-tools.commands.normalise',
    palette: false,
    undoable: true,
    description: 'Sets the gain of an audio clip so that its loudest sample reaches `targetDb` (default −1 dB). Returns the gain.',
    params: { type: 'object', properties: { id: CLIP, targetDb: { type: 'number', minimum: -24, maximum: 0 } }, required: ['id'] },
    run: async (p: { id: string; targetDb?: number }) => {
      const { clip } = find(p?.id);
      const { channels } = await audioOf(clip);
      const gainDb = Math.max(-60, Math.min(12, Math.round(normaliseDb(peakOf(channels), p.targetDb ?? -1) * 10) / 10));
      await run('clip.set', { id: clip.id, gainDb });
      return gainDb;
    },
  });

  ctx.commands.register({
    id: 'audio-tools.reverse',
    title: 'audio-tools.commands.reverse',
    palette: false,
    undoable: true,
    description:
      'Plays an audio clip backwards: a reversed copy of its audio takes its place (the recording itself stays). Returns the new clip id.',
    params: { type: 'object', properties: { id: CLIP }, required: ['id'] },
    run: async (p: { id: string }) => {
      const found = find(p?.id);
      const { channels, rate } = await audioOf(found.clip);
      return replaceWith(
        found,
        channels.map((c) => c.slice().reverse()),
        rate,
        true,
      );
    },
  });

  ctx.commands.register({
    id: 'audio-tools.tempo',
    title: 'audio-tools.commands.tempo',
    palette: false,
    undoable: true,
    description:
      'Plays an audio clip slower or faster without changing its pitch: `percent` of its speed (50 … 200; 90 is a tenth slower). Returns the new clip id.',
    params: {
      type: 'object',
      properties: { id: CLIP, percent: { type: 'number', minimum: 50, maximum: 200 } },
      required: ['id', 'percent'],
    },
    run: async (p: { id: string; percent: number }) => {
      if (!(p?.percent >= 50 && p.percent <= 200)) {
        throw new AppError('audio-tools.invalid', 'Tempo goes from 50 to 200 %');
      }
      const found = find(p.id);
      const { channels, rate } = await audioOf(found.clip);
      return replaceWith(
        found,
        channels.map((c) => stretch(c, 100 / p.percent, rate)),
        rate,
      );
    },
  });

  ctx.commands.register({
    id: 'audio-tools.pitch',
    title: 'audio-tools.commands.pitch',
    palette: false,
    undoable: true,
    description: 'Makes an audio clip higher or lower by `semitones` (−12 … 12) without changing its length. Returns the new clip id.',
    params: {
      type: 'object',
      properties: { id: CLIP, semitones: { type: 'number', minimum: -12, maximum: 12 } },
      required: ['id', 'semitones'],
    },
    run: async (p: { id: string; semitones: number }) => {
      if (!(p?.semitones >= -12 && p.semitones <= 12) || p.semitones === 0) {
        throw new AppError('audio-tools.invalid', 'From −12 to 12 semitones, not 0');
      }
      const found = find(p.id);
      const { channels, rate } = await audioOf(found.clip);
      return replaceWith(
        found,
        channels.map((c) => pitchShift(c, p.semitones, rate)),
        rate,
      );
    },
  });

  ctx.commands.register({
    id: 'audio-tools.stripSilence',
    title: 'audio-tools.commands.stripSilence',
    palette: false,
    undoable: true,
    description:
      'Cuts the quiet parts out of an audio clip: a clip for each stretch louder than `thresholdDb` (default −50), short pauses kept. Returns how many clips there are now.',
    params: { type: 'object', properties: { id: CLIP, thresholdDb: { type: 'number', minimum: -80, maximum: -10 } }, required: ['id'] },
    run: async (p: { id: string; thresholdDb?: number }) => {
      const { trackId, clip } = find(p?.id);
      const { channels, rate } = await audioOf(clip);
      const ranges = soundRanges(channels, rate, { thresholdDb: p.thresholdDb ?? -50 });
      if (!ranges.length) {
        throw new AppError('audio-tools.allSilent', 'The clip is silent all through');
      }
      if (ranges.length === 1 && ranges[0]!.start === 0 && ranges[0]!.end === clip.lengthSamples) {
        return 1;
      }
      const timeline = timelineOf(ctx.project.get());
      const fade = Math.round((EDGE_MS / 1000) * rate);
      for (const { start, end } of ranges) {
        const startTick = timeline.tick(timeline.ms(clip.startTick) + (start / rate) * 1000);
        const id = await run<string>('clip.add', {
          trackId,
          sourceId: clip.sourceId,
          startTick,
          offsetSamples: clip.offsetSamples + start,
          lengthSamples: end - start,
        });
        await run('clip.set', {
          id,
          gainDb: clip.gainDb,
          fadeInSamples: start === 0 ? clip.fadeInSamples : fade,
          fadeOutSamples: end === clip.lengthSamples ? clip.fadeOutSamples : fade,
        });
      }
      await run('clip.remove', { id: clip.id });
      return ranges.length;
    },
  });

  ctx.commands.register({
    id: 'audio-tools.quantise',
    title: 'audio-tools.commands.quantise',
    palette: false,
    undoable: true,
    description:
      'Puts the notes of an audio clip on the beat: cut at every attack, each piece moved to the nearest line of `grid` (bar, beat, half, quarter; default quarter). `sensitivity` 1.2 … 2.5 (higher: only hard attacks). Returns how many pieces.',
    params: {
      type: 'object',
      properties: {
        id: CLIP,
        grid: { type: 'string', enum: GRIDS.filter((g) => g !== 'off') },
        sensitivity: { type: 'number', minimum: 1.2, maximum: 2.5 },
      },
      required: ['id'],
    },
    run: async (p: { id: string; grid?: Grid; sensitivity?: number }) => {
      const grid = p?.grid ?? 'quarter';
      if (grid === 'off' || !GRIDS.includes(grid)) {
        throw new AppError('audio-tools.invalid', 'A grid of bars, beats, halves or quarters');
      }
      const { trackId, clip } = find(p.id);
      const { channels, rate } = await audioOf(clip);
      const timeline = timelineOf(ctx.project.get());
      const slices = slicesOf(
        attacksOf(channels, rate, p.sensitivity),
        clip.lengthSamples,
        rate,
        timeline.ms(clip.startTick),
        grid,
        timeline,
      );
      const fade = Math.round((EDGE_MS / 1000) * rate);
      for (const [i, slice] of slices.entries()) {
        const id = await run<string>('clip.add', {
          trackId,
          sourceId: clip.sourceId,
          startTick: slice.tick,
          offsetSamples: clip.offsetSamples + slice.offset,
          lengthSamples: slice.length,
        });
        await run('clip.set', {
          id,
          gainDb: clip.gainDb,
          fadeInSamples: Math.min(slice.length, i === 0 ? clip.fadeInSamples : fade),
          fadeOutSamples: Math.min(slice.length, i === slices.length - 1 ? clip.fadeOutSamples : fade),
        });
      }
      await run('clip.remove', { id: clip.id });
      return slices.length;
    },
  });
  ctx.commands.register({
    id: 'audio-tools.smartTempo',
    title: 'audio-tools.commands.smartTempo',
    palette: false,
    undoable: true,
    description:
      "Lets the song's tempo follow a take played without a click: its beats are heard, the clip moves so that its first beat is on a bar, and each bar it covers gets the tempo it was played in. The clip keeps its speed; other recordings follow the new tempo. `sensitivity` as for quantise. Returns the clip id.",
    params: { type: 'object', properties: { id: CLIP, sensitivity: { type: 'number', minimum: 1.2, maximum: 2.5 } }, required: ['id'] },
    run: async (p: { id: string; sensitivity?: number }) => {
      const { clip } = find(p?.id);
      const { channels, rate } = await audioOf(clip);
      const beats = beatsOf(
        attacksOf(channels, rate, p.sensitivity)
          .filter((at) => at > 0)
          .map((at) => at / rate),
      );
      const timeline = timelineOf(ctx.project.get());
      const lead = (beats[0] ?? 0) * 1000;
      // the bar line nearest the first beat, and not so early that the clip would have to begin before the song
      const at = timeline.tick(timeline.ms(clip.startTick) + lead);
      let bar = timeline.bar(at);
      if (at - timeline.barStart(bar) > (timeline.barStart(bar + 1) - timeline.barStart(bar)) / 2) {
        bar++;
      }
      while (timeline.ms(timeline.barStart(bar)) < lead) {
        bar++;
      }
      if (beats.length <= timeline.meter(bar).numerator) {
        throw new AppError('audio-tools.noBeat', 'No steady beat of a whole bar heard in the clip');
      }
      // shortcut: one tempo a bar – the beats inside a bar fall evenly; a change a beat when players drift within bars
      const tempos: { tick: number; bpm: number }[] = [];
      for (let b = bar, i = 0; i < beats.length - 1; b++) {
        const { numerator, denominator } = timeline.meter(b);
        const j = Math.min(i + numerator, beats.length - 1);
        const bpm = Math.min(400, Math.max(20, bpmOf(beats[j]! - beats[i]!, j - i, denominator)));
        tempos.push({ tick: timeline.barStart(b), bpm });
        i = j;
      }
      const from = tempos[0]!.tick;
      const ours = new Set(tempos.map((t) => t.tick));
      const stale = ctx.project.get().tempoMap.filter((t) => t.tick > from && !ours.has(t.tick));
      for (const tempo of tempos) {
        await run('tempo.set', { ...tempo, ramp: false });
      }
      for (const old of stale) {
        await run('tempo.remove', { tick: old.tick });
      }
      // the time before the first bar kept its tempo, so the old timeline still places the clip
      await run('clip.move', { id: clip.id, startTick: Math.max(0, Math.round(timeline.tick(timeline.ms(from) - lead))) });
      await run('clip.set', { id: clip.id, fixedTempo: true });
      await run('audio.followTempo', {});
      return clip.id;
    },
  });

  /** The voice of a clip: one channel of it, its pitch every 10 ms, and the notes in it. */
  async function voiceOf(clip: Found['clip']) {
    const { channels, rate } = await audioOf(clip);
    const mono = new Float32Array(clip.lengthSamples);
    channels.forEach((c) => c.forEach((v, i) => (mono[i]! += v / channels.length)));
    const track = pitchTrack(mono, rate);
    return { channels, rate, track, notes: notesOf(track) };
  }

  ctx.commands.register({
    id: 'audio-tools.notes',
    title: 'audio-tools.commands.notes',
    palette: false,
    description:
      'The sung notes of an audio clip, in order: where each begins and how long it lasts (seconds into the clip), how long it could at most (`longest`) and its pitch (MIDI, with cents). Changes nothing.',
    params: { type: 'object', properties: { id: CLIP }, required: ['id'] },
    run: async (p: { id: string }) => {
      const { notes, track } = await voiceOf(find(p?.id).clip);
      const ends = endsOf(notes, track.length);
      return notes.map((n, i) => ({
        start: n.from / 100,
        length: (n.to - n.from) / 100,
        longest: (ends[i]! - n.from) / 100,
        midi: Math.round(n.midi * 100) / 100,
      }));
    },
  });

  ctx.commands.register({
    id: 'audio-tools.tune',
    title: 'audio-tools.commands.tune',
    palette: false,
    undoable: true,
    description:
      'Puts the sung notes of an audio clip in tune: each goes `amount` (0 … 1, default 1) of the way to the nearest semitone, its drift and vibrato taken out as much. `notes`, in the order of audio-tools.notes, changes single notes: `move` semitones from the nearest one, `straighten` 0 … 1, `length` times as long (0.25 … 4) – into the pause after it and at most up to the next note, so the others stay in time. Returns the new clip id.',
    params: {
      type: 'object',
      properties: {
        id: CLIP,
        amount: { type: 'number', minimum: 0, maximum: 1 },
        notes: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              move: { type: 'number', minimum: -12, maximum: 12 },
              straighten: { type: 'number', minimum: 0, maximum: 1 },
              length: { type: 'number', minimum: 0.25, maximum: 4 },
            },
          },
        },
      },
      required: ['id'],
    },
    run: async (p: { id: string; amount?: number; notes?: NoteEdit[] }) => {
      const amount = p?.amount ?? 1;
      const fine = (v: number | undefined, lo: number, hi: number) => v === undefined || (v >= lo && v <= hi);
      if (
        !fine(amount, 0, 1) ||
        !(p.notes ?? []).every((n) => fine(n?.move, -12, 12) && fine(n?.straighten, 0, 1) && fine(n?.length, 0.25, 4))
      ) {
        throw new AppError('audio-tools.invalid', 'An amount from 0 to 1, notes moved by up to 12 semitones, 0.25 to 4 times as long');
      }
      const found = find(p.id);
      const { channels, rate, track, notes } = await voiceOf(found.clip);
      if (!notes.length) {
        throw new AppError('audio-tools.noNotes', 'No sung notes heard in the clip');
      }
      const shifts = shiftsOf(track, notes, amount, p.notes);
      const source = sourceOf(notes, p.notes ?? [], track.length);
      return replaceWith(
        found,
        channels.map((c) => shiftPitch(c, rate, track, shifts, source)),
        rate,
      );
    },
  });
}
