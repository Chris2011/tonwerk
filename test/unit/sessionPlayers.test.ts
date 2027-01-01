import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { CommandRegistry } from '@/commands/registry';
import type { PluginContext } from '@/plugin-api';
import { liveCodingPlugin } from '@/plugins/builtin/live-coding';
import { loopsPlugin } from '@/plugins/builtin/loops';
import { sessionPlayersPlugin } from '@/plugins/builtin/session-players';
import { firstHow, play, PLAYER_IDS, STYLES, type How, type StyleId } from '@/plugins/builtin/session-players/band';
import { howOf } from '@/plugins/builtin/session-players/clips';
import de from '@/plugins/builtin/session-players/i18n/de.json';
import en from '@/plugins/builtin/session-players/i18n/en.json';
import { registerChordCommands } from '@/project/chordCommands';
import { registerClipCommands } from '@/project/clipCommands';
import { layClips, type ClipToLay } from '@/project/layClips';
import { registerProjectCommands } from '@/project/projectCommands';
import { createProjectRepo } from '@/project/projectRepo';
import { createProjectSession } from '@/project/projectSession';
import { createProjectHistory, useProjectStore } from '@/project/projectStore';
import { registerSectionCommands } from '@/project/sectionCommands';
import { registerTimeCommands } from '@/project/timeCommands';
import { Emitter } from '@/shared/events';
import { TonwerkDb } from '@/shared/storage/db';
import { theory } from '@/theory/startTheory';
import { chordLine, voiced } from '@/theory/phrase';

const BAR = 3840;

describe('a line of steps over chords', () => {
  const line = (steps: string, chords: string[], perBar = 16) =>
    chordLine(steps, 'bass', (tick) => chords[Math.floor(tick / 1920)] ?? '', { steps: chords.length * 8, perBar }).map(
      (n) => [n.tick / 240, n.durationTicks / 240, n.pitch % 12] as const,
    );

  it('a held note is played again when the chord changes, and rests where there is none', () => {
    expect(line('1---------------', ['C', 'C'])).toEqual([[0, 16, 0]]);
    expect(line('1---------------', ['C', 'G'])).toEqual([
      [0, 8, 0],
      [8, 8, 7],
    ]);
    expect(line('1---------------', ['C', ''])).toEqual([[0, 8, 0]]);
  });

  it('leads to the next chord, plays a slash chord’s bass, and bars of another length', () => {
    // the last beat a semitone under the F that comes
    expect(line('1-----------a---', ['C', 'C', 'F', 'F'])).toEqual([
      [0, 12, 0],
      [12, 4, 4],
      [16, 12, 5],
      [28, 4, 4],
    ]);
    expect(line('1.2.3.4.........', ['C/G']).map(([, , pc]) => pc)).toEqual([7, 4, 0, 7]);
    // three four: twelve steps, then it begins again
    expect(line('1...............', ['C', 'C', 'C'], 12).map(([step]) => step)).toEqual([0, 12]);
  });

  it('voices sevenths, suspended and odd chords, and no nonsense', () => {
    expect(
      voiced('keys', 'Cmaj7')!
        .all.map((p) => p % 12)
        .sort((a, b) => a - b),
    ).toEqual([0, 4, 7, 11]);
    expect(voiced('guitar', 'Gsus4')!.single.map((p) => p % 12)).toEqual([7, 2, 7, 0]);
    expect(voiced('keys', 'Bdim')!.single).toHaveLength(4);
    expect(voiced('keys', 'E5')!.all).toHaveLength(2);
    expect(voiced('keys', 'Hello')).toBeUndefined();
    for (const chord of ['C', 'E5', 'F#m7b5', 'G13', 'Bbsus2', 'D/F#']) {
      for (const voice of ['bass', 'keys', 'pad', 'guitar'] as const) {
        const { single, all } = voiced(voice, chord)!;
        expect(
          [...single, ...all].every((p) => p >= 28 && p <= 84),
          `${voice} ${chord}`,
        ).toBe(true);
      }
    }
  });
});

