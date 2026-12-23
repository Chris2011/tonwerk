import { shallowReactive } from 'vue';
import { contribute } from '@/shared/contributions';
import type { Disposable } from '@/shared/events';
import type { UiMode } from '@/settings/settingsStore';

/** A tile on the home page. Every tile comes from a plugin. */
export interface HomeTile {
  id: string;
  /** i18n keys (or plain text). */
  title: string;
  description?: string;
  /** Emoji or short symbol. */
  icon: string;
  /** CSS color for the accent stripe. */
  color?: string;
  /** Route path to open … */
  to?: string;
  /** … or command id to run. */
  command?: string;
  order?: number;
  /** One of the few things most people come for: always in sight. The others wait behind "More" in simple mode. */
  main?: boolean;
  /** Shown only in these modes (default: all). */
  modes?: UiMode[];
  /** Planned feature: shown greyed out with the phase it arrives in. */
  comingSoon?: { phase: string };
  pluginId?: string;
}

export const homeTiles = shallowReactive<HomeTile[]>([]);

export const registerHomeTile = (tile: HomeTile): Disposable => contribute(homeTiles, tile);
