import { describe, expect, it, vi } from 'vitest';
import type { AudioEngine } from '@/audio/audioEngine';
import { SongTransport } from '@/audio/songTransport';
import { audibleOf, Channels, gainOf, levelsOf } from '@/player/channels';
import { envelopeOf, piecesOf, type PlayedClip } from '@/player/pieces';
import { ProjectPlayer } from '@/player/projectPlayer';
import { createProject, createTrack } from '@/project/schema';
import { timelineOf } from '@/project/timeline';
import { PPQ, type AudioClip, type AudioTrack, type InstrumentTrack } from '@/project/types';
import { AppError } from '@/shared/errors';

const RATE = 44_100;
const clip = (over: Partial<PlayedClip> = {}): PlayedClip => ({ start: 1, offset: 0, length: 2 * RATE, fadeIn: 0, fadeOut: 0, ...over });

describe('pieces of a clip', () => {
  it('join without a gap or an overlap, whatever the clock says', () => {
    for (const time of [100, 100.0123456, 3 / RATE + 0.5 / RATE, 7.00001133786848]) {
      // 60 windows of an odd length; the clip begins at an odd place
      const c = clip({ start: 1.00001133786848, length: 100_000 });
      const pieces = Array.from({ length: 60 }, (_, i) => ({ time: time + i * 0.0777, from: i * 0.0777, to: (i + 1) * 0.0777 })).flatMap(
        (s) => piecesOf(c, [s], RATE, false),
      );
      expect(pieces[0]!.at).toBe(0);
      pieces.slice(1).forEach((p, i) => {
        expect(p.start).toBe(pieces[i]!.end);
        expect(p.at).toBe(pieces[i]!.at + pieces[i]!.end - pieces[i]!.start);
      });
      expect(pieces.reduce((n, p) => n + p.end - p.start, 0)).toBe(100_000);
    }
  });

  it('are cut softly where playing begins in the clip or the song loops', () => {
    const stretches = [
      { time: 10, from: 2, to: 2.5 },
      { time: 10.5, from: 0.5, to: 1.5 },
    ];
    expect(piecesOf(clip(), stretches, 1000, true)).toEqual([
      { start: 10_000, end: 10_500, at: 1000, cutIn: true, cutOut: true },
      { start: 11_000, end: 11_500, at: 0, cutIn: false, cutOut: false },
    ]);
    expect(piecesOf(clip(), stretches, 1000, false)[0]!.cutIn).toBe(false); // goes on from the window before
    expect(piecesOf(clip(), [{ time: 0, from: 3, to: 9 }], RATE, true)).toEqual([]);
  });

  it('follow the fades of the clip, also in the middle of one', () => {
    const c = clip({ length: 1000, fadeIn: 200, fadeOut: 100 });
    const piece = (start: number, end: number, at: number) => ({ start, end, at, cutIn: false, cutOut: false });
    expect(envelopeOf(c, piece(5000, 6000, 0), 1000)).toEqual([
      { frame: 5000, gain: 0 },
      { frame: 5200, gain: 1 },
      { frame: 5900, gain: 1 },
      { frame: 6000, gain: 0 },
    ]);
    expect(envelopeOf(c, piece(5100, 5150, 100), 1000)).toEqual([
      { frame: 5100, gain: 0.5 },
      { frame: 5150, gain: 0.75 },
    ]);
    const cut = envelopeOf(clip({ length: 1000 }), { ...piece(0, 500, 100), cutIn: true, cutOut: true }, 1000);
    expect(cut).toEqual([
      { frame: 0, gain: 0 },
      { frame: 3, gain: 1 },
      { frame: 497, gain: 1 },
      { frame: 500, gain: 0 },
    ]);
  });
});

describe('levels', () => {
  const t = (id: string, over = {}) => ({ id, mute: false, solo: false, volumeDb: 0, pan: 0, sends: [], ...over });
  it('mute silences; a solo silences the others; mute wins over solo', () => {
    expect([...levelsOf([t('a'), t('b', { mute: true }), t('c', { volumeDb: -6 })]).values()]).toEqual([1, 0, gainOf(-6)]);
    expect([...levelsOf([t('a'), t('b', { solo: true }), t('c', { solo: true, mute: true })]).values()]).toEqual([0, 1, 0]);
    expect(gainOf(-96)).toBe(0);
  });
});

