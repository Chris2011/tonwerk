import { useTimeoutFn } from '@vueuse/core';
import { reactive } from 'vue';
import { Emitter } from '@/shared/events';

export type ToastKind = 'info' | 'success' | 'error';

export interface Toast {
  id: number;
  kind: ToastKind;
  /** i18n key or plain text. */
  text: string;
  params?: Record<string, unknown>;
}

export const toasts = reactive<Toast[]>([]);
/** Every toast as it is shown, e.g. for a guide that explains errors on request. */
export const toastShown = new Emitter<Toast>();
let toastId = 0;

/** At most this many toasts at once; a new one pushes out the oldest. */
export const MAX_TOASTS = 3;

export function toast(t: Omit<Toast, 'id'> & { timeoutMs?: number }): void {
  const entry: Toast = { id: ++toastId, kind: t.kind, text: t.text, params: t.params };
  toasts.push(entry);
  toastShown.emit(entry);
  if (toasts.length > MAX_TOASTS) {
    toasts.splice(0, toasts.length - MAX_TOASTS);
  }
  const timeout = t.timeoutMs ?? (t.kind === 'error' ? 7000 : 3500);
  useTimeoutFn(() => dismissToast(entry.id), timeout);
}

export function dismissToast(id: number): void {
  const i = toasts.findIndex((t) => t.id === id);
  if (i >= 0) {
    toasts.splice(i, 1);
  }
}
