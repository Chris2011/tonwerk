import { shallowRef, watch, type ShallowRef } from 'vue';
import type { PluginStorage } from '@/plugin-api';

/**
 * A ref backed by the plugin storage: starts with `fallback`, takes the stored value once it is loaded
 * (cleaned up by `normalize`, e.g. a value from an older version), and saves every later change.
 */
export function persisted<T>(storage: PluginStorage, key: string, fallback: T, normalize: (stored: T) => T = (v) => v): ShallowRef<T> {
  const value = shallowRef(fallback);
  void storage.get(key, fallback).then((stored) => {
    value.value = normalize(stored);
    watch(value, (v) => void storage.set(key, v));
  });
  return value;
}
