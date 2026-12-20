import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CommandRegistry } from '@/commands/registry';
import { paramsOf } from '@/effects/effects';
import type { Instrument } from '@/instruments/instruments';
import { registerNoteEffectCommands } from '@/noteEffects/noteEffectCommands';
import { NoteEffectRegistry } from '@/noteEffects/noteEffects';
import { LiveKeys } from '@/player/liveKeys';
import { notesIn } from '@/player/notes';
import { arp, chords, NOTE_EFFECTS, scale } from '@/plugins/builtin/midi-effects/effects';
import de from '@/plugins/builtin/midi-effects/i18n/de.json';
import en from '@/plugins/builtin/midi-effects/i18n/en.json';
import { createProjectHistory, useProjectStore } from '@/project/projectStore';
import { createProject, createTrack } from '@/project/schema';
import { timelineOf } from '@/project/timeline';
import type { InstrumentTrack, Note } from '@/project/types';

const registry = new NoteEffectRegistry();
NOTE_EFFECTS.forEach((type) => registry.register(type));

const note = (pitch: number, tick = 0, durationTicks = 960): Note => ({ pitch, tick, durationTicks, velocity: 100 });
const C = { key: { tonic: 0, mode: 'major' as const }, chordAt: () => '' };
const pitches = (notes: readonly Note[]) => notes.map((n) => n.pitch);
const run = (type: (typeof NOTE_EFFECTS)[number], notes: Note[], params = {}, context: typeof C | object = C) =>
  type.apply(notes, paramsOf(type, params), context as typeof C);

describe('note effects', () => {
  it('have texts for all they show, and presets of knobs they have', () => {
    const look = (texts: object, key: string) =>
      key.split('.').reduce<unknown>((at, part) => (at as Record<string, unknown>)?.[part], texts);
    for (const type of NOTE_EFFECTS) {
      const options = type.params.flatMap((p) => p.options?.map((o) => o.name) ?? []);
      for (const key of [type.name, type.hint, ...type.params.map((p) => p.name), ...options, ...type.presets.map((p) => p.name)]) {
        expect(
          [look(en, key), look(de, key)].every((text) => typeof text === 'string'),
          key,
        ).toBe(true);
      }
      for (const preset of type.presets) {
        expect(paramsOf(type, preset.params)).toEqual({ ...paramsOf(type), ...preset.params });
        expect(Object.keys(preset.params)).toEqual(type.params.map((p) => p.id));
      }
    }
  });

  it('no wrong notes: the nearest of the key, of five, or of the chord', () => {
    expect(
      pitches(
        run(
          scale,
          [60, 61, 66, 70].map((p) => note(p)),
        ),
      ),
    ).toEqual([60, 60, 65, 69]);
    expect(pitches(run(scale, [note(65)], { to: 1 }))).toEqual([64]);
    const chordAt = (tick: number) => (tick < 960 ? 'C' : 'F');
    expect(pitches(run(scale, [note(62), note(62, 960)], { to: 2 }, { ...C, chordAt }))).toEqual([60, 60]);
    expect(pitches(run(scale, [note(59), note(59, 960)], { to: 2 }, { ...C, chordAt }))).toEqual([60, 60]);
    // no chord there: the key
    expect(pitches(run(scale, [note(61)], { to: 2 }))).toEqual([60]);
    expect(pitches(run(scale, [note(64)], {}, { ...C, key: { tonic: 0, mode: 'minor' } }))).toEqual([63]);
  });

  it('a chord from one key: in the key, fixed, with a seventh, open, strummed – each note once', () => {
    expect(pitches(run(chords, [note(60)]))).toEqual([60, 64, 67]);
    expect(pitches(run(chords, [note(62)]))).toEqual([62, 65, 69]);
    expect(pitches(run(chords, [note(71)], { seventh: 1 }))).toEqual([71, 74, 77, 81]);
    expect(pitches(run(chords, [note(61)], { shape: 2 }))).toEqual([61, 64, 68]);
    expect(pitches(run(chords, [note(60)], { open: 1 }))).toEqual([60, 67, 76]);
    const strummed = run(chords, [note(60)], { strum: 20 });
    expect(strummed.map((n) => [n.tick, n.durationTicks])).toEqual([
      [0, 960],
      [20, 940],
      [40, 920],
    ]);
    expect(pitches(run(chords, [note(60), note(64)])).sort()).toEqual([60, 64, 67, 71]);
  });

  it('an arpeggio on the grid, in its order, anew with other keys', () => {
    const triad = [64, 60, 67].map((p) => note(p));
    const ticks = run(arp, triad, { rate: 240, gate: 50 });
    expect(ticks.map((n) => [n.tick, n.durationTicks])).toEqual([0, 240, 480, 720].map((t) => [t, 120]));
    expect(pitches(ticks)).toEqual([60, 64, 67, 60]);
    expect(pitches(run(arp, triad, { order: 1 }))).toEqual([67, 64, 60, 67]);
    expect(pitches(run(arp, triad, { order: 2, rate: 160 }))).toEqual([60, 64, 67, 64, 60, 64]);
    expect(pitches(run(arp, triad, { order: 3 }))).toEqual([64, 60, 67, 64]);
    expect(pitches(run(arp, [note(60)], { octaves: 2 }))).toEqual([60, 72, 60, 72]);
    // played a little late or early, still from the first step on
    expect(run(arp, [note(60, 30)], { rate: 480 })[0]!.tick).toBe(0);
    expect(run(arp, [note(60, 950)], { rate: 480 })[0]!.tick).toBe(960);
    const two = run(arp, [...triad, ...[62, 65, 69].map((p) => note(p, 960))]);
    expect(pitches(two)).toEqual([60, 64, 67, 60, 62, 65, 69, 62]);
    expect(run(arp, [])).toEqual([]);
  });
});

