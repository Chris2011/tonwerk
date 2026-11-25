import { shallowRef, watch, type ShallowRef } from 'vue';

/** Where `persisted` keeps its value – a plugin's storage, for example. */
export interface KeyValueStore {
  get<T>(key: string, fallback: T): Promise<T>;
  set(key: string, value: unknown): Promise<void>;
}

/**
 * A ref backed by a key-value store: starts with `fallback`, takes the stored value once it is loaded
 * (cleaned up by `normalize`, e.g. a value from an older version), and saves every later change.
 */
export function persisted<T>(storage: KeyValueStore, key: string, fallback: T, normalize: (stored: T) => T = (v) => v): ShallowRef<T> {
  const value = shallowRef(fallback);
  void storage.get(key, fallback).then((stored) => {
    value.value = normalize(stored);
    watch(value, (v) => void storage.set(key, v));
  });
  return value;
}
