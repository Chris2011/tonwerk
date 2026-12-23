import { computed, shallowRef } from 'vue';
import { useServices } from '@/app/services';
import { tr } from '@/shared/i18n/i18n';
import { homeTiles, type HomeTile } from './homeTiles';
import { toast } from '@/toast/toasts';
import { useSettings } from '@/settings/settingsStore';

/** "More" was opened: stays so until the app closes, so coming back from one of its tiles finds it open. */
const moreAsked = shallowRef(false);

/** Tiles for the current mode, in order, and what happens when a tile that is not a link is opened. */
export function useHomeTiles() {
  const { run } = useServices();
  const settings = useSettings();

  const tiles = computed(() =>
    homeTiles.filter((tile) => !tile.modes || tile.modes.includes(settings.mode)).sort((a, b) => (a.order ?? 100) - (b.order ?? 100)),
  );

  const main = computed(() => tiles.value.filter((tile) => tile.main));
  const more = computed(() => tiles.value.filter((tile) => !tile.main));
  const pro = computed(() => settings.mode === 'pro');
  const moreShown = computed(() => pro.value || moreAsked.value);

  function open(tile: HomeTile) {
    if (tile.comingSoon) {
      toast({ kind: 'info', text: 'home.comingSoonToast', params: { title: tr(tile.title), phase: tile.comingSoon.phase } });
    } else if (tile.command) {
      void run(tile.command);
    }
  }

  return { main, more, moreAsked, moreShown, pro, open };
}
