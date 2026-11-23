import { defineStore } from 'pinia';
import { useColorMode, watchDeep } from '@vueuse/core';
import { ref, shallowRef, watch } from 'vue';
/** Simple mode hides jargon and details; pro mode shows everything. */
export type UiMode = 'simple' | 'pro';

export type ThemeChoice = 'system' | 'light' | 'dark';

export const THEMES = { light: 'tonwerk-light', dark: 'tonwerk-dark' } as const;

export const useSettings = defineStore('settings', () => {
  const theme = shallowRef<ThemeChoice>('system');
  const mode = shallowRef<UiMode>('simple');
  const disabledPlugins = ref<string[]>([]);
  const onboardingDone = shallowRef(false);
  /** Round trip speaker → microphone in ms (input/), null until measured. */
  const latencyMs = shallowRef<number | null>(null);
  /** Tours that ran or were skipped; they do not start by themselves again. */
  const seenTours = ref<string[]>([]);
  return { theme, mode, disabledPlugins, onboardingDone, seenTours, latencyMs };
});

type SettingsStore = ReturnType<typeof useSettings>;

interface SettingsRepo {
  all(): Promise<Record<string, unknown>>;
  set(key: string, value: unknown): Promise<void>;
}

const PERSISTED = ['theme', 'mode', 'disabledPlugins', 'onboardingDone', 'seenTours', 'latencyMs'] as const;

/** Loads stored settings into the store and writes every later change back. */
export async function bindSettings(store: SettingsStore, repo: SettingsRepo): Promise<void> {
  const state = store.$state as unknown as Record<string, unknown>;
  try {
    const stored = await repo.all();
    for (const key of PERSISTED) {
      if (key in stored) {
        state[key] = stored[key];
      }
    }
  } catch (error) {
    console.warn('[tonwerk] settings could not be loaded, using defaults', error);
  }
  for (const key of PERSISTED) {
    watchDeep(
      () => state[key],
      // JSON round trip strips Vue proxies so IndexedDB can clone the value.
      (value) => void repo.set(key, JSON.parse(JSON.stringify(value))).catch(() => undefined),
    );
  }
}

export const isDarkTheme = (): boolean => document.documentElement.dataset.theme === THEMES.dark;

/** Keeps the daisyUI theme on <html> in sync with the theme choice and the OS setting. */
export function applyTheme(store: SettingsStore): void {
  // The store is the source of truth, so VueUse must not keep its own copy in localStorage.
  const colorMode = useColorMode({ attribute: 'data-theme', modes: { light: THEMES.light, dark: THEMES.dark }, storageKey: null });
  watch(
    () => store.theme,
    (theme) => {
      colorMode.value = theme === 'system' ? 'auto' : theme;
    },
    { immediate: true },
  );
  watch(
    colorMode.state,
    (state) => document.querySelector('meta[name="theme-color"]')?.setAttribute('content', state === 'dark' ? '#16130f' : '#f7f1e6'),
    { immediate: true },
  );
}
