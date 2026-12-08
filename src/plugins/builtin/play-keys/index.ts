import { defineComponent, h } from 'vue';
import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { heardLate, KEY_LANES } from './keys';
import ScreenKeys from './ScreenKeys.vue';

/**
 * Keys for play-along (Tastenwerk, ADR-005): a MIDI keyboard – exact, chords note by note – and the screen keyboard
 * for devices without one (Safari has no Web MIDI). The first adapter: no detection in between, so the engine is
 * checked end to end with what was really pressed.
 */
export const playKeysPlugin: Plugin = {
  manifest: {
    id: 'play-keys',
    name: 'play-keys.name',
    description: 'play-keys.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'tastenwerk',
    permissions: ['midi'],
    dependsOn: ['play-along'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    const playAlong = ctx.services.get('playAlong');
    const latencyMs = () => heardLate(ctx.services.get('audio').engine.context);
    playAlong.registerAdapter(playAlong.midi(ctx, { id: 'play-keys.midi', title: 'play-keys.midi', lanes: KEY_LANES }));
    playAlong.registerAdapter({
      id: 'play-keys.screen',
      title: 'play-keys.screen',
      lanes: KEY_LANES,
      // the keys report themselves while the view shows them
      start: async () => ({ stop: () => {} }),
      controls: defineComponent({
        props: { report: { type: Function, required: true } },
        // `from` / `to` come through, so the keys line up with the falling notes
        setup:
          (props, { attrs }) =>
          () =>
            h(ScreenKeys, { ...attrs, report: props.report as never, latencyMs }),
      }),
    });
  },
};
