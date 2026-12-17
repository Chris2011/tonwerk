import { expect, it, vi } from 'vitest';
import { canFreeze, Freezer, withoutEffects } from '@/player/freezer';
import { createProject, createTrack } from '@/project/schema';
import type { InstrumentTrack, Project } from '@/project/types';

const slot = (id: string, key?: string) => ({ id, effect: 'x.eq', bypass: false, params: {}, ...(key ? { key } : {}) });

function setUp() {
  const project = createProject();
  const keys = createTrack('instrument', 'Keys') as InstrumentTrack;
  keys.clips = [{ id: 'n', startTick: 0, lengthTicks: 960, notes: [{ tick: 0, durationTicks: 960, pitch: 60, velocity: 100 }] }];
  const voice = { ...createTrack('audio', 'Voice'), inserts: [slot('a')] };
  project.tracks = [voice, keys];
  let open: Project = project;
  let idle = true;
  let n = 0;
  const render = vi.fn(async (_one: Project) => ({ id: `file${++n}`, frames: 100 }));
  const remove = vi.fn(async (_id: string) => {});
  const changed = vi.fn();
  const freezer = new Freezer({ project: () => open, idle: () => idle, render, remove, changed });
  return {
    project,
    keys,
    voice,
    freezer,
    render,
    remove,
    changed,
    play: (on: boolean) => (idle = !on),
    other: () => (open = createProject()),
  };
}

it('plays a frozen track from its file, live again after a change until that is made too', async () => {
  const { keys, freezer, render, remove, changed } = setUp();
  await freezer.work();
  expect(render).not.toHaveBeenCalled();
  Object.assign(keys, { frozen: true, volumeDb: -6, pan: 0.5, mute: true });
  await freezer.work();
  expect(freezer.clipOf(keys)).toMatchObject({ sourceId: 'file1', startTick: 0, lengthSamples: 100 });
  expect(changed).toHaveBeenCalledTimes(1);
  // made as it sounds before its fader, which still moves it
  expect(render.mock.calls[0]![0].tracks).toMatchObject([{ name: 'Keys', volumeDb: 0, pan: 0, mute: false }]);
  keys.volumeDb = -12;
  expect(freezer.clipOf(keys)).toBeDefined();
  keys.inserts = [slot('b')];
  expect(freezer.clipOf(keys)).toBeUndefined();
  await freezer.work();
  expect(freezer.clipOf(keys)?.sourceId).toBe('file2');
  expect(remove).toHaveBeenCalledWith('file1');
  keys.frozen = false;
  expect(freezer.clipOf(keys)).toBeUndefined();
});

it('works only while nothing plays, and changes nothing in the middle of the song', async () => {
  const { keys, freezer, render, play } = setUp();
  keys.frozen = true;
  play(true);
  await freezer.work();
  expect(render).not.toHaveBeenCalled();
  play(false);
  render.mockImplementationOnce(async () => {
    play(true);
    return { id: 'late', frames: 100 };
  });
  await freezer.work();
  expect(freezer.clipOf(keys)).toBeUndefined();
  freezer.swap();
  expect(freezer.clipOf(keys)?.sourceId).toBe('late');
});

it('gives a track back its effects while it is played by hand, and when its file is gone', async () => {
  const { keys, freezer } = setUp();
  keys.frozen = true;
  await freezer.work();
  expect([freezer.take(keys), freezer.take(keys)]).toEqual([true, false]);
  expect(freezer.clipOf(keys)).toBeUndefined();
  keys.trimDb = 3;
  await freezer.work();
  expect(freezer.clipOf(keys)?.sourceId).toBe('file2');
  expect([freezer.lost('other'), freezer.lost('file2')]).toEqual([false, true]);
  expect(freezer.clipOf(keys)).toBeUndefined();
});

it('freezes the heaviest track by itself when the sound falls behind the clock – not for a page that slept', async () => {
  const { keys, voice, freezer } = setUp();
  for (const [audio, wall] of [
    [0, 0],
    [0.5, 0.5],
    [0.99, 1],
    [1, 60], // asleep
    [1.5, 60.5],
  ] as const) {
    freezer.watch(audio, wall);
  }
  await freezer.work();
  expect(freezer.clipOf(keys)).toBeUndefined();
  freezer.watch(1.85, 61);
  await freezer.work();
  expect([!!freezer.clipOf(keys), !!freezer.clipOf(voice)]).toEqual([true, false]);
  freezer.watch(2.2, 61.5);
  await freezer.work();
  expect(freezer.clipOf(voice)).toBeDefined();
});

it('does not try again what cannot be made, and forgets everything with the song', async () => {
  const { keys, voice, freezer, render, remove, other } = setUp();
  Object.assign(keys, { frozen: true });
  Object.assign(voice, { frozen: true });
  render.mockRejectedValueOnce(new Error('empty'));
  await freezer.work();
  await freezer.work();
  expect(render).toHaveBeenCalledTimes(2);
  expect([!!freezer.clipOf(voice), !!freezer.clipOf(keys)]).toEqual([false, true]);
  freezer.reset();
  expect(remove).toHaveBeenCalledWith('file1');
  // another song opened while it worked
  render.mockImplementationOnce(async () => {
    other();
    return { id: 'stray', frames: 1 };
  });
  await freezer.work();
  expect(remove).toHaveBeenLastCalledWith('stray');
});

it('leaves alone what listens to another track; what is frozen keeps its fader lines only', () => {
  const track = createTrack('audio', 'Pad');
  expect(canFreeze({ ...track, inserts: [slot('a')] })).toBe(true);
  expect(canFreeze({ ...track, inserts: [slot('a', 'voice')] })).toBe(false);
  expect(canFreeze(createTrack('bus', 'Reverb'))).toBe(false);
  const lanes = [
    { target: 'volume' as const, points: [] },
    { target: 'insert:a:mix' as const, points: [] },
  ];
  expect(withoutEffects({ ...track, trimDb: 3, phase: true, inserts: [slot('a')], automation: lanes })).toMatchObject({
    trimDb: 0,
    phase: false,
    inserts: [],
    automation: [{ target: 'volume' }],
  });
});