/** Just enough of an AudioContext to see what gets scheduled. */
function fakeContext() {
  const param = () => ({ value: 1, setTargetAtTime: vi.fn(), setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() });
  const node = () => ({ connect: vi.fn((next: unknown) => next), disconnect: vi.fn() });
  const sources: { start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn>; buffer?: { length: number } }[] = [];
  const faders: { gain: ReturnType<typeof param> }[] = [];
  const ctx = {
    currentTime: 10,
    sampleRate: 1000,
    createGain: () => {
      const gain = { ...node(), gain: param() };
      faders.push(gain);
      return gain;
    },
    createConstantSource: vi.fn(() => ({ ...node(), offset: param(), start: vi.fn() })),
    createStereoPanner: () => ({ ...node(), pan: param() }),
    createAnalyser: () => ({ ...node(), fftSize: 0, getFloatTimeDomainData: (a: Float32Array) => a.fill(0.25) }),
    createBuffer: (_c: number, length: number) => ({ length, copyToChannel: vi.fn() }),
    createBufferSource: () => {
      const source = { ...node(), start: vi.fn(), stop: vi.fn(), buffer: undefined };
      sources.push(source);
      return source;
    },
  };
  return { ctx, sources, faders };
}

const settle = () => new Promise((resolve) => setTimeout(resolve));

function setUp({ originalRate = 1000 } = {}) {
  const fake = fakeContext();
  let wake: (() => void) | undefined;
  const project = createProject();
  const song = new SongTransport(() => fake.ctx.currentTime, timelineOf(project), { set: () => 1, clear: () => {} });
  const audioClip: AudioClip = {
    id: 'c',
    sourceId: 'take',
    startTick: PPQ * 2, // second 1
    offsetSamples: 0,
    lengthSamples: (20_000 * originalRate) / 1000,
    gainDb: 0,
    fadeInSamples: 0,
    fadeOutSamples: 0,
  };
  const track = { ...createTrack('audio', 'Voice'), clips: [audioClip] } as AudioTrack;
  project.tracks = [track];
  const store = {
    atRate: vi.fn(async (id: string) => ({ id, sampleRate: 1000, channels: 1, frames: 60_000, originalRate })),
    read: vi.fn(async (_id: string, _start: number, count: number) => [new Float32Array(count)]),
  };
  const onError = vi.fn();
  const player = new ProjectPlayer({
    engine: { context: fake.ctx, master: {}, resume: async () => {} } as unknown as AudioEngine,
    song,
    store,
    onError,
    timer: { set: (fn) => (wake = fn), clear: () => (wake = undefined) },
  });
  player.setProject(project);
  return { ...fake, player, project, song, store, onError, track, audioClip, wake: () => wake?.() };
}

