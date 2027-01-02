import {
  API_VERSION,
  AppError,
  chordAt,
  chordTonesOf,
  partsOf,
  repeatChords,
  timelineOf,
  type ClipToLay,
  type Lyric,
  type Plugin,
} from '@/plugin-api';
import { COLOURS, findChords, findKey, type SongKey, type Stretch } from './harmony';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { MOODS, placeWords, type Place } from './places';
import { registerSimpler } from './simplerCommand';
import {
  BY,
  howOf,
  instrumentTracks,
  LENGTHS,
  notesOf,
  ours,
  singerOf,
  tunesOf,
  type ChordsAsked,
  type How,
  type TuneAsked,
} from './tracks';
import { singPlace, VOICES, type Voice } from './tune';

/** A voice-like sound that is heard over a band. */
const FLUTE = 73;
/** The chords a song without any gets, as degrees: verses and the like, and the chorus. */
const FIRST_CHORDS = {
  major: { verse: [1, 5, 6, 4], chorus: [4, 1, 5, 6] },
  minor: { verse: [1, 6, 3, 7], chorus: [6, 7, 1, 1] },
} as const;

/** Chords for a tune, a tune for words, and a song made simpler. Worked out with rules, in a moment and without an AI. */
export const songwritingPlugin: Plugin = {
  manifest: {
    id: 'songwriting',
    name: 'songwriting.name',
    description: 'songwriting.description',
    icon,
    version: '1.1.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'studiowerk',
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    async function run<R>(id: string, params: unknown): Promise<R> {
      const result = await ctx.commands.execute<R>(id, params);
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    }
    const theory = ctx.services.get('theory');
    /** The key of the song, else the one its chords are in. */
    function keyNow(): SongKey {
      const { keyMap, chords = [] } = ctx.project.get();
      // the root of the last chord as the last note
      const heard = chords.flatMap((c) =>
        [...(chordTonesOf(c.chord)?.tones ?? [])].reverse().map((pitch) => ({ tick: c.tick, durationTicks: 1, pitch })),
      );
      return keyMap[0] ?? (heard.length ? findKey(heard) : { tonic: 0, mode: 'major' });
    }

    /** Sings in the places in turn, in place of what it sang before. Whether it left some, as notes changed by hand are there. */
    async function sing(trackId: string, places: readonly Place[], how: How): Promise<boolean> {
      const project = ctx.project.get();
      const timeline = timelineOf(project);
      const track = instrumentTracks(project).find((t) => t.id === trackId)!;
      const others = track.clips.filter((c) => !ours(c));
      const isTaken = (start: number, end: number) => others.some((c) => c.startTick < end && c.startTick + c.lengthTicks > start);
      const chords = project.chords ?? [];
      const singing = { ...how, timeline, key: keyNow(), chordAt: (tick: number) => chordAt(chords, tick) };
      const clips: ClipToLay[] = [...others];
      // words of others stay, those under notes somebody changed too
      const inOurs = (tick: number) => track.clips.some((c) => ours(c) && tick >= c.startTick && tick < c.startTick + c.lengthTicks);
      const lyrics: Lyric[] = (track.lyrics ?? []).filter((l) => !inOurs(l.tick)).map((l) => ({ ...l }));
      let kept = false;
      for (const place of places) {
        const [startTick, endTick] = [timeline.barStart(place.startBar), timeline.barStart(place.endBar)];
        if (isTaken(startTick, endTick)) {
          kept = true;
          continue;
        }
        const { notes, words } = singPlace(place, singing, theory);
        clips.push({
          name: place.name ?? ctx.i18n.t('songwriting.track'),
          startTick,
          lengthTicks: endTick - startTick,
          notes: notes.map((n) => ({ ...n, tick: n.tick - startTick })),
          made: { by: BY, how: { ...how } },
        });
        lyrics.push(...words);
      }
      clips.sort((a, b) => a.startTick - b.startTick);
      await run('noteClip.setAll', { trackId, clips, lyrics: lyrics.sort((a, b) => a.tick - b.tick) });
      return kept;
    }
    const partsNow = () => partsOf(ctx.project.get(), 0);
    const has = (id: string) => ctx.commands.list().some((c) => c.id === id);
    /** Chords nobody plays are not heard: beside a tune alone the band's pianist plays them. */
    async function accompany(endTick: number): Promise<void> {
      const playing = ctx.project.get().tracks.filter((t) => (t.kind === 'audio' || t.kind === 'instrument') && t.clips.length);
      if (playing.length === 1 && has('session-players.play')) {
        await run('session-players.play', { players: ['keys'], endTick });
      }
    }
    const checked = <T extends string>(value: unknown, all: readonly T[], fallback: T): T => {
      if (value !== undefined && !all.includes(value as T)) {
        throw new AppError('songwriting.unknown', `One of: ${all.join(', ')}`, { text: String(value) });
      }
      return (value as T) ?? fallback;
    };

    ctx.ui.registerRoute({ path: '/songwriting', component: () => import('./SongwritingView.vue'), props: { ctx } });
    ctx.commands.register({
      id: 'songwriting.open',
      title: 'songwriting.open',
      category: 'project',
      run: () => ctx.ui.navigate('/songwriting'),
    });
    ctx.ui.registerRoute({ path: '/songwriting/simpler', component: () => import('./SimplerView.vue'), props: { ctx } });
    ctx.commands.register({
      id: 'songwriting.openSimpler',
      title: 'songwriting.openSimpler',
      category: 'project',
      run: () => ctx.ui.navigate('/songwriting/simpler'),
    });
    registerSimpler(ctx, { run, has, keyNow });
    ctx.commands.register({
      id: 'songwriting.tune',
      title: 'songwriting.commands.tune',
      palette: false,
      undoable: true,
      description:
        'Writes a tune for words into the open song, over its chords and in its key (a song without chords gets some, and a piano that plays them), with the words under the notes. `words`: a line for each line, an empty line between verse and chorus, `[Verse]` or `[Chorus]` above them when the song has such parts. Again with the same words writes another tune in place of it. Returns `left`: lines there was no room for, and `kept`: some notes there were changed by hand and stay.',
      params: {
        type: 'object',
        properties: {
          words: { type: 'string', description: 'Default: those of the tune that is there, for another one' },
          mood: { type: 'string', enum: MOODS, description: 'Default: calm' },
          voice: { type: 'string', enum: Object.keys(VOICES), description: 'How high it lies; default: middle' },
        },
      },
      run: async (p: Partial<TuneAsked> = {}) => {
        const before = howOf(ctx.project.get());
        const words = String(p.words ?? before?.words ?? '').replaceAll('\\n', '\n');
        const how: How = {
          words,
          mood: checked(p.mood, MOODS, before?.mood ?? 'calm'),
          voice: checked(p.voice, Object.keys(VOICES) as Voice[], before?.voice ?? 'middle'),
          take: Math.floor(Number(p.take ?? (before?.words === words ? before.take + 1 : 0))) || 0,
        };
        const timeline = timelineOf(ctx.project.get());
        const parts = partsNow();
        const { places, left } = placeWords(words, parts, timeline, how.mood);
        if (!places.length) {
          throw new AppError('songwriting.noWords', 'Words to sing, a line each');
        }
        const end = timeline.barStart(places.at(-1)!.endBar);
        if (!parts.length && (places.length > 1 || places[0]!.name)) {
          for (const [i, { name, startBar, endBar }] of places.entries()) {
            await run('section.add', { name: name ?? ctx.i18n.t('songwriting.verse', { n: i + 1 }), startBar, endBar });
          }
        }
        const chords = ctx.project.get().chords ?? [];
        const last = chords.at(-1);
        if (!chords.some((c) => c.chord)) {
          const key = keyNow();
          const own = theory.keyChords(theory.keyFor(key.tonic, key.mode)).map((c) => c.symbol);
          const first = places.flatMap(({ kind, startBar, endBar }, n) =>
            Array.from({ length: endBar - startBar }, (_, i) => {
              const degrees = FIRST_CHORDS[key.mode][kind === 'chorus' ? 'chorus' : 'verse'];
              const home = n === places.length - 1 && i === endBar - startBar - 1;
              return { tick: timeline.barStart(startBar + i), chord: own[home ? 0 : degrees[i % 4]! - 1]! };
            }),
          );
          await run('chord.write', { chords: first });
        } else if (!parts.length && last && timeline.barStart(timeline.bar(last.tick) + 1) < end) {
          await run('chord.write', { chords: repeatChords(chords, timeline.barStart(timeline.bar(last.tick) + 1), end) });
        }
        const name = ctx.i18n.t('songwriting.track');
        const singer = singerOf(ctx.project.get());
        const trackId =
          singer?.id ?? (await run<string>('track.addLike', { track: { kind: 'instrument', name, instrument: { gmProgram: FLUTE } } }));
        const kept = await sing(trackId, places, how);
        if (!singer) {
          await accompany(end);
        }
        return { left, kept };
      },
    });
    ctx.commands.register({
      id: 'songwriting.follow',
      title: 'songwriting.commands.follow',
      palette: false,
      undoable: true,
      description:
        'The tune made for words goes along with the chords and parts as they are now; notes changed by hand stay. With `remove` it is taken away.',
      params: { type: 'object', properties: { remove: { type: 'boolean' } } },
      run: async (p: { remove?: boolean } = {}) => {
        const song = ctx.project.get();
        const [track, how] = [singerOf(song), howOf(song)];
        if (track && how) {
          const { places } = placeWords(how.words, partsNow(), timelineOf(ctx.project.get()), how.mood);
          await sing(track.id, p.remove ? [] : places, { ...how });
        }
      },
    });
    ctx.commands.register({
      id: 'songwriting.chords',
      title: 'songwriting.commands.chords',
      palette: false,
      undoable: true,
      description:
        'Finds chords that fit a tune in the open song and writes them into its chord row; the band and loops play along. `each`: bars a chord lasts, `other`: other chords than there are now. Returns the key and the chords.',
      params: {
        type: 'object',
        properties: {
          trackId: { type: 'string', description: 'An id from project.get; leave it out to let Tonwerk find the tune' },
          each: { type: 'number', enum: LENGTHS, description: 'Default: 1' },
          colour: { type: 'string', enum: COLOURS, description: 'Leave it out, unless sevenths or a jazzy sound are asked for' },
          other: { type: 'boolean', description: 'Only when the chords there do not please' },
        },
      },
      run: async (p: ChordsAsked = {}) => {
        const colour = checked(p.colour, COLOURS, 'plain');
        const each = Number(p.each ?? 1);
        if (!LENGTHS.some((l) => l === each)) {
          throw new AppError('songwriting.unknown', `One of: ${LENGTHS.join(', ')}`, { text: String(p.each) });
        }
        const tunes = tunesOf(ctx.project.get());
        const track = p.trackId === undefined ? tunes[0] : tunes.find((t) => t.id === p.trackId);
        if (!track) {
          throw new AppError('songwriting.noTune', 'No track with a tune');
        }
        const notes = notesOf(track);
        const project = ctx.project.get();
        const timeline = timelineOf(project);
        const [from, to] = [Math.min(...notes.map((n) => n.tick)), Math.max(...notes.map((n) => n.tick + n.durationTicks))];
        const stretches: Stretch[] = [];
        for (let bar = timeline.bar(from); timeline.barStart(bar) < to; bar += Math.ceil(each)) {
          const [start, end] = [timeline.barStart(bar), timeline.barStart(bar + Math.ceil(each))];
          const middle = (start + end) / 2;
          stretches.push(
            ...(each < 1
              ? [
                  { start, end: middle },
                  { start: middle, end },
                ]
              : [{ start, end }]),
          );
        }
        // the key somebody set, as long as the tune is in it
        const set = project.keyMap[0];
        const scale = set && theory.keyScale(theory.keyFor(set.tonic, set.mode)).map((n) => n.pc);
        const inside = notes.filter((n) => scale?.includes(n.pitch % 12)).length / notes.length;
        const key = set && inside >= 0.9 ? { tonic: set.tonic, mode: set.mode } : findKey(notes);
        const now = project.chords ?? [];
        const not = p.other ? stretches.map((s) => chordAt(now, s.start)) : [];
        const { denominator } = timeline.meter(timeline.bar(from));
        const found = findChords(notes, stretches, key, theory, { colour, not, beat: (project.ppq * 4) / denominator });
        const [startTick, endTick] = [stretches[0]!.start, stretches.at(-1)!.end];
        await run('chord.write', { startTick, endTick, chords: found.map((chord, i) => ({ tick: stretches[i]!.start, chord })) });
        await run('project.setKey', key);
        // not the tune itself, which the chords are for
        for (const follow of ['loops.follow', 'session-players.follow'].filter(has)) {
          await run(follow, undefined);
        }
        if (!now.some((c) => c.chord)) {
          await accompany(endTick);
        }
        return { key: theory.keyName(theory.keyFor(key.tonic, key.mode)), chords: found };
      },
    });
  },
};
