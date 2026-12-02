import { useEventListener, useWakeLock } from '@vueuse/core';
import { onScopeDispose, toValue, watch, type MaybeRefOrGetter } from 'vue';

/** Keys a foot pedal sends (Bluetooth pedals act as a keyboard) – and the same keys on a real one. */
const FORWARD = ['PageDown', 'ArrowDown', 'ArrowRight', ' '];
const BACK = ['PageUp', 'ArrowUp', 'ArrowLeft'];
/** How much of the screen one page turn moves: the last lines stay in sight to read on. */
const PAGE = 0.8;

/**
 * Stage mode while `on` is true: the screen stays on (Wake Lock, taken again when the page comes back), the pedal
 * turns pages forward and back, Escape ends it (`exit`). Typing in a field and an open dialog are left alone.
 */
export function useStage(on: MaybeRefOrGetter<boolean>, exit: () => void) {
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
      window.scrollBy({ top: direction * window.innerHeight * PAGE, behavior: 'smooth' });
    }
  });
  return { screenKeptOn: wakeLock.isActive, wakeLockSupported: wakeLock.isSupported };
}
