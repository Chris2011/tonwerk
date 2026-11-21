import { describe, expect, it } from 'vitest';
import coreEn from '@/shared/i18n/en.json';
import exampleEn from '@/plugins/example/i18n/en.json';
import glossaryEn from '@/plugins/glossary/i18n/en.json';
import languagesEn from '@/plugins/languages/i18n/en.json';
import plannedEn from '@/plugins/planned/i18n/en.json';
import coreDe from '@/plugins/languages/locales/core.de.json';
import exampleDe from '@/plugins/languages/locales/example.de.json';
import glossaryDe from '@/plugins/languages/locales/glossary.de.json';
import languagesDe from '@/plugins/languages/locales/languages.de.json';
import plannedDe from '@/plugins/languages/locales/planned.de.json';

/** Every English source text has a German translation, and no German key is left over. */
const keys = (obj: object, prefix = ''): string[] =>
  Object.entries(obj).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`]));

const PAIRS = {
  core: [coreEn, coreDe],
  glossary: [glossaryEn, glossaryDe],
  planned: [plannedEn, plannedDe],
  example: [exampleEn, exampleDe],
  languages: [languagesEn, languagesDe],
} as const;

describe('German translations', () => {
  for (const [name, [en, de]] of Object.entries(PAIRS)) {
    it(`${name}: same keys as English`, () => {
      const enKeys = new Set(keys(en));
      const deKeys = new Set(keys(de));
      expect({ missing: [...enKeys].filter((k) => !deKeys.has(k)), extra: [...deKeys].filter((k) => !enKeys.has(k)) }).toEqual({
        missing: [],
        extra: [],
      });
    });
  }
});
