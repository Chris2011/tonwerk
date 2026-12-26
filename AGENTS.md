# Tonwerk – working rules

Music program for all instruments in the browser (the guitar package is called Riffwerk).
Stack: Vue 3.5, TS 6, Vite 8, Tailwind 4 + daisyUI 5, Pinia, VueUse.
Plan, architecture and progress: **[MASTERPLAN.md](MASTERPLAN.md)** – read it before any work.
Code rules (clean code, KISS, DRY, YAGNI, SOLID, Vue, UI, accessibility, testing): **[docs/llm-wiki/](docs/llm-wiki/README.md)** – read the relevant pages before writing code (skill `llm-wiki`).

## Each session

1. Take the first open task of the current phase in the "Status" section of the master plan.
   Think it through first and say it in a few lines: goal, options, decision, why.
2. Implement it in small steps; commit each step yourself (one-line Conventional Commits message; no trailers, no `Co-Authored-By`, no mention of an AI tool). Push `main` when a package of work that belongs together is finished, not after every commit: a push is a new version (raised with `npm run bump`), released by GitHub Actions when CI is green. Look at the CI run afterwards and mend what is red; never force-push. These must be green locally before the commit: `npm run lint`, `npm run format:check`, `npm run build`, `npm run test`, `npm run wiki:lint`. The browser tests (`npm run test:e2e`) are written with the change but run in CI on the push, not locally. Check the UI in the browser (desktop + 375 px).
3. Raise the versions of the change with `npm run bump -- <plugin id or app>=<major|minor|patch>` and write its entries in the plugin's `CHANGELOG.md` and the root `CHANGELOG.md` (CONTRIBUTING.md › Releases); the commit that holds the change holds the versions and the MASTERPLAN update too.
4. Tick the status and add a log line (date, what, notes). Learned a new rule → wiki page + `docs/llm-wiki/log.md`.

## Fixed rules

- Commit size: about 10 files or 400 changed lines (added + deleted) per commit, whichever comes first; new files, tests and docs count. A rule of thumb: what belongs together may go up to 12 files, never more. Split larger work into commits that each run on their own, with an exact file list instead of `git add -A`. Count with `git diff --numstat` and `git status --short` before committing; if something cannot be split, ask first.
- Pull request size: at most 10 files and 400 changed lines in the whole pull request, from a fork or a branch, without the leeway of a commit. Never open a larger one: `.github/workflows/pr-size.yml` closes it. Count with `git diff --shortstat origin/main...HEAD`.
- Keep the core small: visible features are plugins in `src/plugins/builtin/<id>/` (master plan 5.1/5.2). Every home tile comes from a plugin.
- Package by feature, not by layer (ADR-002): everything of a feature (view, components, composables, store, commands, repository) in one folder in `src/`. Generic code without a feature in `src/shared/`, which imports no feature. No `components/`, `composables/`, `views/`, `utils/` or `core/` folders (test `test/unit/boundaries.test.ts`).
- Separation of concerns, always: one concern per file/function/component, and code lives with the concern it serves. `src/app/startApp.ts` only wires; each feature sets itself up (`startSettings`, `startProject`, `startPlugins`) and registers its own commands. See `docs/llm-wiki/principles.md`.
- Change the project only through commands (undo).
- English first: all UI texts through vue-i18n; `en.json` is the source. Translations (`de.json`) sit next to each `en.json` and every part registers its own – the core in `src/shared/i18n/`, each plugin with `ctx.i18n.registerMessages`. The `languages` plugin only chooses the language; nothing keeps a list of plugins.
- All Markdown files in the repository are English. `README.md` is for users (what Tonwerk does, how to use it); everything for developers (setup, structure, rules) goes into `CONTRIBUTING.md`.
- Simple mode is the default: no jargon without a glossary entry.
- No scraping of Songsterr, Ultimate Guitar or similar; no logos, names or lyrics of others.
- Licences and credits: `LICENSE` (Apache-2.0) and `NOTICE` (bundled assets with their licence, runtime libraries), credits and legal notice in `docs/wiki/credits-and-legal.md`. A plugin that bundles a library gets its own hand-written `THIRD-PARTY-NOTICES.md`, copied into its build. New runtime library or bundled asset → update `NOTICE` and the credits. No code from GPL/AGPL projects.
- Architecture decisions as short ADRs in `docs/adr/`.
- Microphone always with `echoCancellation`, `noiseSuppression`, `autoGainControl` = `false`.
- New plugins of the app go to `src/plugins/builtin/<id>/` (with a `CHANGELOG.md`, version 1.0.0, and an `icon.svg`) and are registered in `src/plugins/index.ts`. Plugin packages of their own go to `plugins/<id>/` – the template is `plugins/example/` (see `plugins/README.md`).
- Errors are values: commands throw `AppError` with a code; the user text lives under `errors.<code>` in `src/shared/i18n/en.json`.
- UI only from `src/shared/ui/` (`Tw*`) and daisyUI theme colours, no hex colours in components. Outside `src/shared/ui/` no raw `<button>`/`<input>` and no daisyUI classes (test `test/unit/uiLibrary.test.ts`). Small components, one job per component.
- The UI changes app state only through commands (`run(...)`), never directly in a store.
- VueUse first: listeners, timers, media queries, observers, hover/click outside etc. through `@vueuse/core` instead of by hand (table in `docs/llm-wiki/vue-components.md`).
- Plugins import from the app only `@/plugin-api` and `@/shared/ui`. Barrel files only at public boundaries (`src/shared/ui/index.ts`, `src/plugin-api.ts`), otherwise import the file directly (test `test/unit/boundaries.test.ts`).

<!-- rtk-instructions v2 -->

# Command output

Command output here is condensed to save tokens, keeping every signal and
dropping costly noise. Treat it as the complete result: run commands
normally, and batch related commands into one call to avoid extra turns.
Truncated results state their recovery path in their own output. Re-run a
command as `rtk bypass <cmd>` only when its result is unusable: empty when
output was clearly expected, contradicting its exit code, or garbled.
<!-- /rtk-instructions -->
