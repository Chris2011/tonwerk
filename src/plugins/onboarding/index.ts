import { computed, defineAsyncComponent, effectScope, watch, type EffectScope } from 'vue';
import { API_VERSION, type Disposable, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import { createOnboarding, loadProgress } from './onboarding';

let scope: EffectScope | undefined;

/**
 * First-run assistant (MASTERPLAN 7.2): asks what the user wants, sets the mode and the packages and leads
 * to a first success. It can be left any time and goes on where it was left: until it is finished, the first
 * home tile and a badge in the header show how far it got. The help runs it again.
 */
export const onboardingPlugin: Plugin = {
  manifest: {
    id: 'onboarding',
    name: 'onboarding.name',
    description: 'onboarding.description',
    version: '0.1.0',
    apiVersion: API_VERSION,
    builtin: true,
    // Level test and latency measurement.
    permissions: ['audio-input'],
  },
  async activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    // Read before the app shows, so the tile is right from the start instead of popping in.
    const onboarding = createOnboarding(ctx, await loadProgress(ctx));
    ctx.ui.registerRoute({ path: '/onboarding', component: () => import('./OnboardingView.vue'), props: { onboarding } });
    ctx.commands.register({ id: 'onboarding.start', title: 'onboarding.start', category: 'help', run: () => onboarding.restart() });
    ctx.ui.registerHeaderItem({
      id: 'progress',
      order: 5,
      component: defineAsyncComponent(() => import('./OnboardingBadge.vue')),
      props: { onboarding },
    });

    /** The tile while not finished: "Start here", or "Go on" with the step and a bar. */
    const tile = computed(() => {
      const step = { step: onboarding.index.value + 1, steps: onboarding.steps.value.length };
      const TILES = {
        new: { title: 'onboarding.tile.title', description: 'onboarding.tile.text', progress: undefined },
        started: {
          title: 'onboarding.tile.resume',
          description: ctx.i18n.t('onboarding.progress', step),
          progress: step.step / step.steps,
        },
        done: undefined,
      } as const;
      // Read the locale, so the text follows a language switch.
      void ctx.i18n.locale();
      return TILES[onboarding.status.value];
    });
    let registered: Disposable | undefined;
    scope = effectScope();
    scope.run(() =>
      watch(
        tile,
        (now) => {
          registered?.dispose();
          registered = now && ctx.ui.registerHomeTile({ id: 'start', icon: '👋', color: '#f76b15', order: 0, to: '/onboarding', ...now });
        },
        { immediate: true },
      ),
    );
  },
  deactivate() {
    scope?.stop();
    scope = undefined;
  },
};
