import { describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import type { PluginContext } from '@/plugin-api';
import { createMetronomeController } from '@/plugins/builtin/metronome-ui/metronomeController';
import { Emitter } from '@/shared/events';

function fakeAudio() {
  const transport = {
    beat: new Emitter(),
    running: new Emitter<boolean>(),
    beatsPerBar: 4,
    position: 0,
    setBpm: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
  };
  const audio = { engine: { context: { currentTime: 0 }, resume: async () => undefined }, transport, metronome: { enabled: false } };
  const storage = { get: async <T>(_key: string, fallback: T) => fallback, set: async () => undefined };
  const ctx = { services: { get: () => audio }, storage } as unknown as PluginContext;
  return { ctx, audio, transport };
}
/** Stored choices load asynchronously; change them only after that. */
const loaded = () => new Promise((resolve) => setTimeout(resolve));

describe('metronome controller', () => {
  it('turns the click off for a silent, visual-only metronome – also while it runs', async () => {
    const { ctx, audio } = fakeAudio();
    const metronome = createMetronomeController(ctx);
    await loaded();
    await metronome.start();
    expect(audio.metronome.enabled).toBe(true);
    metronome.sound.value = false;
    await nextTick();
    expect(audio.metronome.enabled).toBe(false);
    metronome.stop();
    await metronome.start();
    expect(audio.metronome.enabled).toBe(false);
  });

  it('stops when something else starts to play', async () => {
    const { ctx, audio, transport } = fakeAudio();
    const metronome = createMetronomeController(ctx);
    await loaded();
    await metronome.start();
    transport.running.emit(false);
    expect(metronome.playing.value).toBe(false);
    expect(audio.metronome.enabled).toBe(false);
  });

  it('gives the pendulum the position on the audio clock, never before the first beat', async () => {
    const { ctx, transport } = fakeAudio();
    const metronome = createMetronomeController(ctx);
    transport.position = 2.5;
    expect(metronome.position()).toBe(0); // stopped
    await metronome.start();
    expect(metronome.position()).toBe(2.5);
    transport.position = -0.1; // the short lead-in before the first click
    expect(metronome.position()).toBe(0);
  });
});
