import { persisted, type PluginContext } from '@/plugin-api';
import { MODES, NO_ANSWERS, normalizeAnswers, packagesFor, SWITCHED_PACKAGES, type Answers } from './answers';

export type Onboarding = ReturnType<typeof createOnboarding>;

/**
 * The assistant's state and what its answers change: the answers (kept, so a restart starts from them),
 * the mode, the packages, and whether it has been finished.
 */
export function createOnboarding(ctx: PluginContext, finished: boolean) {
  const answers = persisted<Answers>(ctx.storage, 'answers', NO_ANSWERS, normalizeAnswers);
  const done = persisted(ctx.storage, 'done', finished);

  /** Beginners get simple mode, advanced players pro mode. */
  async function applyMode(): Promise<void> {
    await ctx.commands.execute('app.setMode', {
      mode: MODES[answers.value.experience],
    });
  }

  /** Switches on the packages that match the answers and off the other instrument packages. */
  async function applyPackages(): Promise<void> {
    const chosen = packagesFor(answers.value);
    // Nothing chosen ("just looking"): leave everything as it is.
    if (!chosen.length) {
      return;
    }
    for (const pkg of SWITCHED_PACKAGES) {
      await ctx.commands.execute('plugins.setPackageEnabled', {
        package: pkg,
        enabled: chosen.includes(pkg),
      });
    }
  }

  async function finish(): Promise<void> {
    done.value = true;
    await ctx.ui.navigate('/');
  }

  return { answers, done, applyMode, applyPackages, finish };
}
