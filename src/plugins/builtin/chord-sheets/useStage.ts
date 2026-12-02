import { useEventListener, useWakeLock } from '@vueuse/core';
import { onScopeDispose, toValue, watch, type MaybeRefOrGetter } from 'vue';

/** Keys a foot pedal sends (Bluetooth pedals act as a keyboard) – and the same keys on a real one. */
const FORWARD = ['PageDown', 'ArrowDown', 'ArrowRight', ' '];
const BACK = ['PageUp', 'ArrowUp', 'ArrowLeft'];
/** How much of the screen one page turn moves: the last lines stay in sight to read on. */
const PAGE = 0.8;

/** What the pedal does past the end or before the start of a song – in a setlist: the next or the previous song. */
export interface StageSongs {
  next?: () => void;
  previous?: () => void;
}

/**
 * Stage mode while `on` is true: the screen stays on (Wake Lock, taken again when the page comes back), the pedal
 * turns pages forward and back – at the end of a song on to the next one when there is one (`songs`) –, Escape ends it
 * (`exit`). Typing in a field and an open dialog are left alone.
 */
export function useStage(on: MaybeRefOrGetter<boolean>, exit: () => void, songs: MaybeRefOrGetter<StageSongs> = {}) {
  const wakeLock = useWakeLock();
  watch(
    () => toValue(on),
    (stage) => void (stage ? wakeLock.request('screen') : wakeLock.release()),
    { immediate: true },
  );
  onScopeDispose(() => void wakeLock.release());

  useEventListener(window, 'keydown', (event: KeyboardEvent) => {
    const target = event.target as HTMLElement | null;
    // a field to type in, or an open dialog (Escape closes that), keeps its keys
    if (
      !toValue(on) ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      target?.closest('input, textarea, select, [contenteditable]') ||
      document.querySelector('dialog[open]')
    ) {
      return;
    }
    if (event.key === 'Escape') {
      exit();
      return;
    }
    const direction = FORWARD.includes(event.key) ? 1 : BACK.includes(event.key) ? -1 : 0;
    if (direction) {
      event.preventDefault();
      const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      const turn = direction > 0 ? atEnd && toValue(songs).next : window.scrollY <= 0 && toValue(songs).previous;
      if (turn) {
        turn();
        return;
      }
      window.scrollBy({ top: direction * window.innerHeight * PAGE, behavior: 'smooth' });
    }
  });
  return { screenKeptOn: wakeLock.isActive, wakeLockSupported: wakeLock.isSupported };
}
