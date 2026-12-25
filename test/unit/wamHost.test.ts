import { describe, expect, it, vi } from 'vitest';
import type { WebAudioModule } from '@webaudiomodules/api';
import type { EffectType, InstrumentType, PluginContext } from '@/plugin-api';
import { hostedOf } from '../../plugins/wam-host/src/hostedWam';
import { addressOf, createWams, type KeptWam, type Outside } from '../../plugins/wam-host/src/wams';

type Sent = { type: string; time: number; data: { bytes?: number[]; id?: string; value?: number } };
const URL_OF_IT = 'https://example.org/fuzz/index.js';

/** A module as others write them: a node with knobs, a state, and events. */
function fakeWam(descriptor: object = {}, more: Record<string, number> = {}) {
  let extra = 'as delivered';
  const values: Record<string, number> = { drive: 3, mode: 1, ...more };
  const events: Sent[] = [];
  const audioNode = {
    connect: vi.fn((to: unknown) => to),
    disconnect: vi.fn(),
    destroy: vi.fn(),
    getState: async () => ({ extra, values: { ...values } }),
    setState: vi.fn(async (state: { extra: string; values: object }) => {
      extra = state.extra;
      Object.assign(values, state.values);
    }),
    getParameterInfo: async () => ({
      drive: { id: 'drive', label: 'Drive', type: 'float', minValue: 0, maxValue: 10, defaultValue: 5, discreteStep: 0 },
      mode: { id: 'mode', label: '', type: 'choice', choices: ['a', 'b', 'c'], minValue: 0, maxValue: 1, defaultValue: 0 },
      ...Object.fromEntries(
        Object.keys(more).map((id) => [id, { id, label: id, type: 'float', minValue: -3.4e38, maxValue: 3.4e38, defaultValue: 0 }]),
      ),
    }),
    getParameterValues: async () => Object.fromEntries(Object.entries(values).map(([id, value]) => [id, { id, value, normalized: false }])),
    setParameterValues: vi.fn(async (given: Record<string, { value: number }>) => {
      Object.entries(given).forEach(([id, { value }]) => (values[id] = value));
    }),
    scheduleEvents: (...given: Sent[]) => void events.push(...given),
    clearEvents: () => void events.splice(0),
  };
  const wam = {
    audioNode,
    descriptor: {
      identifier: 'org.example.fuzz',
      name: 'Fuzz',
      vendor: 'Example',
      hasAudioInput: true,
      hasAudioOutput: true,
      ...descriptor,
    },
  };
  return { wam: wam as unknown as WebAudioModule, audioNode, events, values, turn: (to: string) => (extra = to) };
}

const node = () => ({ connect: vi.fn((to: unknown) => to), disconnect: vi.fn() });
const audio = { currentTime: 0, createGain: node } as unknown as BaseAudioContext;

async function studio(made: () => ReturnType<typeof fakeWam>, kept: KeptWam[] = []) {
  const data = new Map<string, unknown>([['wams', kept]]);
  const effects = new Map<string, EffectType>();
  const instruments = new Map<string, InstrumentType>();
  const register = <T extends { id: string }>(all: Map<string, T>) => ({
    register: (type: T) => {
      all.set(type.id, type);
      return { dispose: () => void all.delete(type.id) };
    },
  });
  const services = { effects: register(effects), instruments: register(instruments), audio: { engine: { context: audio } } };
  const ctx = {
    storage: {
      get: async (key: string, or: unknown) => data.get(key) ?? or,
      set: async (key: string, v: unknown) => void data.set(key, v),
    },
    services: { get: (id: keyof typeof services) => services[id] },
  } as unknown as PluginContext;
  const outside = {
    load: vi.fn<Outside['load']>(async () => ({
      default: { isWebAudioModuleConstructor: true, createInstance: async () => made().wam },
    })),
    host: vi.fn(async () => 'group'),
  };
  return { wams: await createWams(ctx, outside), effects, instruments, outside, data };
}

describe('modules of others', () => {
  it('come from https or this computer only', () => {
    expect(addressOf(' https://example.org/fuzz/ ')).toBe(URL_OF_IT);
    expect(addressOf('http://localhost:8080/index.js')).toBe('http://localhost:8080/index.js');
    for (const bad of ['http://example.org/index.js', 'javascript:alert(1)', 'data:text/javascript,1', 'blob:https://x/1', 'fuzz', '']) {
      expect(() => addressOf(bad)).toThrow(expect.objectContaining({ code: 'wam-host.address' }));
    }
  });

  it('are learned once, and run again only when a song uses them', async () => {
    const first = await studio(fakeWam);
    const id = await first.wams.add(URL_OF_IT);
    expect(id).toBe('wam-host.org.example.fuzz');
    expect(first.effects.get(id)).toMatchObject({
      name: 'Fuzz',
      settings: 'wam-host.settings',
      params: [
        // it starts where the module starts, not where it says it does
        { id: 'drive', name: 'Drive', min: 0, max: 10, step: 0.1, default: 3 },
        { id: 'mode', name: 'mode', min: 0, max: 2, step: 1, default: 1 },
      ],
    });
    const again = await studio(fakeWam, first.data.get('wams') as KeptWam[]);
    expect([...again.effects.keys()]).toEqual([id]);
    expect(again.outside.load).not.toHaveBeenCalled();
    again.effects.get(id)!.create(audio, {});
    expect(again.outside.load).toHaveBeenCalledWith(URL_OF_IT);
    await again.wams.remove(id);
    expect(again.effects.size).toBe(0);
    expect(again.data.get('wams')).toEqual([]);
  });

  it('made with Faust get plain names, and switches where they name no range', async () => {
    const { wams, effects } = await studio(() => fakeWam({}, { '/untitled/Dry/wet_mix': 1 }));
    expect(effects.get(await wams.add(URL_OF_IT))!.params.at(-1)).toMatchObject({
      id: '/untitled/Dry/wet_mix',
      name: 'Dry/wet mix',
      min: 0,
      max: 1,
      step: 1,
      default: 1,
    });
  });

  it('that are none, or fit nowhere, are refused', async () => {
    const noWam = await studio(fakeWam);
    noWam.outside.load.mockResolvedValue({ default: () => {} });
    await expect(noWam.wams.add(URL_OF_IT)).rejects.toMatchObject({ code: 'wam-host.notWam' });
    noWam.outside.load.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(noWam.wams.add(URL_OF_IT)).rejects.toMatchObject({ code: 'wam-host.notLoaded' });
    const notes = await studio(() => fakeWam({ hasAudioInput: false, hasAudioOutput: false }));
    await expect(notes.wams.add(URL_OF_IT)).rejects.toMatchObject({ code: 'wam-host.unfit' });
    expect(notes.data.get('wams')).toEqual([]);
  });
});