describe('project player', () => {
  it('schedules clips window by window, each piece once and joined to the next', async () => {
    const { player, sources, ctx, wake, store } = setUp();
    await player.play();
    await settle();
    // the first window ends at 15 s on the clock; the song began at 10.05, the clip at 11.05
    expect(store.read.mock.calls).toEqual([['take', 0, 3950]]);
    expect(sources[0]!.start).toHaveBeenCalledWith(11.05, 0);
    ctx.currentTime = 10.5;
    wake();
    await settle();
    expect(store.read.mock.calls[1]).toEqual(['take', 3950, 5000]);
    expect(sources[1]!.start).toHaveBeenCalledWith(15, 0);
    wake();
    await settle();
    expect(sources).toHaveLength(2); // far enough ahead
  });

  it('scales a clip whose audio was recorded at another rate', async () => {
    const { player, store } = setUp({ originalRate: 500 });
    await player.play();
    await settle();
    expect(store.read.mock.calls[0]).toEqual(['take', 0, 3950]);
  });

  it('drops everything on stop – also audio that is still being read', async () => {
    const { player, song, sources, store } = setUp();
    await player.play();
    await settle();
    song.stop();
    expect(sources[0]!.stop).toHaveBeenCalledWith(10.003);
    let arrive: (audio: Float32Array<ArrayBuffer>[]) => void = () => {};
    store.read.mockImplementationOnce(() => new Promise((resolve) => (arrive = resolve)));
    await player.play();
    await settle();
    song.stop();
    arrive([new Float32Array(100)]);
    await settle();
    expect(sources).toHaveLength(1);
  });

  it('leaves out what arrives too late', async () => {
    const { player, sources, store, ctx } = setUp();
    store.read.mockImplementationOnce(async (_id, _start, count) => {
      ctx.currentTime = 12; // the clip was due at 11.05
      return [new Float32Array(count)];
    });
    await player.play();
    await settle();
    expect(sources[0]!.start).toHaveBeenCalledWith(12.01, 0.96);
  });

  it('plays an edited clip anew, but only moves the fader for a volume', async () => {
    const { player, project, track, sources, faders } = setUp();
    await player.play();
    await settle();
    track.volumeDb = -6;
    player.setProject(project);
    await settle();
    expect(sources).toHaveLength(1);
    // the listening (input, stereo, mono), master, then input, post and fader of the channel
    expect(faders[8]!.gain.setTargetAtTime).toHaveBeenLastCalledWith(gainOf(-6), 10, 0.01);
    track.clips[0]!.startTick = 0;
    player.setProject(project);
    await settle();
    expect(sources[0]!.stop).toHaveBeenCalledWith(10.063);
    expect(sources[1]!.start).toHaveBeenCalledWith(10.06, 0);
  });

  it('follows the tempo; another project begins stopped at its start', async () => {
    const { player, project, song } = setUp();
    player.setProject({ ...project, tempoMap: [{ tick: 0, bpm: 60 }] });
    expect(song.secondsAt(PPQ)).toBe(1);
    song.seek(5);
    await player.play();
    song.setLoop({ startTick: 0, endTick: PPQ });
    player.setProject(createProject());
    expect([song.playing, song.position, song.loop]).toEqual([false, 0, undefined]);
    expect(song.secondsAt(PPQ)).toBe(0.5);
  });

  it('plays the notes of instrument tracks on their instrument, and silences them on a stop', async () => {
    const fake = fakeContext();
    const project = createProject();
    const song = new SongTransport(() => fake.ctx.currentTime, timelineOf(project), { set: () => 1, clear: () => {} });
    const instrument = { play: vi.fn(), hold: vi.fn(), silence: vi.fn(), dispose: vi.fn() };
    const create = vi.fn(() => instrument);
    const prepare = vi.fn(async (_ctx: BaseAudioContext, _pitches: Iterable<number>) => expect(instrument.play).not.toHaveBeenCalled());
    const keys = createTrack('instrument', 'Keys') as InstrumentTrack;
    keys.clips = [
      { id: 'n', startTick: PPQ * 2, lengthTicks: PPQ * 2, notes: [{ tick: 0, durationTicks: PPQ, pitch: 60, velocity: 100 }] },
    ];
    project.tracks = [keys];
    const player = new ProjectPlayer({
      engine: { context: fake.ctx, master: {}, resume: async () => {} } as unknown as AudioEngine,
      song,
      store: { atRate: vi.fn(), read: vi.fn() },
      onError: vi.fn(),
      instruments: { forTrack: () => ({ id: 'x.synth', name: 'x', prepare, create }) },
      timer: { set: () => 1, clear: () => {} },
    });
    player.setProject(project);
    await player.play();
    expect(create).toHaveBeenCalledTimes(1);
    expect(prepare).toHaveBeenCalledWith(fake.ctx, [60]);
    expect(instrument.play).toHaveBeenCalledWith({ pitch: 60, velocity: 100, time: 11.05, duration: 0.5 });
    song.stop();
    expect(instrument.silence).toHaveBeenCalledWith(10);
    // another instrument for the track: the old one goes
    keys.instrument = { instrumentId: 'x.organ' };
    player.setProject(project);
    instrument.play.mockClear();
    await player.play();
    expect(create).toHaveBeenCalledTimes(2);
    expect(instrument.dispose).toHaveBeenCalledTimes(1);
  });

  it('waits for an instrument that loads, tells when it cannot, and gives it what it keeps without making it anew', async () => {
    const fake = fakeContext();
    const project = createProject();
    const song = new SongTransport(() => fake.ctx.currentTime, timelineOf(project), { set: () => 1, clear: () => {} });
    const ready = vi.fn(async () => expect(song.playing).toBe(false));
    const instrument = { play: vi.fn(), hold: vi.fn(), silence: vi.fn(), dispose: vi.fn(), restore: vi.fn(), ready };
    const create = vi.fn((..._made: unknown[]) => instrument);
    const track = createTrack('instrument', 'Keys') as InstrumentTrack;
    track.instrument = { instrumentId: 'x.synth', state: 'one' };
    project.tracks = [track];
    const onError = vi.fn();
    const player = new ProjectPlayer({
      engine: { context: fake.ctx, master: {}, resume: async () => {} } as unknown as AudioEngine,
      song,
      store: { atRate: vi.fn(), read: vi.fn() },
      onError,
      instruments: { forTrack: () => ({ id: 'x.synth', name: 'x', create }) },
      timer: { set: () => 1, clear: () => {} },
    });
    player.setProject(project);
    await player.play();
    expect(ready).toHaveBeenCalledTimes(1);
    expect(song.playing).toBe(true);
    expect(create.mock.calls[0]![3]).toBe('one');
    song.stop();
    track.instrument.state = 'two';
    player.setProject(project);
    expect(player.made(track.id)).toBe(instrument);
    expect(instrument.restore).toHaveBeenLastCalledWith('two');
    expect(create).toHaveBeenCalledTimes(1);
    // the rest of the song plays without it
    const lost = new Error('offline');
    ready.mockRejectedValueOnce(lost);
    await player.play();
    expect(onError).toHaveBeenCalledWith(lost);
    expect(song.playing).toBe(true);
  });

  it('plays a frozen instrument track from its file, the instrument itself silent', async () => {
    const fake = fakeContext();
    const project = createProject();
    const song = new SongTransport(() => fake.ctx.currentTime, timelineOf(project), { set: () => 1, clear: () => {} });
    const instrument = { play: vi.fn(), hold: vi.fn(), silence: vi.fn(), dispose: vi.fn() };
    const keys = { ...createTrack('instrument', 'Keys'), frozen: true } as InstrumentTrack;
    keys.clips = [{ id: 'n', startTick: 0, lengthTicks: PPQ * 8, notes: [{ tick: 0, durationTicks: PPQ, pitch: 60, velocity: 100 }] }];
    project.tracks = [keys];
    const read = vi.fn(async (_id: string, _start: number, count: number) => [new Float32Array(count)]);
    const remove = vi.fn(async () => {});
    vi.useFakeTimers();
    const player = new ProjectPlayer({
      engine: { context: fake.ctx, master: {}, resume: async () => {} } as unknown as AudioEngine,
      song,
      store: { atRate: async (id: string) => ({ id, sampleRate: 1000, channels: 2, frames: 9000, originalRate: 1000 }), read },
      onError: vi.fn(),
      instruments: { forTrack: () => ({ id: 'x.synth', name: 'x', create: () => instrument }) },
      timer: { set: () => 1, clear: () => {} },
      freeze: { render: async () => ({ id: 'ice', frames: 9000 }), remove },
    });
    player.setProject(project);
    await vi.advanceTimersByTimeAsync(1100);
    vi.useRealTimers();
    await player.play();
    await settle();
    expect(read.mock.calls[0]![0]).toBe('ice');
    expect(instrument.play).not.toHaveBeenCalled();
    // a note changed in the middle of the song: live at once
    keys.clips[0]!.notes.push({ tick: PPQ, durationTicks: PPQ, pitch: 64, velocity: 100 });
    player.setProject(project);
    expect(instrument.play).toHaveBeenCalled();
    song.stop();
  });

  it('says once when audio is missing, and plays the rest', async () => {
    const { player, project, track, store, onError, sources } = setUp();
    track.clips.push({ ...track.clips[0]!, id: 'd', sourceId: 'gone' });
    player.setProject(project);
    store.atRate.mockImplementation(async (id) => {
      if (id === 'gone') {
        throw new AppError('audio.notFound', 'gone');
      }
      return { id, sampleRate: 1000, channels: 1, frames: 60_000, originalRate: 1000 };
    });
    await player.play();
    await settle();
    player.setProject({ ...project, tracks: [{ ...track, clips: [...track.clips].reverse() }] });
    await settle();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(sources.length).toBeGreaterThanOrEqual(2);
  });
});

