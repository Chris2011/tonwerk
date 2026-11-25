import { defineAsyncComponent, defineComponent, h, type Component, type PropType } from 'vue';
import type { PluginContext } from '@/plugin-api';
import type { Tuning } from './tunerTarget';

/** The tuner for other plugins: `ctx.services.get('tuner')` (list `tuner` in `dependsOn` or handle `service.missing`). */
export interface TunerService {
  /**
   * The tuner in small, to embed: `<component :is="tuner.panel" instrument="bass-4" @all-tuned="…" />`.
   * `instrument` is one of the theory's `INSTRUMENTS`; without it the tuner page's last choice is used.
   */
  panel: Component;
}

declare module '@/plugin-api' {
  interface ServiceMap {
    tuner: TunerService;
  }
}

const TunerPanel = defineAsyncComponent(() => import('./TunerPanel.vue'));

/** The panel bound to the tuner's own context (its storage, its permission for the microphone). */
export function createTunerService(ctx: PluginContext): TunerService {
  const panel = defineComponent({
    name: 'TunerPanelForPlugins',
    props: { instrument: { type: String as PropType<Tuning['instrument']>, default: undefined } },
    emits: ['allTuned'],
    setup:
      (props, { emit }) =>
      () =>
        h(TunerPanel, { ctx, instrument: props.instrument, onAllTuned: () => emit('allTuned') }),
  });
  return { panel };
}
