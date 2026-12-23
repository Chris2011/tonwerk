import { computed, type Component } from 'vue';
import { persisted, type AppError, type HomeStartOffer, type PluginContext, type ServiceMap } from '@/plugin-api';
import { MODES, NO_ANSWERS, normalizeAnswers, packagesFor, SWITCHED_PACKAGES, type Answers } from './answers';
import { firstActionFor } from './firstAction';
import { isStepId, progressOf, stepsFor, type StepId } from './steps';

export type Onboarding = ReturnType<typeof createOnboarding>;

/** How a reference chord is played: which recorded instrument, which notes, how far apart (seconds). */
export interface ChordSound {
  instrument: Parameters<ServiceMap['sounds']['play']>[0];
  notes: number[];
  strum: number;
}
const CHORD_SECONDS = 2;

/** Not started, started and left (resume later), or finished. */
export type OnboardingStatus = 'new' | 'started' | 'done';

/** What has to be known before the app shows, so the home tile is right from the start. */
export interface StoredProgress {
  done: boolean;
  step: StepId | null;
}

export async function loadProgress(ctx: PluginContext): Promise<StoredProgress> {
  const [done, step] = await Promise.all([ctx.storage.get('done', false), ctx.storage.get<unknown>('step', null)]);
  return { done: done === true, step: isStepId(step) ? step : null };
}

/**
 * The assistant's state and what its answers change: the answers and the step reached (both kept, so it can
 * be left any time and resumed where it was), the mode, the packages, the latency, and whether it is finished.
 */
export function createOnboarding(ctx: PluginContext, stored: StoredProgress) {
  const answers = persisted<Answers>(ctx.storage, 'answers', NO_ANSWERS, normalizeAnswers);
  const done = persisted(ctx.storage, 'done', stored.done);
  /** The step on screen, or null before the first "Next". */
  const step = persisted<StepId | null>(ctx.storage, 'step', stored.step, (s) => (isStepId(s) ? s : null));
  /** Microphone, level meter and the stored latency (the manifest asks for `audio-input`). */
  const input = ctx.services.get('input');

  /**
   * Plays a chord to hear first – one note after the other by `strum` seconds, like a strummed guitar (0: all at
   * once, a piano). Resolves with how long it sounds (seconds); 0 when the `sounds` plugin is switched off.
   */
  async function playChord(instrument: ChordSound['instrument'], notes: number[], strum: number): Promise<number> {
    let sounds;
    try {
      sounds = ctx.services.get('sounds');
    } catch {
      return 0;
    }
    const { engine } = ctx.services.get('audio');
    await engine.resume();
    const at = engine.context.currentTime + 0.05;
    notes.forEach((note, i) => void sounds.play(instrument, note, { at: at + i * strum, duration: CHORD_SECONDS }));
    return CHORD_SECONDS + notes.length * strum + 0.5;
  }

  /** The tuner's small panel, or null while the tuner is switched off (it belongs to Riffwerk). */
  function tunerPanel(): Component | null {
    try {
      return ctx.services.get('tuner').panel;
    } catch {
      return null;
    }
  }

  const steps = computed(() => stepsFor(answers.value));
  /** 0-based position in `steps`; a step the answers no longer include counts as the first. */
  const index = computed(() => Math.max(0, steps.value.indexOf(step.value ?? steps.value[0]!)));
  const current = computed(() => steps.value[index.value]!);
  const progress = computed(() => progressOf(steps.value, index.value));
  const status = computed<OnboardingStatus>(() => {
    if (done.value) {
      return 'done';
    }
    return step.value === null ? 'new' : 'started';
  });

  const goTo = (offset: number) => {
    step.value = steps.value[Math.min(steps.value.length - 1, Math.max(0, index.value + offset))]!;
  };

  /** Beginners get simple mode, advanced players pro mode. */
  async function applyMode(): Promise<void> {
    await ctx.commands.execute('app.setMode', { mode: MODES[answers.value.experience] });
  }

  /**
   * Switches on the packages that match the answers and off the other instrument packages – these only once an
   * instrument is chosen: without one nothing is switched off, as the step says.
   */
  async function applyPackages(): Promise<void> {
    const chosen = packagesFor(answers.value);
    const touched = answers.value.instruments.length ? SWITCHED_PACKAGES : chosen;
    for (const pkg of touched) {
      await ctx.commands.execute('plugins.setPackageEnabled', { package: pkg, enabled: chosen.includes(pkg) });
    }
  }

  /** The click test of the settings, run from here: the measured ms, or why it failed. */
  async function measureLatency(): Promise<{ ms: number } | { error: AppError }> {
    const result = await ctx.commands.execute<number>('input.measureLatency');
    return result.ok ? { ms: result.value } : { error: result.error };
  }

  /** "Later": back home; the step is kept, the home tile and the header offer to go on. */
  async function pause(): Promise<void> {
    if (step.value === null) {
      step.value = current.value;
    }
    await ctx.ui.navigate('/');
  }

  /** Whether a learning path is there (its plugin may be off). */
  function hasPath(id: string): boolean {
    try {
      return ctx.services
        .get('learnPath')
        .stats()
        .paths.some((path) => path.id === id);
    } catch {
      return false;
    }
  }
  /** The one thing to do first, by the answers. */
  const firstAction = () => firstActionFor(answers.value, { command: (id) => ctx.commands.list().some((c) => c.id === id), path: hasPath });

  /** For the home page: the assistant while it is not finished, then the first action. */
  function homeStart(): HomeStartOffer | undefined {
    if (!done.value) {
      const action = status.value === 'new' ? 'onboarding.setting.open' : 'onboarding.setting.resume';
      return { icon: '👋', title: 'onboarding.name', text: 'onboarding.home.text', action, open: () => ctx.ui.navigate('/onboarding') };
    }
    const first = firstAction();
    const text = `onboarding.first.${first?.id}`;
    return (
      first && {
        icon: first.icon,
        title: `${text}.title`,
        text: `${text}.text`,
        action: `${text}.go`,
        open: () => ctx.ui.navigate(first.to),
      }
    );
  }

  /** Done: on to the first action, or home. */
  async function finish(to = '/'): Promise<void> {
    done.value = true;
    step.value = null;
    ctx.ui.toast({ kind: 'success', text: 'onboarding.finished' });
    await ctx.ui.navigate(to);
  }

  /** From the first step again (answers stay as they were). */
  async function restart(): Promise<void> {
    step.value = null;
    await ctx.ui.navigate('/onboarding');
  }

  /** From the help or the settings: on where it was left, or from the start once it was finished. */
  const resume = (): Promise<void> => (done.value ? restart() : ctx.ui.navigate('/onboarding'));

  return {
    answers,
    done,
    status,
    steps,
    index,
    progress,
    current,
    input,
    analysis: ctx.services.get('analysis'),
    theory: ctx.services.get('theory'),
    tunerPanel,
    playChord,
    /** Opens the assistant at the step reached. */
    open: () => ctx.ui.navigate('/onboarding'),
    next: () => goTo(1),
    back: () => goTo(-1),
    applyMode,
    applyPackages,
    measureLatency,
    firstAction,
    homeStart,
    pause,
    finish,
    restart,
    resume,
  };
}
