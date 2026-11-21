import { defineAsyncComponent } from 'vue';
import { API_VERSION, AppError, type Plugin } from '@/plugin-api';
import en from './i18n/en.json';
import coreDe from './locales/core.de.json';
import exampleDe from './locales/example.de.json';
import glossaryDe from './locales/glossary.de.json';
import languagesDe from './locales/languages.de.json';
import plannedDe from './locales/planned.de.json';

export interface Language {
  code: string;
  /** Name in the language itself, so everyone finds their own. */
  label: string;
}

export const LANGUAGES: Language[] = [
  { code: 'en', label: 'English' },
  { code: 'de', label: 'Deutsch' },
];

const TRANSLATIONS: Record<string, Record<string, unknown>[]> = {
  de: [coreDe, glossaryDe, plannedDe, exampleDe, languagesDe],
};

let resetLocale: (() => void) | undefined;

/** First start: the browser's language if we have it, else English. */
function browserLanguage(): string {
  const preferred = (navigator.languages?.length ? navigator.languages : [navigator.language]).map((l) => l.slice(0, 2).toLowerCase());
  return preferred.find((code) => LANGUAGES.some((l) => l.code === code)) ?? 'en';
}

/**
 * Further UI languages. English is the source language of the core and every plugin; this plugin
 * adds the translations and the language picker in the settings. Switched off, Tonwerk is English.
 */
export const languagesPlugin: Plugin = {
  manifest: {
    id: 'languages',
    name: 'languages.name',
    description: 'languages.description',
    version: '0.1.0',
    apiVersion: API_VERSION,
    builtin: true,
  },
  async activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    for (const [locale, bundles] of Object.entries(TRANSLATIONS)) {
      for (const messages of bundles) {
        ctx.i18n.registerMessages(locale, messages);
      }
    }

    const apply = async (locale: string) => {
      if (!LANGUAGES.some((l) => l.code === locale)) {
        throw new AppError('languages.invalid', 'Unknown language', { locale: String(locale) });
      }
      ctx.i18n.setLocale(locale);
      await ctx.storage.set('locale', locale);
    };

    const stored = await ctx.storage.get('locale', browserLanguage());
    await apply(LANGUAGES.some((l) => l.code === stored) ? stored : 'en');

    ctx.commands.register({
      id: 'languages.set',
      title: 'languages.set',
      palette: false,
      run: async (p: { locale: string }) => {
        await apply(p?.locale);
        ctx.ui.toast({ kind: 'info', text: 'languages.changed' });
      },
    });
    ctx.ui.registerSettingsSection({
      id: 'picker',
      order: 10,
      // Unlike routes, settings sections need defineAsyncComponent for lazy loading.
      component: defineAsyncComponent(() => import('./LanguageSetting.vue')),
      props: { ctx, languages: LANGUAGES },
    });
    // Also in the header (desktop width); phones use the settings section above.
    ctx.ui.registerHeaderItem({
      id: 'picker',
      order: 10,
      component: defineAsyncComponent(() => import('./LanguageSelect.vue')),
      props: { ctx, languages: LANGUAGES, size: 'sm', 'data-testid': 'locale-header' },
    });
    resetLocale = () => ctx.i18n.setLocale('en');
  },
  deactivate() {
    // Back to the source language. The stored choice stays for the next activation.
    resetLocale?.();
    resetLocale = undefined;
  },
};
