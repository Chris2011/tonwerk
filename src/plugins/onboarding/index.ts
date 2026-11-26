import { defineAsyncComponent } from 'vue';
import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import { createOnboarding, loadProgress } from './onboarding';

/**
 * First-run assistant (MASTERPLAN 7.2): asks what the user wants, sets the mode and the packages and leads
 * to a first success. It opens by itself on the very first start. Left with "Later", it waits: the help, the
 * header badge (desktop) and its settings section show how far it got and open it again.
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
    const onboarding = createOnboarding(ctx, await loadProgress(ctx));
    ctx.ui.registerRoute({ path: '/onboarding', component: () => import('./OnboardingView.vue'), props: { onboarding } });
    ctx.commands.register({ id: 'onboarding.start', title: 'onboarding.start', category: 'help', run: () => onboarding.resume() });
    ctx.ui.registerHeaderItem({
      id: 'progress',
      order: 5,
      component: defineAsyncComponent(() => import('./OnboardingBadge.vue')),
      props: { onboarding },
    });
    ctx.ui.registerSettingsSection({
      id: 'progress',
      order: 5,
      component: defineAsyncComponent(() => import('./OnboardingSetting.vue')),
      props: { onboarding },
    });
    // The very first start: open the assistant. Once left or finished it never pushes itself again.
    if (onboarding.status.value === 'new') {
      void ctx.ui.navigate('/onboarding');
    }
  },
};
