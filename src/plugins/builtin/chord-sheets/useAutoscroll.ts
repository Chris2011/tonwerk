import { useEventListener, useRafFn } from '@vueuse/core';
import { shallowRef, type MaybeRefOrGetter, toValue } from 'vue';

/**
 * Scrolls the page down over `seconds` (the song's estimated length) from where it stands when started; stops at the
 * bottom. Any touch, wheel or key pauses it, so the player takes over at once – except on its own button
 * (`data-autoscroll`), which toggles it.
 */
export function useAutoscroll(seconds: MaybeRefOrGetter<number>) {
  const playing = shallowRef(false);
  // the position as a float: the browser rounds scrollY, which would stall slow speeds
  let at = 0;
  const { pause, resume } = useRafFn(
    ({ delta }) => {
      const room = document.documentElement.scrollHeight - window.innerHeight;
      at += (room / toValue(seconds)) * (delta / 1000);
      window.scrollTo(0, at);
      if (at >= room) {
        stop();
      }
    },
    { immediate: false },
  );
  function stop(): void {
    playing.value = false;
    pause();
  }
  function start(): void {
    at = window.scrollY;
    playing.value = true;
    resume();
  }
  for (const event of ['pointerdown', 'wheel', 'keydown'] as const) {
    useEventListener(
      window,
      event,
      (e: Event) => playing.value && !(e.target as Element | null)?.closest?.('[data-autoscroll]') && stop(),
      { passive: true, capture: true },
    );
  }
  return { playing, toggle: () => (playing.value ? stop() : start()), stop };
}
