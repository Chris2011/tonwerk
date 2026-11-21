# Plugin `languages`

Tonwerk is **English first**: the core and every plugin ship English texts (`en.json`). This core
plugin adds further languages:

- registers the translations in `locales/` for the core and the built-in plugins,
- adds a language dropdown to the header from desktop width (`ctx.ui.registerHeaderItem`) and to the
  settings for every width (`ctx.ui.registerSettingsSection`), both using the command `languages.set`,
- remembers the choice in plugin storage and follows the browser language on first start,
- switched off, Tonwerk is English again (the stored choice stays).

Languages: English (source), German (`locales/*.de.json`). Texts without a translation fall back to English.

When English texts change, update the German files: one file per plugin (`core.de.json`,
`glossary.de.json`, `planned.de.json`, `example.de.json`, `languages.de.json`), same keys as the
English source. `test/unit/translations.test.ts` reports missing and extra keys. Community plugins may
ship their own translations with `ctx.i18n.registerMessages(locale, …)`.