describe('channels', () => {
  it('come and go with the tracks', () => {
    const { ctx, faders } = fakeContext();
    const channels = new Channels(ctx as unknown as BaseAudioContext, {} as AudioNode);
    const track = createTrack('audio', 'a');
    channels.update([track]);
    expect(faders[0]!.gain.value).toBe(1);
    expect(channels.input(track.id)).toBeDefined();
    channels.update([]);
    expect(channels.input(track.id)).toBeUndefined();
  });

  it('bring a track in with its trim, its phase turned by a negative gain', () => {
    const { ctx, faders } = fakeContext();
    const channels = new Channels(ctx as unknown as BaseAudioContext, {} as AudioNode);
    channels.update([{ ...createTrack('audio', 'a'), trimDb: 6, phase: true }]);
    // master, then the input of the channel
    expect(faders[3]!.gain.setTargetAtTime).toHaveBeenLastCalledWith(-gainOf(6), 10, 0.01);
  });

  it('add the level of a VCA fader to its tracks, and mute them with it', () => {
    const { ctx, faders } = fakeContext();
    const channels = new Channels(ctx as unknown as BaseAudioContext, {} as AudioNode);
    const vca = { id: 'v', name: 'Drums', volumeDb: -6, mute: false };
    const track = { ...createTrack('audio', 'a'), volumeDb: -3, vca: 'v' };
    channels.update([track], 0, [vca]);
    // master, then input, post and fader of the channel
    expect(faders[5]!.gain.setTargetAtTime).toHaveBeenLastCalledWith(gainOf(-9), 10, 0.01);
    expect(channels.automatable(track.id, 'volume')[0]!.scale(-3)).toBeCloseTo(gainOf(-9));
    channels.update([track], 0, [{ ...vca, mute: true }]);
    expect(faders[3]!.gain.setTargetAtTime).toHaveBeenLastCalledWith(0, 10, 0.01);
  });

  it('play the tracks of a folder through it, and back into the mix when they leave it', () => {
    const { ctx, faders } = fakeContext();
    const made = vi.spyOn(ctx, 'createStereoPanner');
    const channels = new Channels(ctx as unknown as BaseAudioContext, {} as AudioNode);
    const folder = { ...createTrack('bus', 'Drums'), folded: false };
    const kick = { ...createTrack('audio', 'Kick'), folder: folder.id };
    channels.update([folder, kick]);
    const pan = made.mock.results[1]!.value;
    expect(pan.connect).toHaveBeenLastCalledWith(channels.input(folder.id));
    channels.update([folder, { ...kick, folder: undefined }]);
    expect(pan.disconnect).toHaveBeenLastCalledWith(channels.input(folder.id));
    // the mix: before the master's effects
    expect(pan.connect).toHaveBeenLastCalledWith(faders[1]);
    // the folder went, the track that still names it plays into the mix
    channels.update([folder, kick]);
    channels.update([kick]);
    expect(pan.connect).toHaveBeenLastCalledWith(faders[1]);
  });

  it('send tracks to buses, before or after the fader, and only there', () => {
    const { ctx, faders } = fakeContext();
    const channels = new Channels(ctx as unknown as BaseAudioContext, {} as AudioNode);
    const bus = createTrack('bus', 'Reverb');
    const voice = { ...createTrack('audio', 'Voice'), sends: [{ id: 's', target: bus.id, levelDb: -6, preFader: false }] };
    const stray = { ...createTrack('audio', 'Stray'), sends: [{ id: 'x', target: voice.id, levelDb: 0, preFader: true }] };
    channels.update([voice, stray, bus]);
    // master, the mix before it (in, after its effects), then input, post (after the inserts) and fader of each channel, then the one send there may be
    expect(faders).toHaveLength(3 + 3 * 3 + 1);
    expect(faders.at(-1)!.gain.value).toBeCloseTo(gainOf(-6));
    voice.sends[0]!.levelDb = -12;
    channels.update([voice, stray, bus]);
    expect(faders).toHaveLength(13); // the same send, only its level follows
    expect(faders.at(-1)!.gain.setTargetAtTime).toHaveBeenLastCalledWith(gainOf(-12), 10, 0.01);
    expect(channels.peaks().get('master')).toBe(0.25);
  });
});

