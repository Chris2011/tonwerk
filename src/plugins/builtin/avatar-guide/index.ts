import { defineAsyncComponent, watch } from 'vue';
import { API_VERSION, type Disposable, type Plugin } from '@/plugin-api';
import { createGuide } from './guide';

/** What to stop when the plugin is switched off. */
let stop: (() => void) | undefined;
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';

/**
 * Taktilo, Tonwerk's guide (MASTERPLAN 7.13): an eighth note come alive, in 3D (three.js, loaded with its page only).
 * He sits in the corner of every page (unless switched off) and opens the help; three.js loads only while he is shown.
 * A page to meet him in his poses. Answers of his own and coach marks follow.
 */
export const avatarGuidePlugin: Plugin = {
  manifest: {
    id: 'avatar-guide',
    name: 'avatar-guide.name',
    description: 'avatar-guide.description',
    icon,
    version: '1.0.1',
    apiVersion: API_VERSION,
    builtin: true,
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.glossary.registerTerm({ id: 'avatar', title: 'avatar-guide.terms.avatar.title', text: 'avatar-guide.terms.avatar.text' });
    ctx.ui.registerRoute({ path: '/avatar-guide', component: () => import('./AvatarView.vue') });
    // category "help": the help dialog ("?") lists it
    ctx.commands.register({
      id: 'avatar-guide.open',
      title: 'avatar-guide.open',
      category: 'help',
      run: () => ctx.ui.navigate('/avatar-guide'),
    });
    const guide = createGuide(ctx);
    stop = () => guide.voice.dispose();
    ctx.ui.registerSettingsSection({
      id: 'shown',
      order: 40,
      component: defineAsyncComponent(() => import('./TaktiloSetting.vue')),
      props: { guide },
    });
    // registered only while shown, so a switched-off Taktilo never loads three.js
    let corner: Disposable | undefined;
    watch(
      guide.shown,
      (shown) => {
        corner?.dispose();
        corner = shown
          ? ctx.ui.registerCornerItem({
              id: 'taktilo',
              component: defineAsyncComponent(() => import('./TaktiloCorner.vue')),
              props: { ctx, guide },
            })
          : undefined;
      },
      { immediate: true },
    );
  },
  deactivate() {
    stop?.();
    stop = undefined;
  },
};
