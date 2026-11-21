import type { TonwerkDb } from '@/shared/storage/db';
import { createSettingsRepo } from './settingsRepo';
import { applyTheme, bindSettings, useSettings } from './settingsStore';

/** Loads the stored settings, saves every later change and applies the theme. */
export async function startSettings(db: TonwerkDb) {
  const settings = useSettings();
  await bindSettings(settings, createSettingsRepo(db));
  applyTheme(settings);
  return settings;
}
