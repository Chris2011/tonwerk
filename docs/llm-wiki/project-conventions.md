---
title: Project conventions
sources: [AGENTS.md, MASTERPLAN.md, src/main.ts, src/app/startApp.ts, src/plugins/index.ts, test/unit/boundaries.test.ts]
updated: 2026-12-23
---

# Project conventions

## Where code belongs: package by feature

Code is grouped by **feature**, not by layer. Everything that belongs to a feature – its view,
components, composables, store, commands, repository, registry and pure helpers – lives in one folder.
There are no `components/`, `composables/`, `views/`, `utils/` or `core/` folders.

| Folder                      | Feature                                                                                                                                                        |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/`                  | Bootstrap: `startApp.ts` only wires the features (no logic), `services.ts` (`useServices`), `App.vue`, global `styles.css`                                     |
| `src/shell/`                | Frame of the app: header, logo, navigation, phone dock, header items from plugins, not-found page                                                              |
| `src/home/`                 | Home page: view, tile card, `useHomeTiles`, tile registry, `app.home`                                                                                          |
| `src/commands/`             | Command registry, snapshot undo history, keyboard shortcuts                                                                                                    |
| `src/palette/`              | Command palette: dialog, `useCommandSearch`, `fuzzyScore`, `app.palette`                                                                                       |
| `src/project/`              | Project model, schema/migrations, store, project + track + undo commands, repository, undo/redo buttons                                                        |
| `src/settings/`             | Settings: `startSettings`, store (mode, theme), repository, commands, page, mode/theme controls, sections from plugins                                         |
| `src/plugin-host/`          | Plugin manager (`startPlugins`: create host, register, keep switched-off plugins, activate), host, context, plugin storage, plugins page, `plugins.setEnabled` |
| `src/toast/`                | Toast messages: list, host, item                                                                                                                               |
| `src/glossary/`             | Glossary registry and the `GlossaryTerm` component (the terms come from the `glossary` plugin)                                                                 |
| `src/shared/`               | Generic code without feature knowledge: `errors`, `events`, `contributions`, `i18n/`, `storage/db.ts` (table definitions only), `ui/` (the `Tw*` library)      |
| `src/plugin-api.ts`         | The public plugin API: re-exports only (`Plugin`, `PluginContext`, `API_VERSION`, `AppError`, types)                                                           |
| `src/plugins/builtin/<id>/` | Built-in plugins, each a feature folder of its own                                                                                                             |

Rules:

- A new feature gets a new folder. A file goes into the folder of the feature that changes with it, not into a folder for its kind of file.
- `src/shared/` holds only what has no feature of its own and is used by several features. It never imports a feature. When a "shared" type only one feature uses, move it into that feature.
- The UI library `src/shared/ui/` imports nothing from the app, not even other shared code.
- Features may import each other's public files (`@/settings/settingsStore`). Within a feature, import relatively (`./homeTiles`).
- Features never import plugins. Plugins talk to the app only through `PluginContext`, imported from `@/plugin-api` (`src/plugin-api.ts`). Plugin views get the context as a prop (`props: { ctx }` in `registerRoute`, see `plugins/example/src/ExampleView.vue`), never `useServices()`.
- Feature code that the bootstrap imports must not import `src/app/startApp.ts`; use `src/app/services.ts`.

`test/unit/boundaries.test.ts` enforces these import rules and that no layer folders come back.

## Barrel files

- Only at public boundaries: `src/shared/ui/index.ts` (UI library) and `src/plugin-api.ts` (plugin API).
- A barrel only re-exports; it holds no code and no side effects.
- Everywhere else, import the file directly (`@/commands/registry`, `@/plugin-host/usePluginList`). No `index.ts` inside a feature folder (a plugin's `index.ts` is its entry point, not a barrel).
- Why: in dev, Vite loads the whole barrel for each import and re-evaluates every importer when it changes (slower start, stale hot-reload errors); barrels invite circular imports; a direct path shows where code lives.

## Names

- Components: PascalCase, multi-word. Library components start with `Tw` (`TwButton`).
- Composables: `useThing`. Commands: `area.verb`, e.g. `app.setMode`, `track.add`, `example.greet`.
- Plugin ids: lowercase with dashes. A plugin's command ids, routes and i18n keys start with its id.

## Texts

- English first. Every visible text is an i18n key in `src/shared/i18n/en.json` or `src/plugins/builtin/<id>/i18n/en.json`.
- Notes and chords are shown through `showNote` (`@/plugin-api`): H in German, ♯ and ♭. Never show `theory.noteName()` or a chord symbol as it is, and never save what `showNote` gives.
- Translations sit next to their English source and each part registers its own: the core's `src/shared/i18n/de.json` (loaded in `src/shared/i18n/i18n.ts`), each plugin's `src/plugins/builtin/<id>/i18n/de.json` via `ctx.i18n.registerMessages('de', de)`. vue-i18n merges them; no file lists the plugins. The core plugin `languages` only offers and picks the language (`src/plugins/builtin/languages/index.ts`). When an English text is added or renamed, update the `de.json` next to it: `test/unit/translations.test.ts` finds every `i18n/en.json` by pattern and fails on missing or extra keys.
- Errors: throw `AppError` with a code; the message lives under `errors.<code>`.

## Before you finish

```bash
npm run lint && npm run format:check && npm run build && npm run test && npm run test:e2e && npm run wiki:lint
```

Then look at the change in the browser at desktop width and at 375 px. Update the status and log in `MASTERPLAN.md`.

## Versions and changelogs

- Every change raises versions with `npm run bump -- <plugin id or app>=<level>` – never by hand, never committed by a
  workflow. New features `minor`, fixes and translations `patch`.
- Built-in plugins live in `src/plugins/builtin/<id>/`, each with its manifest version and its own `CHANGELOG.md`;
  the root `CHANGELOG.md` has the version table and the plugin table (versions per app version).
- Entries are for users: what changed, in plain words; the root entry names the plugin's new version in brackets.
- `test/unit/versions.test.ts` keeps package.json, manifests and changelogs in step.

## Pre-commit hook

- husky runs lint-staged before every commit (`.husky/pre-commit`, config in `package.json`): oxlint `--fix` and oxfmt on the staged code in `src/`, `test/`, `scripts/`, and oxfmt on their Markdown, JSON and CSS. The scripts `lint`, `lint:fix`, `format`, `format:check` take the same three folders. So nothing reaches a push unformatted.
- Before every push `.husky/pre-push` runs `npm run lint` and `npm run format:check` – the first checks of CI.
- Scripts take folders, never a shell glob: `*.ts` is expanded by bash (CI) but reaches the tool as a pattern on Windows, where it narrowed `format:check` to TypeScript and let 30 Markdown files through (2026-11-29; `test/unit/tooling.test.ts` guards it).
- After `npm install` the hook is active (`prepare: husky` sets `core.hooksPath` to `.husky/_`). Check with `git config core.hooksPath`.
- lint-staged checks the **staged** version, not the file on disk: stage your latest changes before committing.
- Never run lint-staged while the repository has no commit yet: without a first commit it cannot back up unstaged changes and resets partially staged files to their staged version (lost work, seen 2026-11-20).

## Language of the repository

Everything in the repository is English: code, comments, commit messages, UI texts and all Markdown files (`MASTERPLAN.md`, `AGENTS.md`, ADRs, this wiki).

`README.md` is for users: what Tonwerk does and how to use it. Setup, structure and rules for developers belong in `CONTRIBUTING.md`; it links to this wiki instead of repeating it.
