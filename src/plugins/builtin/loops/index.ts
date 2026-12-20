import { API_VERSION, AppError, chordAt, cutClip, layClips, songEnd, PPQ, timelineOf, type ClipToLay, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { BAR, inScale, lengthOf, LOOPS, MOODS, notesOf, PLAYERS, type LibraryLoop, type Loop, type Mood } from './loops';
import { createOwn, isRecorded, songScale, type NoteLoop, type OwnLoop, type RecordedLoop } from './own';
import { createPreview } from './preview';
import { beatsOf, createRecorded, madeFrom } from './recorded';

const ID = { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } as const;
/** Clips this plugin made say so, with the id of their loop – until their notes are changed. */
const BY = 'loops';
const ours = (clip: ClipToLay) => clip.made?.by === BY;
let preview: ReturnType<typeof createPreview> | undefined;

/** Phrases to build a song from. Those of the app are notes: they play in its tempo, follow its chords and can be edited; recordings of one's own are stretched to the tempo and moved to the key. */
export const loopsPlugin: Plugin = {
  manifest: {
    id: 'loops',
    name: 'loops.name',
    description: 'loops.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'studiowerk',
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    const own = createOwn(ctx);
    const listen = createPreview(ctx);
    const recorded = createRecorded(ctx);
    preview = listen;
    const nameOf = (id: string) => ctx.i18n.t(`loops.names.${id}`);
    const { store } = ctx.services.get('audio');
    const endOfSong = () => songEnd(ctx.project.get(), (id) => store.info(id));
    async function run<R>(id: string, params: unknown): Promise<R> {
      const result = await ctx.commands.execute<R>(id, params);
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    }
    async function find(id: string): Promise<LibraryLoop | OwnLoop> {
      const loop = LOOPS.find((l) => l.id === id) ?? (await own.list()).find((l) => l.id === id);
      if (!loop) {
        throw new AppError('loops.notFound', 'Loop not found', { id });
      }
      return loop;
    }
    /** The four chords of a mood, in the key of the song. */
    function moodChords(mood: Mood): string[] {
      const theory = ctx.services.get('theory');
      const chords = theory.keyChords(theory.keyFor(songScale(ctx), 'major'));
      return MOODS[mood].degrees.map((degree) => chords[degree - 1]!.symbol);
    }
    const hasChords = (start: number, until: number) => {
      const { chords = [] } = ctx.project.get();
      return !!chordAt(chords, start) || chords.some((c) => c.chord && c.tick >= start && c.tick < until);
    };
    /** The notes a clip of a loop has at a place of the song, from `skip` ticks into its phrase on. */
    function playedAt(loop: LibraryLoop | NoteLoop, startTick: number, lengthTicks: number, skip = 0): ClipToLay['notes'] {
      const whole = {
        startTick: startTick - skip,
        lengthTicks: skip + lengthTicks,
        notes:
          'mood' in loop
            ? notesOf(loop, skip + lengthTicks, (tick) => chordAt(ctx.project.get().chords ?? [], startTick - skip + tick))
            : loop.drums
              ? loop.notes
              : inScale(loop.notes, loop.scale, songScale(ctx)),
      };
      return cutClip(whole, startTick, startTick + lengthTicks)[0]?.notes ?? [];
    }

    /** Lays a recording from `start` to `until`, on the track where it plays already – its own clips there give way – or a new one. */
    async function layRecorded(loop: RecordedLoop, start: number, until: number): Promise<string> {
      const timeline = timelineOf(ctx.project.get());
      const samples = (from: number, to: number, rate: number) => Math.round(((timeline.ms(to) - timeline.ms(from)) / 1000) * rate);
      // all of it made first: if there is no room for it, the song stays as it is
      const passes = [];
      for (let at = start; at < until; at += loop.lengthTicks) {
        const { sourceId, frames, rate } = await recorded.at(loop, at);
        const end = at + loop.lengthTicks;
        passes.push({ sourceId, startTick: at, lengthSamples: end > until ? Math.min(frames, samples(at, until, rate)) : frames });
      }
      const mine = (clip: { sourceId: string }) => madeFrom(clip.sourceId)?.loopId === loop.id;
      let trackId: string | undefined;
      for (const track of ctx.project.get().tracks) {
        if (track.kind !== 'audio' || !track.clips.some(mine)) {
          continue;
        }
        const there = [];
        for (const clip of track.clips) {
          const rate = (await store.info(clip.sourceId)).sampleRate;
          const end = timeline.tick(timeline.ms(clip.startTick) + (clip.lengthSamples / rate) * 1000);
          // a tick is less than a millisecond: not more than rounding
          if (clip.startTick < until - 1 && end > start + 1) {
            there.push({ id: clip.id, from: clip.startTick, end, rate, mine: mine(clip) });
          }
        }
        if (there.some((c) => !c.mine)) {
          continue;
        }
        for (const { id, from, end, rate } of there) {
          if (end > until + 1) {
            await run('clip.split', { id, atSamples: samples(from, until, rate) });
          }
          await run('clip.remove', { id: from < start - 1 ? await run('clip.split', { id, atSamples: samples(from, start, rate) }) : id });
        }
        trackId = track.id;
        break;
      }
      trackId ??= await run<string>('track.add', { kind: 'audio', name: loop.name });
      for (const pass of passes) {
        await run('clip.add', { trackId, offsetSamples: 0, ...pass });
      }
      return trackId;
    }
    /** The recordings of loops in the song, moved to its key as it is now. */
    async function followRecorded(loops: Map<string, LibraryLoop | OwnLoop>): Promise<void> {
      for (const track of ctx.project.get().tracks) {
        for (const clip of track.kind === 'audio' ? [...track.clips] : []) {
          const made = madeFrom(clip.sourceId);
          const loop = made && loops.get(made.loopId);
          if (!loop || !isRecorded(loop) || recorded.semitonesFor(loop) === made.semitones) {
            continue;
          }
          const { startTick, offsetSamples, lengthSamples, gainDb, fadeInSamples, fadeOutSamples, fixedTempo } = clip;
          const sourceId = await recorded.sourceOf(loop, made.frames, recorded.semitonesFor(loop));
          const id = await run<string>('clip.add', { trackId: track.id, sourceId, startTick, offsetSamples, lengthSamples });
          await run('clip.set', { id, gainDb, fadeInSamples, fadeOutSamples, fixedTempo });
          await run('clip.remove', { id: clip.id });
        }
      }
    }

    ctx.ui.registerRoute({ path: '/loops', component: () => import('./LoopsView.vue'), props: { ctx, listen } });
    ctx.commands.register({ id: 'loops.open', title: 'loops.open', category: 'project', run: () => ctx.ui.navigate('/loops') });
    ctx.commands.register({
      id: 'loops.list',
      title: 'loops.commands.list',
      palette: false,
      readOnly: true,
      description: `The loops: id and name, those of the app with mood (${Object.keys(MOODS).join(', ')}) and player, your own with \`own\` – a recording also with \`inKey\`: whether it goes to the key of the song.`,
      run: async () => [
        ...(await own.list()).map((l) => ({ id: l.id, name: l.name, own: true, ...(isRecorded(l) && { inKey: !l.drums }) })),
        ...LOOPS.map(({ id, mood, player }) => ({ id, name: nameOf(id), mood, player })),
      ],
    });
    ctx.commands.register({
      id: 'loops.listen',
      title: 'loops.commands.listen',
      palette: false,
      description:
        'Plays a loop over and over without putting it into the song – with the song and its chords if that plays; without `id` it stops.',
      params: { type: 'object', properties: { id: { type: 'string' }, startTick: { type: 'number', minimum: 0 } } },
      run: async (p?: { id?: string; startTick?: number }) => {
        if (p?.id === undefined) {
          listen.stop();
          return;
        }
        const loop = await find(String(p.id));
        const { tracks, tempoMap } = ctx.project.get();
        const start = p.startTick ?? 0;
        if (isRecorded(loop)) {
          const beats = loop.lengthTicks / PPQ;
          const seconds = tracks.length ? recorded.secondsAt(loop, start) : (beats * 60) / loop.bpm;
          const heard = { id: loop.id, instrumentId: '', lengthTicks: loop.lengthTicks, notes: beatsOf(loop.lengthTicks) };
          await listen.play(heard, start, (beats * 60) / seconds, () => recorded.instrument(loop, seconds));
          return;
        }
        let heard: Loop;
        if (!('mood' in loop)) {
          heard = { ...loop, notes: playedAt(loop, start, loop.lengthTicks) };
        } else {
          // over the chords of the song as far as it goes, else over those of its mood
          const { id, player } = loop;
          const follows = player !== 'drums' && hasChords(start, Infinity);
          const lengthTicks = follows ? Math.max(BAR, (await endOfSong()) - start) : lengthOf(loop);
          const chords = follows || player === 'drums' ? [] : moodChords(loop.mood);
          const notes = follows
            ? playedAt(loop, start, lengthTicks)
            : notesOf(loop, lengthTicks, (tick) => chords[Math.floor(tick / BAR)] ?? '');
          heard = { id, instrumentId: PLAYERS[player].instrumentId, lengthTicks, notes };
        }
        const bpm = !tracks.length && 'mood' in loop ? MOODS[loop.mood].bpm : (tempoMap[0]?.bpm ?? 120);
        await listen.play(heard, start, bpm);
      },
    });
    ctx.commands.register({
      id: 'loops.add',
      title: 'loops.commands.add',
      palette: false,
      undoable: true,
      description:
        'Lays a loop into the open song, over and over from `startTick` to `endTick` (default: all of the song), over its chords – where it has none, the loop brings those of its mood –, on the track with its sound or a new one; another loop there gives way. A recording is stretched to the tempo and moved to the key. A song without tracks takes the tempo of the loop too. Returns the id of the track.',
      params: {
        type: 'object',
        properties: { id: { type: 'string' }, startTick: { type: 'number', minimum: 0 }, endTick: { type: 'number', minimum: 1 } },
        required: ['id'],
      },
      run: async (p: { id: string; startTick?: number; endTick?: number }) => {
        const loop = await find(String(p?.id));
        const library = 'mood' in loop ? loop : undefined;
        if (!ctx.project.get().tracks.length && (library || isRecorded(loop))) {
          await run('project.setTempo', { bpm: isRecorded(loop) ? loop.bpm : MOODS[library!.mood].bpm });
        }
        const start = p.startTick ?? 0;
        const until = p.endTick ?? (await endOfSong());
        if (!(start >= 0 && until > start)) {
          throw new AppError('clip.invalid', 'A loop needs a stretch of the song');
        }
        if (isRecorded(loop)) {
          // what is there already goes to the tempo of now first
          await run('audio.followTempo', {});
          return layRecorded(loop, start, until);
        }
        if (library && library.player !== 'drums' && !hasChords(start, until)) {
          const chords = moodChords(library.mood);
          const bars = Math.ceil((until - start) / BAR);
          await run('chord.write', {
            startTick: start,
            endTick: until,
            chords: Array.from({ length: bars }, (_, bar) => ({ tick: start + bar * BAR, chord: chords[bar % chords.length] })),
          });
        }
        const length = library ? lengthOf(library) : (loop as NoteLoop).lengthTicks;
        const name = library ? nameOf(library.id) : (loop as NoteLoop).name;
        const instrumentId = library ? PLAYERS[library.player].instrumentId : (loop as NoteLoop).instrumentId;
        const fresh: ClipToLay[] = [];
        for (let at = start; at < until; at += length) {
          const lengthTicks = Math.min(length, until - at);
          fresh.push({ name, startTick: at, lengthTicks, notes: playedAt(loop, at, lengthTicks), made: { by: BY, how: { id: loop.id } } });
        }
        for (const track of ctx.project.get().tracks) {
          if (track.kind === 'instrument' && 'instrumentId' in track.instrument && track.instrument.instrumentId === instrumentId) {
            const clips = layClips(track.clips, fresh, start, until, ours);
            if (clips) {
              await run('noteClip.setAll', { trackId: track.id, clips });
              return track.id;
            }
          }
        }
        const trackId = await run<string>('track.add', {
          kind: 'instrument',
          name: library ? ctx.i18n.t(`loops.players.${library.player}`) : name,
        });
        await run('track.set', { id: trackId, instrumentId });
        await run('noteClip.setAll', { trackId, clips: fresh });
        return trackId;
      },
    });
    ctx.commands.register({
      id: 'loops.follow',
      title: 'loops.commands.follow',
      palette: false,
      undoable: true,
      description:
        'Plays the loops in the song anew over its chords and key as they are now; clips whose notes you changed stay, recordings stretched to another tempo since too.',
      run: async () => {
        const loops = new Map<string, LibraryLoop | OwnLoop>([...LOOPS, ...(await own.list())].map((l) => [l.id, l]));
        await followRecorded(loops);
        for (const track of ctx.project.get().tracks) {
          if (track.kind !== 'instrument' || !track.clips.some(ours)) {
            continue;
          }
          const clips = track.clips.map((clip) => {
            const loop = ours(clip) ? loops.get(String(clip.made!.how.id)) : undefined;
            return loop && !isRecorded(loop) ? { ...clip, notes: playedAt(loop, clip.startTick, clip.lengthTicks, clip.made!.skip) } : clip;
          });
          if (JSON.stringify(clips) !== JSON.stringify(track.clips)) {
            await run('noteClip.setAll', { trackId: track.id, clips });
          }
        }
      },
    });
    ctx.commands.register({
      id: 'loops.keep',
      title: 'loops.commands.keep',
      palette: false,
      description:
        'Keeps a clip of the open song as a loop of your own: its notes, or its audio cut to whole beats (64 at most). Returns its id.',
      params: { type: 'object', properties: { clipId: { type: 'string' } }, required: ['clipId'] },
      run: async (p: { clipId: string }) => {
        const id = await own.keep(String(p?.clipId));
        ctx.ui.toast({ kind: 'success', text: 'loops.kept' });
        return id;
      },
    });
    ctx.commands.register({
      id: 'loops.rename',
      title: 'loops.commands.rename',
      palette: false,
      description: 'Gives a loop of your own another name.',
      params: { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' } }, required: ['id', 'name'] },
      run: (p: { id: string; name: string }) => own.rename(String(p?.id), String(p?.name ?? '')),
    });
    ctx.commands.register({
      id: 'loops.setInKey',
      title: 'loops.commands.setInKey',
      palette: false,
      description: 'Whether a recording kept as a loop goes to the key of the song (`inKey`) or keeps its pitch, as a beat should.',
      params: { type: 'object', properties: { id: { type: 'string' }, inKey: { type: 'boolean' } }, required: ['id', 'inKey'] },
      run: (p: { id: string; inKey: boolean }) => own.setInKey(String(p?.id), !!p?.inKey),
    });
    ctx.commands.register({
      id: 'loops.remove',
      title: 'loops.commands.remove',
      palette: false,
      description: 'Deletes a loop of your own for good; where it plays in songs it stays.',
      params: ID,
      run: (p: { id: string }) => own.remove(String(p?.id)),
    });
    ctx.glossary.registerTerm({ id: 'loop-phrase', title: 'loops.term.title', text: 'loops.term.text' });
  },
  deactivate() {
    preview?.dispose();
    preview = undefined;
  },
};
