import { computed, type WritableComputedRef } from 'vue';
import { persisted, type PluginContext } from '@/plugin-api';

/** Whether Taktilo sits in the corner, and whether Tonwerk is busy with sound right now. */
export interface Guide {
  /** Shown in the corner: the user's choice, else on in simple mode and off in pro mode. */
  shown: WritableComputedRef<boolean>;
  /** Playing or listening: he stands still then, so drawing never competes with the audio. */
  busy(): boolean;
}

export function createGuide(ctx: PluginContext): Guide {
  const settings = ctx.services.get('settings');
  const { transport } = ctx.services.get('audio');
  const { input } = ctx.services.get('input');
  // null: never chosen, follow the mode
  const choice = persisted<boolean | null>(ctx.storage, 'shown', null);
  return {
    shown: computed({ get: () => choice.value ?? settings.mode() === 'simple', set: (v) => (choice.value = v) }),
    busy: () => transport.playing || input.open,
  };
}
