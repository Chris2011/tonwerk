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
  /** Shown only in these modes (default: all). */
  modes?: UiMode[];
  /** Progress of something begun on this tile, 0 … 1: shown as a bar along the bottom edge. */
  progress?: number;
  /** Planned feature: shown greyed out with the phase it arrives in. */
  comingSoon?: { phase: string };
  pluginId?: string;
}

export const homeTiles = shallowReactive<HomeTile[]>([]);

export const registerHomeTile = (tile: HomeTile): Disposable => contribute(homeTiles, tile);
