import { effectScope, watch, type EffectScope } from 'vue';
import { API_VERSION, type Disposable, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import { createOnboarding } from './onboarding';

let scope: EffectScope | undefined;

/**
 * First-run assistant (MASTERPLAN 7.2): asks what the user wants, sets the mode and the packages and leads
 * to a first success. A "Start here" tile stays first on the home page until it is finished; the help
 * offers to run it again.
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
    // Read before the app shows, so the tile is there from the start instead of popping in.
    const onboarding = createOnboarding(ctx, await ctx.storage.get('done', false));
    ctx.ui.registerRoute({
      path: '/onboarding',
      component: () => import('./OnboardingView.vue'),
      props: { onboarding },
    });
    ctx.commands.register({
      id: 'onboarding.start',
      title: 'onboarding.start',
      category: 'help',
      run: () => ctx.ui.navigate('/onboarding'),
    });

    let tile: Disposable | undefined;
    scope = effectScope();
    scope.run(() =>
      watch(
        onboarding.done,
        (done) => {
          tile?.dispose();
          tile = done
            ? undefined
            : ctx.ui.registerHomeTile({
                id: 'start',
                icon: '👋',
                color: '#f76b15',
                order: 0,
                title: 'onboarding.tile.title',
                description: 'onboarding.tile.text',
                to: '/onboarding',
              });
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