describe('an effect of others', () => {
  async function inSlot(params: Record<string, number>, state?: string) {
    const fuzz = fakeWam();
    const { wams, effects } = await studio(() => fuzz);
    const type = effects.get(await wams.add(URL_OF_IT))!;
    fuzz.audioNode.setParameterValues.mockClear();
    return { ...fuzz, effect: type.create(audio, params, state) };
  }

  it('lets the sound past until it is there, then takes its settings and turns only what changed', async () => {
    const state = JSON.stringify({ extra: 'mine', values: { drive: 1 } });
    const { effect, audioNode, values } = await inSlot({ drive: 7, mode: 1 }, state);
    const input = effect.input as unknown as ReturnType<typeof node>;
    expect(input.connect).toHaveBeenLastCalledWith(effect.output);
    await effect.ready!();
    expect(input.disconnect).toHaveBeenCalledWith(effect.output);
    expect(input.connect).toHaveBeenLastCalledWith(audioNode);
    expect(audioNode.setState).toHaveBeenCalledWith({ extra: 'mine', values: { drive: 1 } });
    expect(values).toEqual({ drive: 7, mode: 1 });
    effect.set({ drive: 7, mode: 2 }, undefined, state);
    effect.set({ drive: 9, mode: 2 }, new Set(['drive']), state);
    await effect.ready!();
    expect(audioNode.setParameterValues.mock.calls.slice(1)).toEqual([[{ mode: { id: 'mode', value: 2, normalized: false } }]]);
    expect(audioNode.setState).toHaveBeenCalledTimes(1);
  });

  it('keeps what was set in its window, and an undo brings back what was before', async () => {
    const { effect, audioNode, values, turn } = await inSlot({ drive: 3, mode: 1 });
    const wam = hostedOf(effect)!;
    await wam.ready();
    turn('turned in its window');
    values.drive = 8;
    const kept = (await wam.snapshot())!;
    expect(kept.params).toEqual({ drive: 8, mode: 1 });
    expect(JSON.parse(kept.state).extra).toBe('turned in its window');
    // the project says the same back: nothing to do
    effect.set(kept.params, undefined, kept.state);
    await wam.ready();
    expect(audioNode.setState).not.toHaveBeenCalled();
    effect.set({ drive: 3, mode: 1 }, undefined, undefined);
    await wam.ready();
    expect(audioNode.setState).toHaveBeenLastCalledWith({ extra: 'as delivered', values: { drive: 3, mode: 1 } });
    expect(values.drive).toBe(3);
  });

  it('follows lines, and one that is dropped leaves the others', async () => {
    const { effect, events } = await inSlot({});
    const line = (id: string) => effect.params!(id)[0]!.param;
    line('drive').setValueAtTime(1, 0);
    line('drive').linearRampToValueAtTime(2, 5);
    line('mode').setValueAtTime(1, 4);
    line('drive').cancelScheduledValues(3);
    await effect.ready!();
    expect(events.map((e) => [e.type, e.data.id, e.data.value, e.time])).toEqual([
      ['wam-automation', 'drive', 1, 0],
      ['wam-automation', 'mode', 1, 4],
    ]);
  });

  it('that cannot be loaded says so when it is waited for', async () => {
    const { wams, effects, outside } = await studio(fakeWam);
    const type = effects.get(await wams.add(URL_OF_IT))!;
    outside.load.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(type.create(audio, {}).ready!()).rejects.toMatchObject({ code: 'wam-host.notLoaded', params: { name: 'Fuzz' } });
  });
});

it('an instrument of others plays notes as MIDI, holds them, and falls silent', async () => {
  const synth = fakeWam({ identifier: 'org.example.synth', isInstrument: true, hasAudioInput: false });
  const { wams, instruments } = await studio(() => synth);
  const type = instruments.get(await wams.add(URL_OF_IT))!;
  const out = node();
  const instrument = type.create(audio, out as unknown as AudioNode);
  await instrument.ready!();
  expect(synth.audioNode.connect).toHaveBeenLastCalledWith(out);
  const heard = () => synth.events.map((e) => [e.time, ...e.data.bytes!]);
  instrument.play({ pitch: 60, velocity: 90, time: 1, duration: 1 });
  instrument.hold({ pitch: 64, velocity: 80, time: 0 })(0.5);
  expect(heard()).toEqual([
    [1, 0x90, 60, 90],
    [1.999, 0x80, 60, 0],
    [0, 0x90, 64, 80],
    [0.5, 0x80, 64, 0],
  ]);
  instrument.silence(0.2);
  expect(heard()).toEqual([
    [0.2, 0x80, 60, 0],
    [0.2, 0x80, 64, 0],
  ]);
});
