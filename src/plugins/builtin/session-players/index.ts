import { API_VERSION, AppError, chordAt, layClips, timelineOf, type ClipToLay, type Part, type Plugin } from '@/plugin-api';
import { firstHow, play, PLAYER_IDS, PLAYERS, STYLES, type How, type PlayerId, type StyleId } from './band';
import { BY, howOf, partsNow } from './clips';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { isOurs, readSong, SONG_PARAMS, writeSong, type SongAsked } from './song';

const STRETCH = {
  startTick: { type: 'number', minimum: 0, description: 'Default: the start of the song' },
  endTick: { type: 'number', minimum: 1, description: 'Default: its end' },
} as const;
const WHO = { type: 'array', items: { type: 'string', enum: PLAYER_IDS } } as const;
const SHARE = { type: 'number', minimum: 0, maximum: 1 } as const;
const share = (value: unknown) => Math.max(0, Math.min(1, Number(value) || 0));
interface Stretch {
  startTick?: number;
  endTick?: number;
}

/** The chords a song without any gets, as degrees of its major scale: I V vi IV, in a minor key i VI III VII. */
const FIRST_CHORDS = { major: [1, 5, 6, 4], minor: [6, 4, 1, 5] } as const;

/** A drummer, a bassist and a pianist who play along to the chords of the song – as notes, to mix and to change. */
export const sessionPlayersPlugin: Plugin = {
  manifest: {
    id: 'session-players',
    name: 'session-players.name',
    description: 'session-players.description',
    icon,
    version: '1.0.1',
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
    const tracks = () => ctx.project.get().tracks.flatMap((t) => (t.kind === 'instrument' ? [t] : []));

    /** The clip a player gets for a stretch of the song. */
    function clipOf(how: How, startTick: number, endTick: number): ClipToLay {
      const project = ctx.project.get();
      const timeline = timelineOf(project);
      const { numerator, denominator } = timeline.meter(timeline.bar(startTick));
      const chords = project.chords ?? [];
      return {
        name: ctx.i18n.t(`session-players.styles.${how.style}`),
        startTick,
        lengthTicks: endTick - startTick,
        notes: play(how, endTick - startTick, (numerator * 16) / denominator, (tick) => chordAt(chords, startTick + tick)),
        made: { by: BY, how: { ...how } },
      };
    }
    /** How a player plays in a stretch now, if at all. */
    const current = (player: PlayerId, { startTick, endTick }: Part): How | undefined =>
      tracks()
        .flatMap((t) => t.clips)
        .filter((c) => howOf(c)?.player === player && c.startTick < endTick && c.startTick + c.lengthTicks > startTick)
        .map(howOf)[0];
    /** The track of a player: where it plays already, else an empty one with its sound, else a new one. */
    async function trackOf(player: PlayerId): Promise<string> {
      const { instrumentId } = PLAYERS[player];
      const track =
        tracks().find((t) => t.clips.some((c) => howOf(c)?.player === player)) ??
        tracks().find((t) => !t.clips.length && 'instrumentId' in t.instrument && t.instrument.instrumentId === instrumentId);
      if (track) {
        return track.id;
      }
      const id = await run<string>('track.add', { kind: 'instrument', name: ctx.i18n.t(`session-players.players.${player}`) });
      await run('track.set', { id, instrumentId });
      return id;
    }
    /** Lays clips on a player's track in place of its own there; false when notes somebody changed or played are in the way. */
    async function lay(player: PlayerId, trackId: string, fresh: ClipToLay[], start: number, end: number): Promise<boolean> {
      const track = tracks().find((t) => t.id === trackId)!;
      const clips = layClips(track.clips, fresh, start, end, (c) => howOf(c)?.player === player);
      if (clips) {
        await run('noteClip.setAll', { trackId, clips });
      }
      return !!clips;
    }
    /** The parts (or what of them lies) in a stretch. */
    async function partsIn({ startTick = 0, endTick = Infinity }: Stretch = {}): Promise<Part[]> {
      const parts = (await partsNow(ctx))
        .filter((p) => p.startTick < endTick && p.endTick > startTick)
        .map((p) => ({ ...p, startTick: Math.max(p.startTick, startTick), endTick: Math.min(p.endTick, endTick) }));
      if (!parts.length) {
        throw new AppError('session-players.noPart', 'No part of the song there');
      }
      return parts;
    }
    const who = (given: unknown): PlayerId[] => {
      const names = Array.isArray(given) ? given : [];
      if (names.some((name) => !PLAYER_IDS.includes(name))) {
        throw new AppError('session-players.nobody', `Players: ${PLAYER_IDS.join(', ')}`);
      }
      return PLAYER_IDS.filter((id) => names.includes(id));
    };

    ctx.ui.registerRoute({ path: '/session-players', component: () => import('./BandView.vue'), props: { ctx } });
    ctx.commands.register({
      id: 'session-players.open',
      title: 'session-players.open',
      category: 'project',
      run: () => ctx.ui.navigate('/session-players'),
    });
    ctx.commands.register({
      id: 'session-players.play',
      title: 'session-players.commands.play',
      palette: false,
      undoable: true,
      description:
        'Lets drummer, bassist and pianist (`players`; default: who plays there already, else all) play along to the chords of the open song, part by part, and changes how they do: `style`, `loud` and `busy` (0 … 1), `fills` before a new part, `swing` and `feel` (0 on the beat … 1 laid back). What is not given stays. A song without chords gets four, one without tracks the tempo of the style. Returns the players left out somewhere because notes there were changed by hand.',
      params: {
        type: 'object',
        properties: {
          ...STRETCH,
          players: WHO,
          style: { type: 'string', enum: Object.keys(STYLES) },
          loud: SHARE,
          busy: SHARE,
          fills: { type: 'boolean' },
          swing: SHARE,
          feel: SHARE,
        },
      },
      run: async (p: Stretch & Partial<Omit<How, 'player'>> & { players?: PlayerId[] } = {}) => {
        if (p.style !== undefined && !(p.style in STYLES)) {
          throw new AppError('session-players.unknown', `A style: ${Object.keys(STYLES).join(', ')}`);
        }
        const asked = who(p.players);
        const parts = await partsIn(p);
        const project = ctx.project.get();
        if (!project.tracks.length) {
          await run('project.setTempo', { bpm: STYLES[(p.style as StyleId) ?? 'pop'].bpm });
        }
        if (!project.chords?.some((c) => c.chord)) {
          const { tonic, mode } = project.keyMap[0] ?? { tonic: 0, mode: 'major' as const };
          const theory = ctx.services.get('theory');
          const chords = theory.keyChords(theory.keyFor(mode === 'minor' ? tonic + 3 : tonic, 'major'));
          const timeline = timelineOf(project);
          const bars = timeline.bar(parts.at(-1)!.endTick - 1) + 1;
          await run('chord.write', {
            chords: Array.from({ length: bars }, (_, bar) => ({
              tick: timeline.barStart(bar),
              chord: chords[FIRST_CHORDS[mode][bar % 4]! - 1]!.symbol,
            })),
          });
        }
        const given = {
          ...(p.loud !== undefined && { loud: share(p.loud) }),
          ...(p.busy !== undefined && { busy: share(p.busy) }),
          ...(p.fills !== undefined && { fills: !!p.fills }),
          // another style has a swing of its own
          ...(p.style !== undefined && { style: p.style, swing: STYLES[p.style].swing }),
          ...(p.swing !== undefined && { swing: share(p.swing) }),
          ...(p.feel !== undefined && { feel: share(p.feel) }),
        };
        const skipped = new Set<PlayerId>();
        for (const part of parts) {
          const there = PLAYER_IDS.filter((id) => current(id, part));
          const players = asked.length ? asked : there.length ? there : PLAYER_IDS;
          for (const player of players) {
            // one who joins plays like the others do
            const like = current(player, part) ?? (there[0] && current(there[0], part)) ?? firstHow(player);
            const how: How = { ...like, ...given, player };
            const trackId = await trackOf(player);
            if (!(await lay(player, trackId, [clipOf(how, part.startTick, part.endTick)], part.startTick, part.endTick))) {
              skipped.add(player);
            }
          }
        }
        return [...skipped];
      },
    });
    ctx.commands.register({
      id: 'session-players.rest',
      title: 'session-players.commands.rest',
      palette: false,
      undoable: true,
      description: 'Lets players (default: all) rest in a stretch of the song; their tracks stay.',
      params: { type: 'object', properties: { ...STRETCH, players: WHO } },
      run: async (p: Stretch & { players?: PlayerId[] } = {}) => {
        const asked = who(p.players);
        const [start, end] = [p.startTick ?? 0, p.endTick ?? Infinity];
        for (const player of asked.length ? asked : PLAYER_IDS) {
          const track = tracks().find((t) => t.clips.some((c) => howOf(c)?.player === player));
          if (track) {
            // what was changed by hand stays: only their own clips are looked at
            const others = track.clips.filter((c) => howOf(c)?.player !== player);
            const own = layClips(
              track.clips.filter((c) => howOf(c)?.player === player),
              [],
              start,
              end,
              () => true,
            )!;
            await run('noteClip.setAll', { trackId: track.id, clips: [...others, ...own].sort((a, b) => a.startTick - b.startTick) });
          }
        }
      },
    });
    ctx.commands.register({
      id: 'session-players.follow',
      title: 'session-players.commands.follow',
      palette: false,
      undoable: true,
      description: 'The players play what they have anew, over the chords and bars as they are now; clips whose notes you changed stay.',
      run: async () => {
        for (const track of tracks().filter((t) => t.clips.some(howOf))) {
          const clips = track.clips.map((clip): ClipToLay => {
            const how = howOf(clip);
            return how ? { ...clip, notes: clipOf(how, clip.startTick, clip.startTick + clip.lengthTicks).notes } : clip;
          });
          if (JSON.stringify(clips) !== JSON.stringify(track.clips)) {
            await run('noteClip.setAll', { trackId: track.id, clips });
          }
        }
      },
    });
    const songOf = (p: SongAsked) => readSong(p, timelineOf(ctx.project.get()), ctx.services.get('theory'));
    ctx.commands.register({
      id: 'session-players.checkSong',
      title: 'session-players.commands.checkSong',
      palette: false,
      readOnly: true,
      description:
        'Whether `session-players.song` can write this song; fails with what is wrong. `begin`: the open song has music of its own, so begin a new one first.',
      params: SONG_PARAMS,
      run: (p: SongAsked) => {
        songOf(p);
        return { begin: !isOurs(ctx.project.get()) };
      },
    });
    ctx.commands.register({
      id: 'session-players.song',
      title: 'session-players.commands.song',
      palette: false,
      undoable: true,
      description:
        'Writes a whole song in one go: its parts with their chords, played by drums, bass and keys. To change a song written like this, send all of it again with the change. Returns the players left out somewhere because notes there were changed by hand.',
      params: SONG_PARAMS,
      run: (p: SongAsked) => {
        const song = songOf(p);
        if (!isOurs(ctx.project.get())) {
          throw new AppError('session-players.taken', 'The open song has music of its own; begin a new one first');
        }
        return writeSong(ctx, song, run);
      },
    });
    ctx.glossary.registerTerm({ id: 'laid-back', title: 'session-players.terms.feel.title', text: 'session-players.terms.feel.text' });
  },
};
