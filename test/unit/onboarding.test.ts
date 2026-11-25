import { describe, expect, it, vi } from 'vitest';
import { AppError, type PluginContext } from '@/plugin-api';
import { normalizeAnswers, packagesFor, playsGuitar, usesMicrophone } from '@/plugins/onboarding/answers';
import { createOnboarding } from '@/plugins/onboarding/onboarding';

describe('onboarding answers', () => {
  it('turns instruments and goals into packages, without doubles', () => {
    expect(packagesFor({ instruments: ['acoustic', 'bass'], goals: ['beats'] })).toEqual(['riffwerk', 'taktwerk']);
    expect(packagesFor({ instruments: ['drums'], goals: ['beats', 'learn'] })).toEqual(['taktwerk']);
    expect(packagesFor({ instruments: [], goals: ['explore'] })).toEqual([]);
  });

  it('asks for the playing hand only for instruments with a neck, for the microphone only with an instrument', () => {
    expect(playsGuitar({ instruments: ['piano', 'ukulele'] })).toBe(true);
    expect(playsGuitar({ instruments: ['piano', 'voice'] })).toBe(false);
    expect(usesMicrophone({ instruments: ['voice'] })).toBe(true);
    expect(usesMicrophone({ instruments: [] })).toBe(false);
  });

  it('drops stored values it does not know', () => {
    expect(normalizeAnswers({ goals: ['learn', 'fly'] as never, experience: 'guru' as never, instruments: 'piano' as never })).toEqual({
      goals: ['learn'],
      experience: 'new',
      instruments: [],
      hand: 'right',
    });
  });
});

/** The stored answers load asynchronously; set answers only after that. */
const loaded = () => new Promise((resolve) => setTimeout(resolve));

function fakeContext(execute = vi.fn(async (_id: string, _params?: unknown): Promise<unknown> => ({ ok: true }))) {
  const navigate = vi.fn(async () => undefined);
  const storage = { get: async <T>(_key: string, fallback: T) => fallback, set: vi.fn(async () => undefined) };
  const ctx = { commands: { execute }, ui: { navigate }, storage, services: { get: () => ({}) } } as unknown as PluginContext;
  return { ctx, execute, navigate };
}

describe('onboarding', () => {
  it('sets the mode and switches the chosen instrument packages on, the other ones off', async () => {
    const { ctx, execute } = fakeContext();
    const onboarding = createOnboarding(ctx, false);
    await loaded();
    onboarding.answers.value = { goals: ['learn'], experience: 'advanced', instruments: ['piano'], hand: 'right' };
    await onboarding.applyMode();
    await onboarding.applyPackages();
    expect(execute).toHaveBeenCalledWith('app.setMode', { mode: 'pro' });
    expect(execute).toHaveBeenCalledWith('plugins.setPackageEnabled', { package: 'tastenwerk', enabled: true });
    expect(execute).toHaveBeenCalledWith('plugins.setPackageEnabled', { package: 'riffwerk', enabled: false });
    // Notes and code are not about instruments: left alone.
    expect(execute).not.toHaveBeenCalledWith('plugins.setPackageEnabled', expect.objectContaining({ package: 'notenwerk' }));
  });

  it('leaves the packages alone when nothing was chosen, and finishes on the home page', async () => {
    const { ctx, execute, navigate } = fakeContext();
    const onboarding = createOnboarding(ctx, false);
    await onboarding.applyPackages();
    expect(execute).not.toHaveBeenCalled();
    await onboarding.finish();
    expect(onboarding.done.value).toBe(true);
    expect(navigate).toHaveBeenCalledWith('/');
  });

  it('measures the latency through the command and hands back the result or the reason', async () => {
    const notHeard = new AppError('input.latencyNotHeard', 'not heard');
    const execute = vi
      .fn(async (_id: string, _params?: unknown): Promise<unknown> => ({ ok: true }))
      .mockResolvedValueOnce({ ok: true, value: 42 })
      .mockResolvedValueOnce({ ok: false, error: notHeard });
    const onboarding = createOnboarding(fakeContext(execute).ctx, false);
    expect(await onboarding.measureLatency()).toEqual({ ms: 42 });
    expect(await onboarding.measureLatency()).toEqual({ error: notHeard });
    expect(execute).toHaveBeenCalledWith('input.measureLatency');
  });
});
