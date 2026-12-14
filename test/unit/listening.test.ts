import { expect, it, vi } from 'vitest';
import { ListenNode } from '@/player/listening';

it('dims by 20 dB and sums to one channel, only on request', () => {
  const gains: { gain: { value: number }; channelCount: number; channelCountMode: string }[] = [];
  const ctx = {
    createGain: () => {
      const g = { gain: { value: 1 }, channelCount: 2, channelCountMode: 'max', connect: vi.fn((n: unknown) => n) };
      gains.push(g);
      return g;
    },
  };
  const node = new ListenNode(ctx as unknown as BaseAudioContext, {} as AudioNode);
  const [input, stereo, mono] = gains;
  expect([mono!.channelCount, mono!.channelCountMode, mono!.gain.value]).toEqual([1, 'explicit', 0]);
  node.set({ mono: true, dim: true });
  expect([input!.gain.value, stereo!.gain.value, mono!.gain.value]).toEqual([0.1, 0, 1]);
  node.set({ dim: false });
  expect([input!.gain.value, node.state.mono]).toEqual([1, true]);
});
