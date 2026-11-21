import { computed } from 'vue';
import { useServices } from '@/app/services';
import { tr } from '@/shared/i18n/i18n';
import { homeTiles, type HomeTile } from './homeTiles';
import { toast } from '@/toast/toasts';
import { useSettings } from '@/settings/settingsStore';

/** Tiles for the current mode, in order, and what happens when a tile that is not a link is opened. */
export function useHomeTiles() {
  const { run } = useServices();
  const settings = useSettings();

  const tiles = computed(() =>
    homeTiles.filter((tile) => !tile.modes || tile.modes.includes(settings.mode)).sort((a, b) => (a.order ?? 100) - (b.order ?? 100)),
  );

  function open(tile: HomeTile) {
    if (tile.comingSoon) {
      toast({ kind: 'info', text: 'home.comingSoonToast', params: { title: tr(tile.title), phase: tile.comingSoon.phase } });
    } else if (tile.command) {
      void run(tile.command);
    }
  }

  return { tiles, open };
}
