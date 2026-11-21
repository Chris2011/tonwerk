import { createI18n } from 'vue-i18n';
import en from './en.json';
import type { AppError } from '@/shared/errors';

/** English is the source language. Other languages come from the `languages` plugin (planned). */
export type Messages = typeof en;

export const i18n = createI18n({
  legacy: false,
  locale: 'en',
  fallbackLocale: 'en',
  messages: { en },
  missingWarn: false,
  fallbackWarn: false,
});

/** Translates `key` when it exists, otherwise returns it unchanged (plain text from plugins). */
export function tr(key: string, params: Record<string, unknown> = {}): string {
  const t = i18n.global;

  return t.te(key) || t.te(key, 'en') ? t.t(key, params) : key;
}

export function errorText(error: AppError): string {
  const key = `errors.${error.code}`;
  const t = i18n.global;

  return t.te(key) || t.te(key, 'en') ? t.t(key, error.params) : t.t('errors.unknown', { detail: error.message });
}
