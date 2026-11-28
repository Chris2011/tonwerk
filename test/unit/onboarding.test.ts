import { describe, expect, it, vi } from 'vitest';
import { AppError, type PluginContext } from '@/plugin-api';
import {
  normalizeAnswers,
  type Answers,
  packagesFor,
  playsChords,
  playsGuitar,
  tunerInstrumentFor,
  usesMicrophone,
} from '@/plugins/builtin/onboarding/answers';
import { stepsFor } from '@/plugins/builtin/onboarding/steps';
import { useChordListener } from '@/plugins/builtin/onboarding/useChordListener';
import { createOnboarding, loadProgress, type StoredProgress } from '@/plugins/builtin/onboarding/onboarding';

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

  it('tunes strings and plays a first chord only where it fits', () => {
    const base: Omit<Answers, 'instruments'> = { goals: [], experience: 'new', hand: 'right' };
    expect(stepsFor({ ...base, instruments: ['electric'] })).toEqual([
      'welcome',
      'experience',
      'instrument',
      'connect',
      'latency',
      'tune',
      'chord',
      'done',
    ]);
    // Bass: tuning yes, chords no. Piano: a chord, nothing to tune. Drums: neither.
    expect(stepsFor({ ...base, instruments: ['bass'] })).not.toContain('chord');
    expect(stepsFor({ ...base, instruments: ['piano'] })).not.toContain('tune');
    expect(stepsFor({ ...base, instruments: ['drums'] })).toEqual(['welcome', 'experience', 'instrument', 'connect', 'latency', 'done']);
    expect(playsChords({ instruments: ['ukulele'] })).toBe(true);
    expect(tunerInstrumentFor({ instruments: ['piano', 'bass', 'acoustic'] })).toBe('bass-4');
    expect(tunerInstrumentFor({ instruments: ['piano'] })).toBeUndefined();
  });

  it('counts E, G and B held on the screen keyboard as E minor, in any octave', () => {
    const listener = useChordListener({} as never);
    listener.pressed([64, 67]);
    expect(listener.success.value).toBe(false);
    listener.pressed([52, 67, 71]);
    expect(listener.success.value).toBe(true);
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
const NEW: StoredProgress = { done: false, step: null };

function fakeContext(execute = vi.fn(async (_id: string, _params?: unknown): Promise<unknown> => ({ ok: true }))) {
  const navigate = vi.fn(async () => undefined);
  const storage = { get: async <T>(_key: string, fallback: T) => fallback, set: vi.fn(async () => undefined) };
  const ctx = {
    commands: { execute },
    ui: { navigate, toast: vi.fn() },
    storage,
    services: { get: () => ({}) },
  } as unknown as PluginContext;
  return { ctx, execute, navigate };
}

describe('onboarding', () => {
  it('sets the mode and switches the chosen instrument packages on, the other ones off', async () => {
    const { ctx, execute } = fakeContext();
    const onboarding = createOnboarding(ctx, NEW);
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
    const onboarding = createOnboarding(ctx, NEW);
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
    const onboarding = createOnboarding(fakeContext(execute).ctx, NEW);
    expect(await onboarding.measureLatency()).toEqual({ ms: 42 });
    expect(await onboarding.measureLatency()).toEqual({ error: notHeard });
    expect(execute).toHaveBeenCalledWith('input.measureLatency');
  });

  it('keeps the step reached: "Later" leaves, the next visit goes on there, finishing ends it', async () => {
    const { ctx, navigate } = fakeContext();
    const onboarding = createOnboarding(ctx, NEW);
    await loaded();
    expect(onboarding.status.value).toBe('new');
    expect(onboarding.current.value).toBe('welcome');
    onboarding.next();
    onboarding.next();
    expect(onboarding.current.value).toBe('instrument');
    expect(onboarding.status.value).toBe('started');
    await onboarding.pause();
    expect(navigate).toHaveBeenLastCalledWith('/');

    // Without an instrument there is no microphone step: 4 steps; with one, 6.
    expect(onboarding.steps.value).toHaveLength(4);
    onboarding.answers.value = { ...onboarding.answers.value, instruments: ['voice'] };
    expect(onboarding.steps.value).toEqual(['welcome', 'experience', 'instrument', 'connect', 'latency', 'done']);
    expect(onboarding.index.value).toBe(2);

    await onboarding.finish();
    expect(onboarding.status.value).toBe('done');
    // Opened again once finished (help, settings): from the first step.
    await onboarding.resume();
    expect(onboarding.current.value).toBe('welcome');
    expect(navigate).toHaveBeenLastCalledWith('/onboarding');
  });

  it('loads the stored progress, ignoring a step it does not know', async () => {
    const stored: Record<string, unknown> = { done: true, step: 'latency' };
    const ctx = {
      storage: { get: async (key: string, fallback: unknown) => (key in stored ? stored[key] : fallback) },
    } as unknown as PluginContext;
    expect(await loadProgress(ctx)).toEqual({ done: true, step: 'latency' });
    stored.step = 'tune-the-moon';
    expect(await loadProgress(ctx)).toEqual({ done: true, step: null });
  });
});