describe('the band', () => {
  it('every style has lines of one bar for all, and a name', () => {
    expect(Object.keys(en['session-players'].styles)).toEqual(Object.keys(STYLES));
    expect(Object.keys(de['session-players'].styles)).toEqual(Object.keys(STYLES));
    for (const [id, style] of Object.entries(STYLES)) {
      for (const line of [...style.drums.flatMap((d) => Object.values(d)), ...style.bass, ...style.keys]) {
        expect(line, id).toHaveLength(16);
      }
    }
  });

  const chords = (tick: number) => ['C', 'G', 'Am', 'F'][Math.floor(tick / BAR) % 4]!;
  const played = (how: Partial<How>, bars = 8) => play({ ...firstHow('drums'), ...how }, bars * BAR, 16, chords);

  it('plays inside its part, whatever the knobs', () => {
    for (const style of Object.keys(STYLES) as StyleId[]) {
      for (const player of PLAYER_IDS) {
        for (const at of [0, 0.5, 1]) {
          const notes = played({ player, style, loud: at, busy: at, swing: at, feel: at });
          expect(notes.length, `${style} ${player}`).toBeGreaterThan(4);
          expect(notes.every((n) => n.tick >= 0 && n.durationTicks > 0 && n.tick + n.durationTicks <= 8 * BAR)).toBe(true);
          expect(notes.every((n) => n.velocity >= 1 && n.velocity <= 127)).toBe(true);
        }
      }
    }
  });

  it('plays more and louder as it is told, the same every time', () => {
    expect(played({ busy: 1 }).length).toBeGreaterThan(played({ busy: 0 }).length);
    const loudness = (loud: number) => Math.max(...played({ player: 'bass', loud }).map((n) => n.velocity));
    expect(loudness(1)).toBeGreaterThan(loudness(0) + 20);
    expect(played({ loud: 0.9 })[0]).toBeDefined();
    expect(played({ loud: 0.9 }).some((n) => n.pitch === 49)).toBe(true);
    expect(played({ loud: 0.5 }).some((n) => n.pitch === 49)).toBe(false);
    expect(played({})).toEqual(played({}));
  });

  it('fills lead on at the end only, swing and feel come late', () => {
    const toms = (how: Partial<How>) => played(how).filter((n) => n.pitch === 50 || n.pitch === 45);
    expect(toms({ fills: true }).every((n) => n.tick >= 7.5 * BAR)).toBe(true);
    expect(toms({ fills: true }).length).toBeGreaterThan(0);
    expect(toms({ fills: false })).toEqual([]);
    const second = (how: Partial<How>) => played({ player: 'bass', style: 'rock', ...how })[1]!.tick;
    expect(second({ swing: 0 })).toBe(480);
    expect(second({ swing: 0, feel: 1 })).toBe(520);
    const ride = played({ style: 'swing', swing: 1 }).filter((n) => n.pitch === 51);
    expect(ride.slice(0, 3).map((n) => n.tick)).toEqual([0, 960, 1600]);
  });
});

describe('clips laid on a track', () => {
  const clip = (from: number, bars: number, by?: string): ClipToLay => ({
    id: `c${from}`,
    startTick: from * BAR,
    lengthTicks: bars * BAR,
    notes: [
      { tick: 0, durationTicks: 10, pitch: 1, velocity: 1 },
      { tick: 2 * BAR, durationTicks: 10, pitch: 2, velocity: 1 },
    ],
    ...(by && { made: { by, how: {} } }),
  });
  const ours = (c: ClipToLay) => c.made?.by === 'x';

  it('take the place of their own, in the middle of one too, and know where in their phrase they are', () => {
    const laid = layClips([clip(0, 8, 'x')], [clip(2, 4, 'x')], 2 * BAR, 6 * BAR, ours)!;
    expect(laid.map((c) => [c.id, c.startTick / BAR, c.lengthTicks / BAR, c.made?.skip])).toEqual([
      ['c0', 0, 2, undefined],
      ['c2', 2, 4, undefined],
      [undefined, 6, 2, 6 * BAR],
    ]);
  });

  it('leave what somebody played', () => {
    expect(layClips([clip(0, 4)], [clip(2, 1, 'x')], 2 * BAR, 3 * BAR, ours)).toBeUndefined();
    expect(layClips([clip(0, 2)], [clip(2, 1, 'x')], 2 * BAR, 3 * BAR, ours)).toHaveLength(2);
  });
});

