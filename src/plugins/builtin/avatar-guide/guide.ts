import { computed, shallowRef, type WritableComputedRef } from 'vue';
import { persisted, type PluginContext } from '@/plugin-api';
import { pageHelp, RECENT_MS, type PageHelp, type Slip } from './pageHelp';
import { createVoice, type Voice } from './voice';

/** Whether Taktilo sits in the corner, whether Tonwerk is busy with sound, and what he can help with right now. */
export interface Guide {
  /** Shown in the corner: the user's choice, else on in simple mode and off in pro mode. */
  shown: WritableComputedRef<boolean>;
  /** Playing or listening: he stands still then, so drawing never competes with the audio. */
  busy(): boolean;
  /** Help for the open page (tour, FAQ, the last error). */
  help(): PageHelp;
  /** An error he has not explained yet: he thinks about it, but says nothing until asked. */
  puzzled(): boolean;
  /** The user opened his bubble: what is in it counts as said. */
  heard(): void;
  /** He reads his bubble aloud – only when switched on (off by default), with a voice of this device. */
  speaks: WritableComputedRef<boolean>;
  voice: Voice;
}

/** Errors kept to explain (the newest). */
const KEEP = 10;

export function createGuide(ctx: PluginContext): Guide {
  const settings = ctx.services.get('settings');
  const { transport } = ctx.services.get('audio');
  const { input } = ctx.services.get('input');
  const tours = ctx.services.get('tours');
  // null: never chosen, follow the mode
  const choice = persisted<boolean | null>(ctx.storage, 'shown', null);
  const slips = shallowRef<Slip[]>([]);
  const heardAt = shallowRef(0);
  const speaks = persisted(ctx.storage, 'speaks', false);
  ctx.ui.onToast((toast) => {
    if (toast.kind === 'error') {
      const slip = { text: ctx.i18n.t(toast.text, toast.params), at: Date.now(), path: ctx.ui.page().path };
      slips.value = [...slips.value, slip].slice(-KEEP);
    }
  });
  return {
    shown: computed({ get: () => choice.value ?? settings.mode() === 'simple', set: (v) => (choice.value = v) }),
    busy: () => transport.playing || input.open,
    help: () => {
      const page = ctx.ui.page();
      return pageHelp(page, { slips: slips.value, tours: tours.forPage(page.path), faq: ctx.help.faq(), now: Date.now() });
    },
    puzzled: () => {
      const last = slips.value.at(-1);
      return !!last && last.at > heardAt.value && Date.now() - last.at < RECENT_MS;
    },
    heard: () => (heardAt.value = Date.now()),
    speaks: computed({ get: () => speaks.value, set: (v) => (speaks.value = v) }),
    voice: createVoice(() => ctx.i18n.locale()),
  };
}
