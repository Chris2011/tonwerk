import { shallowReactive } from 'vue';
import { contribute } from '@/shared/contributions';
import type { Disposable } from '@/shared/events';

/** One thing to do next, for the big card on top of the home page. Texts are i18n keys (or plain text). */
export interface HomeStartOffer {
  icon: string;
  title: string;
  text?: string;
  /** The button. */
  action: string;
  /** When the user last did it (ISO date): "Continue". Without it, something new: "Start here". */
  since?: string;
  open(): unknown;
}

/** A plugin's candidate for that card. */
export interface HomeStart {
  id: string;
  /** Among things to start with, the lowest wins (default 100). */
  order?: number;
  /** Asked when the home page shows, and again when what it read before its first `await` changes. */
  offer(): HomeStartOffer | undefined | Promise<HomeStartOffer | undefined>;
  pluginId?: string;
}

export const homeStarts = shallowReactive<HomeStart[]>([]);

export const registerHomeStart = (start: HomeStart): Disposable => contribute(homeStarts, start);

/** What was done last goes on; with nothing done yet, the first thing to start with. `offers` come in their order. */
export const pickStart = (offers: readonly (HomeStartOffer | undefined)[]): HomeStartOffer | undefined => {
  const there = offers.filter((o) => o !== undefined);
  const [latest] = there.filter((o) => o.since).sort((a, b) => b.since!.localeCompare(a.since!));
  return latest ?? there[0];
};
