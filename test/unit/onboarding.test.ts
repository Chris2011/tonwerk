import { describe, expect, it, vi } from 'vitest';
import { normalizeAnswers, packagesFor, playsGuitar } from '@/plugins/onboarding/answers';
import { createOnboarding } from '@/plugins/onboarding/onboarding';
import type { PluginContext } from '@/plugin-api';

describe('onboarding answers', () => {
  it('turns instruments and goals into packages, without doubles', () => {
    expect(packagesFor({ instruments: ['acoustic', 'bass'], goals: ['beats'] })).toEqual(['riffwerk', 'taktwerk']);
    expect(packagesFor({ instruments: ['drums'], goals: ['beats', 'learn'] })).toEqual(['taktwerk']);
    expect(packagesFor({ instruments: [], goals: ['explore'] })).toEqual([]);
  });

  it('asks for the playing hand only for instruments with a neck', () => {
    expect(playsGuitar({ instruments: ['piano', 'ukulele'] })).toBe(true);
    expect(playsGuitar({ instruments: ['piano', 'voice'] })).toBe(false);
  });

  it('drops stored values it does not know', () => {
    expect(
      normalizeAnswers({
        goals: ['learn', 'fly'] as never,
        experience: 'guru' as never,
        instruments: 'piano' as never,
      }),
    ).toEqual({
      goals: ['learn'],
      experience: 'new',
      instruments: [],
      hand: 'right',
    });
  });
});

/** The stored answers load asynchronously; set answers only after that. */
const loaded = () => new Promise((resolve) => setTimeout(resolve));

function fakeContext() {
  const execute = vi.fn(async () => ({ ok: true }));
  const navigate = vi.fn(async () => undefined);
  const storage = {
    get: async <T>(_key: string, fallback: T) => fallback,
    set: vi.fn(async () => undefined),
  };
  const ctx = {
    commands: { execute },
    ui: { navigate },
    storage,
  } as unknown as PluginContext;
  return { ctx, execute, navigate };
}

describe('onboarding', () => {
  it('sets the mode and switches the chosen instrument packages on, the other ones off', async () => {
    const { ctx, execute } = fakeContext();
    const onboarding = createOnboarding(ctx, false);
    await loaded();
    onboarding.answers.value = {
      goals: ['learn'],
      experience: 'advanced',
      instruments: ['piano'],
      hand: 'right',
    };
    await onboarding.applyMode();
    await onboarding.applyPackages();
    expect(execute).toHaveBeenCalledWith('app.setMode', { mode: 'pro' });
    expect(execute).toHaveBeenCalledWith('plugins.setPackageEnabled', {
      package: 'tastenwerk',
      enabled: true,
    });
    expect(execute).toHaveBeenCalledWith('plugins.setPackageEnabled', {
      package: 'riffwerk',
      enabled: false,
    });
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
});