let dbs = 0;
describe('loops and the band in a song', () => {
  beforeEach(() => setActivePinia(createPinia()));

  function setup() {
    const store = useProjectStore();
    const history = createProjectHistory(store);
    const commands = new CommandRegistry((label, fn, merge) => history.transact(label, fn, merge));
    const last = { get: async () => undefined, set: async () => {} };
    const repo = createProjectRepo(new TonwerkDb(`band-${++dbs}`));
    const info = async () => ({ sampleRate: 48_000, frames: 1 });
    registerProjectCommands(
      commands,
      store,
      history,
      createProjectSession(store, history, repo, last, async () => () => {}),
    );
    registerSectionCommands(commands, store);
    registerChordCommands(commands, store);
    registerClipCommands(commands, store, info);
    registerTimeCommands(commands, store, info);
    const services: Record<string, unknown> = {
      theory,
      audio: { store: { info }, song: { changed: new Emitter<void>() }, engine: {} },
      instruments: { forTrack: () => ({ id: 'x', drums: false }) },
    };
    const kept = new Map<string, string>();
    const nothing = () => {};
    const ctx = {
      commands,
      project: { get: () => store.project },
      i18n: { t: (key: string) => key.split('.').at(-1)!, registerMessages: nothing },
      ui: { registerRoute: nothing, registerHomeTile: nothing, toast: nothing },
      glossary: { registerTerm: nothing },
      services: { get: (id: string) => services[id] },
      storage: {
        get: async (key: string, fallback: unknown) => JSON.parse(kept.get(key) ?? JSON.stringify(fallback)),
        set: async (key: string, value: unknown) => void kept.set(key, JSON.stringify(value)),
      },
    } as unknown as PluginContext;
    void loopsPlugin.activate(ctx);
    void sessionPlayersPlugin.activate(ctx);
    void liveCodingPlugin.activate(ctx);
    const run = async <R>(id: string, params?: unknown) => {
      const result = await commands.execute<R>(id, params);
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    };
    const track = (name: string) => {
      const found = store.project.tracks.find((t) => t.name === name);
      return found?.kind === 'instrument' ? found : undefined;
    };
    const roots = (name: string, bars: number[]) =>
      bars.map((bar) => {
        const clip = track(name)!.clips.find((c) => c.startTick <= bar * BAR && c.startTick + c.lengthTicks > bar * BAR)!;
        return clip.notes.find((n) => n.tick >= bar * BAR - clip.startTick)!.pitch % 12;
      });
    const chords = () => (store.project.chords ?? []).map((c) => `${c.tick / BAR}${c.chord}`).join(' ');
    return { store, history, run, track, roots, chords };
  }

  it('the band begins with one command: chords, three tracks, part by part – and goes in one undo', async () => {
    const { store, history, run, track, roots, chords } = setup();
    expect(await run('session-players.play', {})).toEqual([]);
    expect(chords()).toMatch(/^0C 1G 2Am 3F 4C/);
    expect(store.project.tracks.map((t) => t.name)).toEqual(['drums', 'bass', 'keys']);
    expect(track('bass')!.clips.map((c) => [c.startTick / BAR, c.lengthTicks / BAR])).toEqual([
      [0, 8],
      [8, 8],
    ]);
    expect(roots('bass', [0, 1, 2, 3, 9])).toEqual([0, 7, 9, 5, 7]);
    history.undo();
    expect(store.project.tracks).toEqual([]);
    expect(store.project.chords ?? []).toEqual([]);
  });

  it('a whole song from its parts and chords, written again in place of itself', async () => {
    const { store, history, run, track, roots, chords } = setup();
    const song = {
      title: 'Rain',
      style: 'rock',
      key: 'G major',
      parts: 'Intro (2 bars, keys): G - D\nVerse (8): G | D | Em | C D\nChorus (4, busy): C, G\nverse (4, soft)',
    };
    expect(await run('session-players.checkSong', song)).toEqual({ begin: false });
    expect(await run('session-players.song', song)).toEqual([]);
    expect(store.project).toMatchObject({ title: 'Rain', tempoMap: [{ bpm: 120 }], keyMap: [{ tonic: 7, mode: 'major' }] });
    const sections = () => store.project.sections.map((s) => [s.name, s.startTick / BAR, s.endTick / BAR]);
    expect(sections()).toEqual([
      ['Intro', 0, 2],
      ['Verse', 2, 10],
      ['Chorus', 10, 14],
      ['verse', 14, 18],
    ]);
    expect(chords()).toBe('0G 1D 2G 3D 4Em 5C 5.5D 6G 7D 8Em 9C 9.5D 10C 11G 12C 13G 15D 16Em 17C 17.5D');
    expect(roots('bass', [2, 4, 10])).toEqual([7, 4, 0]);
    expect(track('bass')!.clips.map((c) => c.startTick / BAR)).toEqual([2, 10, 14]);
    const loud = track('drums')!.clips.map((c) => howOf(c)!.loud);
    expect(loud[1]).toBeGreaterThan(loud[0]!);
    expect(loud[2]).toBeLessThan(loud[0]!);

    // again with a change: nothing of the first is left, its tracks stay
    const ids = store.project.tracks.map((t) => t.id);
    await run('session-players.song', { tempo: 90, parts: 'Strophe: Am | F' });
    expect([sections(), chords(), store.project.tempoMap[0]!.bpm]).toEqual([[['Strophe', 0, 2]], '0Am 1F', 90]);
    expect(store.project.keyMap[0]).toMatchObject({ tonic: 9, mode: 'minor' });
    expect(store.project.tracks.map((t) => t.id).sort()).toEqual(ids.sort());
    expect(store.project.tracks.flatMap((t) => (t.kind === 'instrument' ? t.clips : []))).toHaveLength(3);
    history.undo();
    expect(sections()).toHaveLength(4);

    // a note changed by hand makes it somebody's own song
    await run('noteClip.setNotes', { id: track('bass')!.clips[0]!.id, notes: [{ tick: 0, durationTicks: 960, pitch: 40 }] });
    expect(await run('session-players.checkSong', song)).toEqual({ begin: true });
    await expect(run('session-players.song', song)).rejects.toMatchObject({ code: 'session-players.taken' });
  });

  it('patterns written again take the place of what they wrote, and of nothing else', async () => {
    const { store, run, track } = setup();
    await run('live-coding.add', { text: 'tempo: 100\ndrums: kick hihat\nbass: c', bars: 2 });
    const [drums] = store.project.tracks;
    await run('track.set', { id: drums!.id, volumeDb: -3 });
    await run('track.add', { kind: 'instrument', name: 'mine' });
    await run('noteClip.add', { trackId: track('mine')!.id, startTick: 0, notes: [{ tick: 0, durationTicks: 8 * BAR, pitch: 60 }] });
    await run('live-coding.add', { text: 'tempo: 130\ndrums: kick\npiano: c', again: true });
    expect(store.project.tracks.map((t) => t.name)).toEqual(['drums', 'mine', 'piano']);
    expect(store.project.tracks[0]).toMatchObject({ id: drums!.id, volumeDb: -3 });
    // as long as it was, and in the tempo of the song it is part of
    expect(track('drums')!.clips.map((c) => [c.startTick, c.lengthTicks, c.notes.length])).toEqual([[0, 2 * BAR, 2]]);
    expect(store.project.tempoMap[0]!.bpm).toBe(100);
    await run('track.remove', { id: track('mine')!.id });
    await run('live-coding.add', { text: 'drums: snare', again: true });
    expect([store.project.tracks.length, store.project.tempoMap[0]!.bpm]).toEqual([1, 100]);
    await run('live-coding.add', { text: 'tempo: 130\ndrums: snare', again: true });
    expect(store.project.tempoMap[0]!.bpm).toBe(130);
    // without the word it is one more
    await run('live-coding.add', { text: 'drums: snare' });
    expect(store.project.tracks).toHaveLength(2);
  });

  it('says what is wrong with a song', async () => {
    const { run } = setup();
    const check = (song: object) => run('session-players.checkSong', { parts: 'A: C', ...song });
    await expect(check({ style: 'polka' })).rejects.toMatchObject({ code: 'session-players.unknown' });
    for (const parts of ['', 'Verse', 'A (99): C', 'A (harp): C', 'C | G']) {
      await expect(check({ parts }), parts).rejects.toMatchObject({ code: 'session-players.song' });
    }
    await expect(check({ parts: 'A: C Xyz' })).rejects.toMatchObject({ code: 'chords.unknown' });
  });

  it('a part gets another way to play, and who joins plays like the others', async () => {
    const { run, track } = setup();
    await run('section.add', { name: 'Verse', startBar: 0, endBar: 4 });
    await run('section.add', { name: 'Chorus', startBar: 4, endBar: 8 });
    await run('session-players.play', { players: ['drums', 'bass'] });
    await run('session-players.play', { startTick: 4 * BAR, endTick: 8 * BAR, style: 'rock', loud: 0.9 });
    const hows = (name: string) => track(name)!.clips.map((c) => howOf(c)!);
    expect(hows('bass').map((h) => [h.style, h.loud])).toEqual([
      ['pop', 0.6],
      ['rock', 0.9],
    ]);
    await run('session-players.play', { players: ['keys'] });
    expect(hows('keys').map((h) => [h.player, h.style])).toEqual([
      ['keys', 'pop'],
      ['keys', 'rock'],
    ]);
    await run('session-players.rest', { players: ['keys'], startTick: 0, endTick: 4 * BAR });
    expect(hows('keys')).toHaveLength(1);
    await expect(run('session-players.play', { style: 'polka' })).rejects.toMatchObject({ code: 'session-players.unknown' });
    // a name that is wrong is told, not taken for everybody
    await expect(run('session-players.play', { players: ['bassist'] })).rejects.toMatchObject({ code: 'session-players.nobody' });
    await expect(run('session-players.rest', { players: ['bassist'] })).rejects.toMatchObject({ code: 'session-players.nobody' });
  });

  it('follows the chords; what somebody changed stays, and is told', async () => {
    const { run, track, roots } = setup();
    await run('session-players.play', { players: ['bass'] });
    const [first, second] = track('bass')!.clips;
    await run('noteClip.setNotes', { id: first!.id, notes: [{ tick: 0, durationTicks: 960, pitch: 40 }] });
    expect(track('bass')!.clips[0]!.made).toBeUndefined();
    await run('chord.set', { tick: 8 * BAR, chord: 'E7' });
    await run('session-players.follow');
    expect(roots('bass', [0, 8])).toEqual([4, 4]);
    expect(track('bass')!.clips[0]!.notes).toHaveLength(1);
    expect(track('bass')!.clips[1]!.id).toBe(second!.id);
    expect(await run('session-players.play', { busy: 1 })).toEqual(['bass']);
    expect(track('bass')!.clips[0]!.notes).toHaveLength(1);
  });

  it('a loop brings chords where there are none, and follows those there are', async () => {
    const { store, history, run, track, roots, chords } = setup();
    await run('loops.add', { id: 'bounce', startTick: 0, endTick: 4 * BAR });
    expect(chords()).toBe('0C 1G 2Am 3F 4');
    expect(store.project.tempoMap[0]!.bpm).toBe(112);
    await run('chord.write', {
      chords: [
        { tick: 0, chord: 'D' },
        { tick: 2 * BAR, chord: 'A' },
      ],
    });
    await run('loops.follow');
    expect(roots('bass', [0, 1, 2, 3])).toEqual([2, 2, 9, 9]);
    // another bass loop in the middle: its neighbours go on with their own phrase
    await run('loops.add', { id: 'stroll', startTick: BAR, endTick: 2 * BAR });
    expect(track('bass')!.clips.map((c) => [c.made!.how.id, c.startTick / BAR, c.made!.skip ?? 0])).toEqual([
      ['bounce', 0, 0],
      ['stroll', 1, 0],
      ['bounce', 2, 2 * BAR],
    ]);
    const before = JSON.stringify(track('bass')!.clips);
    await run('loops.follow');
    expect(JSON.stringify(track('bass')!.clips)).toBe(before);
    // and so they do when bars are cut
    await run('time.remove', { startBar: 2, endBar: 3 });
    await run('loops.follow');
    expect(roots('bass', [2])).toEqual([9]);
    history.undo();
    // one changed by hand is nobody's loop any more: the next goes on a track of its own
    await run('noteClip.setNotes', { id: track('bass')!.clips[0]!.id, notes: [{ tick: 0, durationTicks: 1, pitch: 40 }] });
    const tracks = store.project.tracks.length;
    await run('loops.add', { id: 'stroll', startTick: 0, endTick: BAR });
    expect(store.project.tracks).toHaveLength(tracks + 1);
  });
});