describe('inserts', () => {
  it('lead the sound of the track that drives an effect into its key, after that track’s effects', () => {
    const { ctx, faders } = fakeContext();
    const key = { connect: vi.fn(), disconnect: vi.fn() };
    const node = () => ({ connect: vi.fn((next: unknown) => next), disconnect: vi.fn() });
    const effects = {
      get: (id: string) => ({
        id,
        name: id,
        params: [],
        presets: [],
        create: () => ({ input: node(), output: node(), key, set: () => {}, dispose: () => {} }) as never,
      }),
    };
    const channels = new Channels(ctx as unknown as BaseAudioContext, {} as AudioNode, effects);
    const voice = createTrack('audio', 'Voice');
    const music = createTrack('audio', 'Music');
    music.inserts = [{ id: 'd', effect: 'x.duck', bypass: false, params: {}, key: voice.id }];
    channels.update([voice, music]);
    // master, then the voice's input and post: its post leads into the key
    const post = faders[4]! as unknown as { connect: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn> };
    expect(post.connect).toHaveBeenCalledWith(key);
    // and silence with it: a key whose track has ended stays one
    const silence = ctx.createConstantSource.mock.results[0]!.value;
    expect(silence.connect).toHaveBeenCalledWith(key);
    channels.update([voice, music]);
    expect(post.connect).toHaveBeenCalledTimes(2); // its fader, the key – made once
    music.inserts = [{ id: 'd', effect: 'x.duck', bypass: false, params: {} }];
    channels.update([voice, music]);
    expect(post.disconnect).toHaveBeenCalledWith(key);
    expect(silence.disconnect).toHaveBeenCalledWith(key);
  });

  it('follow the line of a smart control on every knob it turns, which the effect then leaves alone', () => {
    const { ctx, faders } = fakeContext();
    const knob = { value: 0, setValueAtTime: vi.fn() };
    const automated: unknown[] = [];
    const node = () => ({ connect: vi.fn((next: unknown) => next), disconnect: vi.fn() });
    const effects = {
      get: (id: string) => ({
        id,
        name: id,
        params: [{ id: 'mix', name: 'm', min: 0, max: 100, default: 0 }],
        presets: [],
        create: () =>
          ({
            input: node(),
            output: node(),
            set: (_p: unknown, a: unknown) => automated.push(a),
            params: () => [{ param: knob, scale: (v: number) => v / 100 }],
            dispose: () => {},
          }) as never,
      }),
    };
    const channels = new Channels(ctx as unknown as BaseAudioContext, {} as AudioNode, effects);
    const track = {
      ...createTrack('audio', 'a'),
      inserts: [{ id: 'r', effect: 'x.verb', bypass: false, params: {} }],
      controls: [
        {
          id: 'k',
          name: 'Room',
          value: 0,
          maps: [
            { target: 'insert:r:mix' as const, from: 0, to: 60 },
            { target: 'volume' as const, from: -12, to: 0 },
          ],
        },
      ],
      automation: [{ target: 'control:k' as const, points: [{ tick: 0, value: 1 }] }],
    };
    channels.update([track]);
    channels.update([track]);
    expect(automated.at(-1)).toEqual(new Set(['mix']));
    const moved = channels.automatable(track.id, 'control:k');
    expect(moved.map((m) => m.param)).toEqual([knob, faders[5]!.gain]);
    expect(moved.map((m) => m.scale(0.5))).toEqual([0.3, gainOf(-6)]);
    // the fader is left to the line
    expect(faders[5]!.gain.setTargetAtTime).not.toHaveBeenCalled();
  });

  it('join their effects in order, leave out the bypassed, and let go of the removed', () => {
    const { ctx } = fakeContext();
    const made: { id: string; disposed: boolean; params: unknown }[] = [];
    const node = () => ({ connect: vi.fn((next: unknown) => next), disconnect: vi.fn() });
    const effects = {
      get: (id: string) =>
        id === 'x.gone'
          ? undefined
          : {
              id,
              name: id,
              params: [{ id: 'amount', name: 'a', min: 0, max: 10, default: 5 }],
              presets: [],
              create: (_c: unknown, params: unknown) => {
                const record = { id, disposed: false, params, input: node(), output: node() };
                made.push(record);
                return {
                  input: record.input,
                  output: record.output,
                  set: (p: unknown) => (record.params = p),
                  dispose: () => (record.disposed = true),
                } as never;
              },
            },
    };
    const channels = new Channels(ctx as unknown as BaseAudioContext, {} as AudioNode, effects);
    const slot = (id: string, effect: string, bypass = false, params = {}) => ({ id, effect, bypass, params });
    const track = {
      ...createTrack('audio', 'a'),
      inserts: [slot('1', 'x.eq', false, { amount: 99 }), slot('2', 'x.gone'), slot('3', 'x.verb')],
    };
    channels.update([track]);
    expect(made.map((m) => [m.id, m.params])).toEqual([
      ['x.eq', { amount: 10 }],
      ['x.verb', { amount: 5 }],
    ]);
    track.inserts = [slot('3', 'x.verb', true)];
    channels.update([track]);
    expect(made.map((m) => m.disposed)).toEqual([true, false]);
    expect(made).toHaveLength(2); // the reverb stays, only bypassed
  });
});