describe('note effects of a track', () => {
  it('change what is played, not the clip – within it, and in the order of the row', () => {
    const project = createProject();
    const track = createTrack('instrument', 'Keys') as InstrumentTrack;
    track.clips.push({ id: 'c', startTick: 3840, lengthTicks: 960, notes: [note(60, 0, 2000)] });
    track.noteEffects = [
      { id: '1', effect: 'midi-effects.chords', bypass: false, params: {} },
      { id: '2', effect: 'midi-effects.arp', bypass: false, params: {} },
      { id: '3', effect: 'gone.plugin', bypass: false, params: {} },
    ];
    const timeline = timelineOf(project);
    const play = (from?: number, to?: number) =>
      notesIn(track, timeline, from, to, registry.chain(track.noteEffects, project)?.apply).map((n) => [n.at, n.pitch]);
    const all = [
      [2, 60],
      [2.125, 64],
      [2.25, 67],
      [2.375, 60],
    ];
    expect(play()).toEqual(all);
    // in windows: each once, the row goes on
    expect([...play(0, 2.2), ...play(2.2, 5)]).toEqual(all);
    expect(track.clips[0]!.notes).toHaveLength(1);
    track.noteEffects.forEach((slot) => (slot.bypass = true));
    expect(registry.chain(track.noteEffects, project)).toBeUndefined();
    expect(play()).toEqual([[2, 60]]);
  });

  it('are added, changed, moved and taken away, each with undo', async () => {
    setActivePinia(createPinia());
    const store = useProjectStore();
    const history = createProjectHistory(store);
    const commands = new CommandRegistry((label, fn, merge) => history.transact(label, fn, merge));
    registerNoteEffectCommands(commands, store);
    store.project.tracks.push(
      { ...(createTrack('instrument', 'Keys') as InstrumentTrack), id: 't' },
      { ...createTrack('audio', 'A'), id: 'a' },
    );
    const execute = async <R>(id: string, params: object) => {
      const result = await commands.execute<R>(id, { trackId: 't', ...params });
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    };
    const row = () => (store.project.tracks[0] as InstrumentTrack).noteEffects?.map((s) => s.effect) ?? [];
    const first = await execute<string>('noteEffect.add', { effect: 'x.arp', params: { rate: 240, bad: 'no' } });
    await execute('noteEffect.add', { effect: 'x.scale', at: 0 });
    expect(row()).toEqual(['x.scale', 'x.arp']);
    await execute('noteEffect.set', { id: first, at: 0, params: { gate: 50 }, bypass: true });
    expect((store.project.tracks[0] as InstrumentTrack).noteEffects![0]).toEqual({
      id: first,
      effect: 'x.arp',
      bypass: true,
      params: { rate: 240, gate: 50 },
    });
    await execute('noteEffect.remove', { id: first });
    expect(row()).toEqual(['x.scale']);
    history.undo();
    expect(row()).toEqual(['x.arp', 'x.scale']);
    await expect(execute('noteEffect.set', { id: 'nope' })).rejects.toMatchObject({ code: 'insert.notFound' });
    await expect(execute('noteEffect.add', { trackId: 'a', effect: 'x' })).rejects.toMatchObject({ code: 'track.notFound' });
  });
});

describe('keys played live through note effects', () => {
  let time: number;
  let tick: () => void;
  beforeEach(() => (time = 10));

  function setup(effects: string[]) {
    const played: [number, number][] = [];
    const released: number[] = [];
    const instrument = {
      play: (n) => played.push([Math.round((n.time - 10) * 1000), n.pitch]),
      hold: (n) => {
        played.push([Math.round((n.time - 10) * 1000), n.pitch]);
        return () => released.push(n.pitch);
      },
    } as Partial<Instrument> as Instrument;
    const clear = vi.fn();
    const keys = new LiveKeys({
      now: () => time,
      timer: { set: (fn) => ((tick = fn), 1), clear },
      instrument: () => instrument,
      chain: () =>
        registry.chain(
          effects.map((effect) => ({ id: effect, effect, bypass: false, params: {} })),
          createProject(),
        ),
      // 120 a minute, from the first key on
      clock: () => ({ tickAt: (t) => (t - 10) * 1920, timeAt: (at) => 10 + at / 1920 }),
    });
    return { keys, played, released, clear };
  }

  it('one key is a chord, and all of it is let go of', () => {
    const { keys, played, released } = setup(['midi-effects.chords']);
    const up = keys.down(60, 100);
    expect(played).toEqual([
      [0, 60],
      [0, 64],
      [0, 67],
    ]);
    up();
    expect(released).toEqual([60, 64, 67]);
    const plain = setup([]);
    plain.keys.down(61, 100)();
    expect([plain.played, plain.released]).toEqual([[[0, 61]], [61]]);
  });

  it('an arpeggio goes on while a key is down, each note once, and ends with it', () => {
    const { keys, played, clear } = setup(['midi-effects.chords', 'midi-effects.arp']);
    const up = keys.down(60, 100);
    for (; time < 10.5; time += 0.025) {
      tick();
    }
    expect(played.slice(0, 5)).toEqual([
      [0, 60],
      [125, 64],
      [250, 67],
      [375, 60],
      [500, 64],
    ]);
    expect(new Set(played.map(String)).size).toBe(played.length);
    up();
    expect(clear).toHaveBeenCalled();
  });
});
