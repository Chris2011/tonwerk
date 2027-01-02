import { AppError, GM_DRUMS, timelineOf, type ClipToLay, type PluginContext } from '@/plugin-api';
import { findKey, type SongKey } from './harmony';
import { easiestShift, isFlat, LEVELS, simplerChords, thinNotes, type Level } from './simpler';
import { instrumentTracks, notesOf, ours, tunesOf } from './tracks';

/** What of a song is made easier: an easier key, plain chords, fewer notes. */
export const WHAT = ['key', 'chords', 'notes'] as const;
export interface SimplerAsked {
  level?: Level;
  /** What stays as it is. */
  keep?: (typeof WHAT)[number][];
  /** Only on this track; the key and the chords are always those of the whole song. */
  trackId?: string;
}
export interface Simpler {
  /** The key it is in now. */
  key: string;
  /** Semitones it moved. */
  moved: number;
  /** Notes of the tracks that were made simpler. */
  before: number;
  after: number;
  /** Anything is different. */
  changed: boolean;
  /** It would be easier in another key, but recordings stay in theirs. */
  recorded: boolean;
}
interface Helpers {
  run<R>(id: string, params: unknown): Promise<R>;
  has(id: string): boolean;
  keyNow(): SongKey;
}
/** A range every instrument has. */
const [LOWEST, HIGHEST] = [21, 108];

