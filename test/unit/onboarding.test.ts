import { describe, expect, it, vi } from 'vitest';
import { AppError, type PluginContext } from '@/plugin-api';
import drumsPath from '@/plugins/builtin/learn-drums/path.json';
import { chordPath } from '@/plugins/builtin/learn-guitar/chordPath';
import pianoPath from '@/plugins/builtin/learn-piano/path.json';
import voicePath from '@/plugins/builtin/learn-voice/path.json';
import {
  normalizeAnswers,
  type Answers,
  packagesFor,
  playsChords,
  playsGuitar,
  tunerInstrumentFor,
  usesMicrophone,
} from '@/plugins/builtin/onboarding/answers';
import { firstActionFor } from '@/plugins/builtin/onboarding/firstAction';
import { progressOf, stepsFor } from '@/plugins/builtin/onboarding/steps';
import { useChordListener } from '@/plugins/builtin/onboarding/useChordListener';
import { createOnboarding, loadProgress, type StoredProgress } from '@/plugins/builtin/onboarding/onboarding';

describe('onboarding answers', () => {
  it('turns instruments and goals into packages, without doubles', () => {
    expect(packagesFor({ instruments: ['acoustic', 'bass'], goals: ['beats'] })).toEqual(['riffwerk', 'studiowerk', 'taktwerk']);
    expect(packagesFor({ instruments: ['drums'], goals: ['beats', 'learn'] })).toEqual(['taktwerk', 'studiowerk']);
    expect(packagesFor({ instruments: [], goals: ['explore'] })).toEqual([]);
  });

  it('asks for the playing hand only for instruments with a neck, for the microphone only with an instrument', () => {
    expect(playsGuitar({ instruments: ['piano', 'ukulele'] })).toBe(true);
    expect(playsGuitar({ instruments: ['piano', 'voice'] })).toBe(false);
    expect(usesMicrophone({ instruments: ['voice'] })).toBe(true);
    expect(usesMicrophone({ instruments: [] })).toBe(false);
  });

  it('tunes strings and plays a first chord only where it fits', () => {
    const base: Omit<Answers, 'instruments'> = { goals: [], experience: 'some', hand: 'right' };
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

  it('spares someone who has never played the latency', () => {
    const answers: Answers = { goals: [], experience: 'new', hand: 'right', instruments: ['voice'] };
    expect(stepsFor(answers)).toEqual(['welcome', 'experience', 'instrument', 'connect', 'done']);
    expect(stepsFor({ ...answers, experience: 'some' })).toContain('latency');
  });

  it('counts three questions, whatever they are answered, then the setup; the bar never goes back', () => {
    const answers: Answers = { goals: [], experience: 'some', hand: 'right', instruments: [] };
    const none = stepsFor(answers);
    const guitar = stepsFor({ ...answers, instruments: ['acoustic'] });
    expect([0, 1, 2].map((i) => progressOf(none, i))).toEqual([0, 1, 2].map((i) => progressOf(guitar, i)));
    expect(progressOf(guitar, 2)).toEqual({ part: 'questions', step: 3, steps: 3, percent: 50 });
    expect(progressOf(guitar, 3)).toMatchObject({ part: 'setup', step: 1, steps: 4 });
    expect(progressOf(none, 3)).toMatchObject({ part: 'done', percent: 100 });
    const percents = guitar.map((_, i) => progressOf(guitar, i).percent);
    expect(percents).toEqual([...percents].sort((a, b) => a - b));
    expect(percents.at(-1)).toBe(100);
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

describe('the first action', () => {
  const all = { command: (_id: string) => true, path: (_id: string) => true };
  const to = (answers: Partial<Answers>, has = all) =>
    firstActionFor({ goals: [], experience: 'new', instruments: [], hand: 'right', ...answers }, has)?.to;

  it('leads a beginner into the first lesson of the instrument – without one, onto the keys on the screen', () => {
    expect(to({ goals: ['learn'], instruments: ['acoustic'] })).toBe('/learn-path/learn-guitar.chords/holding');
    expect(to({ goals: ['learn'], instruments: ['voice'] })).toBe('/learn-path/learn-voice.first/first-notes');
    expect(to({ goals: ['learn'] })).toBe('/learn-path/learn-piano.treble/c-to-g');
    expect(to({ instruments: ['drums'] })).toBe('/learn-path/learn-drums.first/first-beat');
  });

  it('leads to units that exist', () => {
    const units = [chordPath, drumsPath, pianoPath, voicePath].flatMap((p) => p.units.map((u) => `/learn-path/${p.id}/${u.id}`));
    for (const instrument of ['acoustic', 'electric', 'drums', 'piano', 'voice'] as const) {
      expect(units).toContain(to({ instruments: [instrument] }));
    }
  });

  it('leads others, and instruments without lessons, to the lessons page', () => {
    expect(to({ goals: ['learn'], experience: 'some', instruments: ['piano'] })).toBe('/learn-path');
    expect(to({ goals: ['learn'], instruments: ['bass'] })).toBe('/learn-path');
    expect(to({ goals: ['learn'], instruments: ['piano'] }, { ...all, path: () => false })).toBe('/learn-path');
  });

  it('follows the goal; just looking: a song', () => {
    expect(to({ goals: ['beats', 'songs'], instruments: ['piano'] })).toBe('/library');
    expect(to({ goals: ['record'] })).toBe('/studio');
    expect(to({ goals: ['beats'] })).toBe('/beat-maker');
    expect(to({ goals: ['explore'] })).toBe('/library');
  });

  it('offers nothing whose plugin is off', () => {
    expect(to({ goals: ['beats'] }, { ...all, command: (id) => id !== 'beat-maker.open' })).toBe('/library');
    expect(to({ goals: ['beats'] }, { ...all, command: () => false })).toBeUndefined();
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
    await onboarding.finish('/library');
    expect(navigate).toHaveBeenLastCalledWith('/library');
  });

  it('switches nothing off without an instrument, only on what the goal needs', async () => {
    const { ctx, execute } = fakeContext();
    const onboarding = createOnboarding(ctx, NEW);
    await loaded();
    onboarding.answers.value = { goals: ['learn', 'beats'], experience: 'new', instruments: [], hand: 'right' };
    await onboarding.applyPackages();
    expect(execute.mock.calls).toEqual(
      ['studiowerk', 'taktwerk'].map((pkg) => ['plugins.setPackageEnabled', { package: pkg, enabled: true }]),
    );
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

    // Without an instrument there is no microphone step.
    expect(onboarding.steps.value).toHaveLength(4);
    onboarding.answers.value = { ...onboarding.answers.value, experience: 'some', instruments: ['voice'] };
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