describe('automation in the player', () => {
  it('ramps the fader along the line, and leaves its own value alone', async () => {
    const { player, project, track, faders, wake } = setUp();
    track.automation = [
      {
        target: 'volume',
        points: [
          { tick: 0, value: 0 },
          { tick: PPQ * 4, value: -60 },
        ],
      },
    ];
    player.setProject(project);
    await player.play();
    wake();
    const fader = faders[8]!.gain;
    // set at the start, then down to nothing at second 2 – followed every 50 ms
    expect(fader.setValueAtTime).toHaveBeenCalledWith(1, 10.05);
    expect(fader.linearRampToValueAtTime).toHaveBeenCalledWith(0, expect.closeTo(12.05));
    expect(fader.linearRampToValueAtTime.mock.calls.length).toBeGreaterThan(40);
    expect(fader.setTargetAtTime).not.toHaveBeenCalled();
  });
});

describe('levels with buses', () => {
  const t = (id: string, over = {}) => ({ id, mute: false, solo: false, volumeDb: 0, pan: 0, sends: [], ...over });
  it('a solo keeps the buses: they carry what is soloed', () => {
    expect([...audibleOf([t('a', { solo: true }), t('b'), t('bus', { kind: 'bus' })]).values()]).toEqual([true, false, true]);
    expect([...audibleOf([t('a'), t('bus', { kind: 'bus', mute: true })]).values()]).toEqual([true, false]);
    // a folder's mute and solo are those of the tracks in it
    const folder = (more: object) => t('f', { kind: 'bus', folded: false, ...more });
    expect([...audibleOf([folder({ mute: true }), t('in', { folder: 'f' }), t('out')]).values()]).toEqual([false, false, true]);
    expect([...audibleOf([folder({ solo: true }), t('in', { folder: 'f' }), t('out')]).values()]).toEqual([true, true, false]);
  });
});