/** `songwriting.simplify`: the open song, easier to play. */
export function registerSimpler(ctx: PluginContext, { run, has, keyNow }: Helpers): void {
  const theory = ctx.services.get('theory');
  /** Notes as a tab again, as long as its strings have them all. */
  async function asTab(clipId: string, instrument: string): Promise<void> {
    const clip = () => instrumentTracks(ctx.project.get()).flatMap((t) => t.clips.filter((c) => c.id === clipId))[0]!;
    const notes = clip().notes.map((n) => ({ ...n }));
    const left = await ctx.commands.execute<number>('notation-editor.fromNotes', { clipId, instrument });
    if (left.ok && left.value) {
      await run('noteClip.setNotes', { id: clipId, notes });
    }
  }

  ctx.commands.register({
    id: 'songwriting.simplify',
    title: 'songwriting.commands.simplify',
    palette: false,
    undoable: true,
    description:
      'Makes the open song easier to play: an easier key, plain chords, fewer and slower notes. The song before is kept as a snapshot; drums and the tempo stay. Returns the key, `moved` (semitones), how many notes `before` and `after`, `recorded`: the key stays, as recordings cannot move.',
    params: {
      type: 'object',
      properties: {
        level: {
          type: 'string',
          enum: LEVELS,
          description: 'Default: easier; easiest: hardly more than a note a beat, when much easier is asked for',
        },
        keep: { type: 'array', items: { type: 'string', enum: WHAT }, description: 'What must not change; default: nothing' },
        trackId: { type: 'string', description: 'An id from project.get: fewer notes on this track only. Leave it out for all' },
      },
    },
    run: async (p: SimplerAsked = {}): Promise<Simpler> => {
      const { level = 'easier', trackId } = p;
      const keep = [p.keep ?? []].flat();
      const wrong = LEVELS.includes(level) ? keep.find((k) => !WHAT.includes(k)) : level;
      if (wrong !== undefined) {
        throw new AppError('songwriting.unknown', `level: ${LEVELS.join(', ')}; keep: ${WHAT.join(', ')}`, { text: String(wrong) });
      }
      const [key, plain, fewer] = WHAT.map((one) => !keep.includes(one));
      const project = ctx.project.get();
      const timeline = timelineOf(project);
      const chords = project.chords ?? [];
      const pitched = instrumentTracks(project).filter(
        (t) => t.clips.length && !('instrumentId' in t.instrument && t.instrument.instrumentId === GM_DRUMS),
      );
      if (!pitched.length && !chords.some((c) => c.chord)) {
        throw new AppError('songwriting.nothing', 'No notes and no chords');
      }
      const tunes = tunesOf(project);
      const thin = new Set(fewer ? tunes.map((t) => t.id).filter((id) => trackId === undefined || id === trackId) : []);
      if (fewer && trackId !== undefined && !thin.size) {
        throw new AppError('songwriting.noTune', 'No track with notes of its own has this id');
      }

      const all = pitched.flatMap(notesOf);
      const tabs = pitched.flatMap((t) => t.clips.flatMap((c) => (c.tab ? [{ low: Math.min(...c.tab.tuning), notes: c.notes }] : [])));
      const fits = (by: number) =>
        all.every((n) => n.pitch + by >= LOWEST && n.pitch + by <= HIGHEST) &&
        tabs.every(({ low, notes }) => notes.every((n) => n.pitch + by >= low || n.pitch < low));
      const end = Math.max(0, ...all.map((n) => n.tick + n.durationTicks), timeline.barStart(timeline.bar(chords.at(-1)?.tick ?? 0) + 1));
      const lasting = chords.map(({ tick, chord }, i) => ({ chord, lasts: (chords[i + 1]?.tick ?? end) - tick }));
      const easier = key ? easiestShift(all, lasting, theory, fits) : 0;
      // what cannot be moved holds the rest in its key
      const fixed = project.tracks.some((t) => (t.kind === 'audio' && t.clips.length) || (t.kind === 'tab' && t.measures.length));
      const moved = fixed ? 0 : easier;

      // the notes tell more about the key than the chords
      const was = project.keyMap[0] || !all.length ? keyNow() : findKey([...all].sort((a, b) => a.tick - b.tick));
      const now: SongKey = { ...was, tonic: (was.tonic + moved + 12) % 12 };
      const movedChords = moved
        ? chords.map((c) => ({ ...c, chord: theory.transposeChord(c.chord, moved, isFlat(now) ? 'flat' : 'sharp') }))
        : chords;
      const written = plain ? simplerChords(movedChords, level, timeline, theory) : movedChords;
      const heard = (list: typeof written) => JSON.stringify(list.filter((c, i) => c.chord !== (list[i - 1]?.chord ?? '')));
      const newChords = heard(written) !== heard(chords);

      let [before, after] = [0, 0];
      const parts = pitched.flatMap((track) => {
        const sung = new Set((track.lyrics ?? []).map((l) => l.tick));
        // what the band and loops play is theirs
        const own = track.clips.map((clip) => thin.has(track.id) && (!clip.made || ours(clip)));
        const played = track.clips.flatMap(({ notes, startTick, lengthTicks }, clip) =>
          notes.filter((n) => n.tick < lengthTicks).map((n) => ({ ...n, tick: n.tick + startTick, clip })),
        );
        // all clips at once: one may lie on another
        const mine = played.filter((n) => own[n.clip]);
        const easy = thinNotes(mine, level, { timeline, ppq: project.ppq, sung });
        before += mine.length;
        const clips = track.clips.flatMap((clip, i): ClipToLay[] => {
          const notes = (own[i] ? easy : played)
            .filter((n) => n.clip === i)
            .map(({ clip: _clip, ...n }) => ({ ...n, tick: Math.max(0, n.tick - clip.startTick), pitch: n.pitch + moved }))
            .filter((n) => n.tick < clip.lengthTicks);
          after += own[i] ? notes.length : 0;
          if (JSON.stringify(notes) === JSON.stringify(clip.notes)) {
            return [clip];
          }
          const { tab: _tab, ...rest } = clip;
          return notes.length ? [{ ...rest, notes }] : [];
        });
        return clips.length !== track.clips.length || clips.some((c, i) => c !== track.clips[i]) ? [{ track, clips }] : [];
      });

      const changed = newChords || moved !== 0 || parts.length > 0;
      if (changed) {
        const strings = parts.flatMap(({ track, clips }) =>
          track.clips.flatMap((c) =>
            c.tab && clips.some((clip) => clip.id === c.id && !clip.tab) ? [{ id: c.id, instrument: c.tab.instrument }] : [],
          ),
        );
        if (has('snapshots.take')) {
          await run('snapshots.take', { name: ctx.i18n.t('songwriting.simpler.before') });
        }
        if (newChords) {
          await run('chord.write', { chords: written });
        }
        if (moved && project.keyMap.length) {
          const keyMap = project.keyMap.map((k) => ({ ...k, tonic: (k.tonic + moved + 12) % 12 }));
          await run('project.setMaps', { keyMap });
        }
        for (const { track, clips } of parts) {
          await run('noteClip.setAll', { trackId: track.id, clips });
        }
        for (const { id, instrument } of strings) {
          await asTab(id, instrument);
        }
        if (newChords) {
          for (const follow of ['loops.follow', 'session-players.follow'].filter(has)) {
            await run(follow, undefined);
          }
        }
      }
      return { key: theory.keyName(theory.keyFor(now.tonic, now.mode)), moved, before, after, changed, recorded: fixed && easier !== 0 };
    },
  });
}
