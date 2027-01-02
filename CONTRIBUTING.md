# Contributing to Tonwerk

Thanks for helping! This page is for developers. What Tonwerk is and how to use it is in the
[README](README.md); the plan and the progress are in [MASTERPLAN.md](MASTERPLAN.md).

## Setup

Requirements: Node.js 20.19+ or 22.12+, Git, a current Chrome (for the browser tests).

```bash
npm install
npm run dev
```

Then open <http://localhost:5173>. `npm install` also activates the pre-commit hook (see below).

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run dev:lan` | Development server for phones and iPads in the same network, over https with a self-signed certificate (browsers allow the microphone only on https or localhost). Open the shown network address on the device and accept the certificate warning once |
| `npm run build` | Type check + production build in `dist/` |
| `npm run typecheck` | Type check only (`vue-tsc`) |
| `npm run test` | Unit tests (Vitest) |
| `npm run test:e2e` | Browser tests (Playwright, uses the installed Google Chrome; `PW_CHANNEL=chromium` for Playwright's own browser) |
| `npm run lint` / `npm run lint:fix` | oxlint |
| `npm run format` / `npm run format:check` | oxfmt |
| `npm run wiki:lint` | Checks the LLM wiki (links, files, index) |
| `node scripts/build-app-icons.mjs` | Renders the app icons in `public/icons/` from `src/shell/logo.svg` (with Playwright's Chrome) – run it after changing the logo |
| `npm run bump -- <name>=<level>` | Raises the versions of the app and of the plugins a change touches, with their changelogs (see Releases) |
| `npm run screenshots` | Takes the pictures of the README and the plugin pages into `docs/screenshots/` (production build, light theme; `test/screenshots/`). Run it after visible changes; a picture with nothing new to see stays as it is |
| `npm run portal` / `npm run portal:build` | The plugin portal (`portal/`, port 5197) with a fresh catalog of the built-in plugins / its static build in `dist-portal/` (see Releases › Plugin portal) |
| `npm run desktop:dev` / `npm run desktop:build` | The desktop app (Tauri, `src-tauri/`) on the dev server / built with its installer in `src-tauri/target/release/bundle/`. Needs [Rust and the tools of your system](https://tauri.app/start/prerequisites/) and about 3 GB on the disk. `npx playwright test -c test/desktop/playwright.config.ts` checks the built app on Windows |
| `npm run storybook` / `npm run build-storybook` | Storybook of the `Tw*` UI library on port 6006 / static build in `storybook-static/` |
| `node scripts/fetch-sound-samples.mjs` | Fetches the instrument samples of the `sounds` plugin again (`src/plugins/builtin/sounds/samples/`); then measure the string samples and update `OFFSETS` in `src/plugins/builtin/sounds/sampleSets.ts` – `test/e2e/soundSamples.spec.ts` tells you when it does not match |
| `node scripts/build-logo.mjs` | Regenerates the logo `src/shell/logo.svg` (header logo and favicon) |
| `node scripts/make-format-fixtures.mjs` | Writes `test/fixtures/alphatex/riff.atex` in the other formats: Guitar Pro 7 and MIDI (alphaTab's exporters), Guitar Pro 6 `.gpx` and Guitar Pro 5 `.gp5` (own writers) – run it after changing the riff |

## Structure: package by feature

Code is grouped by **feature**, not by layer ([ADR-002](docs/adr/002-package-by-feature.md)). Everything
a feature needs – view, components, composables, store, commands, repository – lives in one folder.

```
src/
├─ app/            bootstrap: startApp.ts (only wires the features), services.ts, App.vue, styles.css
├─ shell/          header, logo, navigation, phone dock, header items from plugins, not-found page
├─ home/           home page and its tiles
├─ commands/       command registry, undo history, keyboard shortcuts, UI command runner
├─ palette/        command palette
├─ project/        project model, schema, store, commands, repository, undo/redo buttons
├─ settings/       settings store, repository, commands, page, sections from plugins
├─ plugin-host/    plugin manager, host, context, plugin storage, plugins page
├─ toast/          toast messages
├─ pwa/            the installed app: service worker registration, offline-ready message, update banner (7.11)
├─ tours/          guided tours: coach marks on a page's first visit (service `tours`); guides (how-tos) too
├─ formats/        song file formats plugins register, reading checked (service `formats`)
├─ help/           help dialog ("?"): the page's tour and the keyboard shortcuts
├─ glossary/       glossary registry and GlossaryTerm
├─ audio/          one AudioContext (created on first use), master bus, transport, metronome click (service `audio`)
├─ analysis/       pitch detection (YIN with FFT) and chroma/chord recognition in audio worklets (service `analysis`)
├─ input/          microphone/line-in: devices, permission, one shared raw stream, level meter, latency measurement, Web MIDI (service `input`)
├─ theory/         music theory as pure functions: notes, frequencies, cents, tunings (service `theory`)
├─ shared/         generic code only: errors, events, contributions, i18n/, storage/db.ts, ui/ (Tw* library)
├─ plugin-api.ts   the public plugin API – the only app module plugins import
├─ plugins/index.ts  the list of built-in plugins, in activation order
├─ plugins/builtin/<id>/  built-in plugins, one folder each: index.ts (manifest with its version), i18n/,
│                   CHANGELOG.md, and a README.md for users where the plugin shows something
└─ main.ts
test/unit/         Vitest
test/fixtures/     generated test signals (sine, plucked string, noise); self-made song files per format
.storybook/        Storybook config; stories live next to their component (`src/shared/ui/*.stories.ts`)
test/e2e/          Playwright
plugins/<id>/      plugin packages of their own (later, see plugins/README.md)
portal/            the plugin portal on GitHub Pages: a small Vite + Vue site on src/shared/ui
src-tauri/         the desktop app: a window around the web build (Tauri, ADR-009)
test/desktop/      Playwright check of the built desktop app (Windows)
test/screenshots/  Playwright run that takes the pictures in docs/screenshots/ (npm run screenshots)
docs/adr/          architecture decisions
docs/design/       mascot concept, UI audit (findings of a beginner's walk)
docs/llm-wiki/     code rules (for people and AI agents)
scripts/           build-logo.mjs, build-app-icons.mjs, fetch-sound-samples.mjs, make-format-fixtures.mjs,
                   plugin-catalog.mjs
docs/wiki/         user documentation: credits-and-legal.md, music-sources.md
docs/formats.md    what opens and saves, by which plugin, tested with which file
docs/screenshots/  pictures for README.md and the plugin pages (src/plugins/builtin/<id>/README.md)
```

Core and plugins: the core provides infrastructure and services; every feature a user sees and could do
without is a plugin, and every home tile comes from a plugin ([ADR-001](docs/adr/001-core-vs-plugin.md)).

## Rules

The rules live in the wiki, one topic per page: [docs/llm-wiki/](docs/llm-wiki/README.md). The most
important ones:

- **Separation of concerns, always.** Code lives with the concern it serves; `src/app/startApp.ts` only
  wires, each feature sets itself up and registers its own commands.
- **Package by feature.** No `components/`, `composables/`, `views/`, `utils/` or `core/` folders.
  `src/shared/` imports no feature; plugins import only `@/plugin-api` and `@/shared/ui`.
- **Everything is a command.** The UI changes state only through commands (`run(…)`); project changes are
  undoable commands.
- **UI from the `Tw*` library** (`src/shared/ui/`) and daisyUI theme colours. No raw `<button>`/`<input>`
  and no daisyUI classes outside the library; no hex colours in components.
- **VueUse first** for listeners, timers, media queries, hover etc.
- **English first.** Every visible text is an i18n key in `en.json`; German lives in the `languages`
  plugin. All Markdown in the repository is English.
- **Errors are values.** Commands throw `AppError` with a code; the text lives under `errors.<code>`.
- **Accessibility:** native elements, labels, visible focus, never colour alone, 44 px touch targets.

Guard tests enforce several of these: `test/unit/boundaries.test.ts`, `test/unit/uiLibrary.test.ts`,
`test/unit/translations.test.ts`.

## Writing a plugin

A plugin of the app goes to `src/plugins/builtin/<id>/` (copy a small one, e.g. `faq/`); a plugin package of its
own – installed from its address – to `plugins/<id>/` (copy [`plugins/example/`](plugins/example), see
[plugins/README.md](plugins/README.md)). The manifest:

```ts
import { API_VERSION, type Plugin } from '@/plugin-api';
import icon from './icon.svg';

export const myPlugin: Plugin = {
  manifest: { id: 'my-plugin', name: 'My plugin', version: '0.1.0', apiVersion: API_VERSION, icon },
  activate(ctx) {
    ctx.commands.register({ id: 'my-plugin.hello', title: 'Say hello', run: () => ctx.ui.toast({ kind: 'info', text: 'Hello!' }) });
    ctx.ui.registerHomeTile({ id: 'hello', icon: '👋', title: 'Hello', command: 'my-plugin.hello' });
  },
};
```

Its icon, `icon.svg`, is one colour on a 24 × 24 grid – lines (`stroke-width="2"`, round ends) like the other
plugins' –, shown as a mask in the theme's colour, so only its shape counts; without one the plugin gets the general
plugin icon. Register it in `src/plugins/index.ts`. Everything a plugin registers is removed automatically when it is
switched off. Details: [Plugins and commands](docs/llm-wiki/plugins-and-commands.md).

## Before you open a pull request

**At most 10 files and 400 changed lines** (added + deleted) in the whole pull request; new files, tests and docs count.
A larger one is closed automatically, with a comment ([`.github/workflows/pr-size.yml`](.github/workflows/pr-size.yml)).
Split the work into pull requests that each run on their own, and count before you open one:

```bash
git diff --shortstat origin/main...HEAD
```

Then run the checks:

```bash
npm run lint && npm run format:check && npm run build && npm run test && npm run test:e2e && npm run wiki:lint
```

Two git hooks keep it so: before a commit, lint-staged fixes and formats the staged files (code, Markdown, JSON, CSS); before a push, `npm run lint` and `npm run format:check` run.

GitHub Actions runs the same on every push and pull request ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)):
one job for lint, format, types, unit tests, wiki and build, one for the Playwright tests in Chrome. On CI the
browser tests wait longer (10 s instead of 5), retry a failed test once (it is then reported as flaky) and keep an
HTML report with traces as an artifact when something fails. Actions are pinned to commit SHAs – to update one, take
the commit of its new release and put the release name in the comment.

Check UI changes in the browser at desktop width and at 375 px. Update the status and log in
`MASTERPLAN.md`; record a learned rule in the wiki and in `docs/llm-wiki/log.md`.

- **Pre-commit hook:** husky runs lint-staged (oxlint `--fix` + oxfmt) on the staged files. It checks the
  staged version, so stage your latest changes. Never run lint-staged in a repository without a first
  commit – it cannot back up unstaged changes there.
- **Commits:** [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `refactor:` …).
- **Licences:** Tonwerk is Apache-2.0 ([LICENSE](LICENSE)). A new runtime library or a bundled asset (font,
  sound, image) goes into [NOTICE](NOTICE) and the [credits](docs/wiki/credits-and-legal.md). Only licences
  compatible with Apache-2.0 (licence risks are listed in the master plan). A plugin that bundles a library
  gets its own hand-written `THIRD-PARTY-NOTICES.md`, copied into the plugin's build.
- **Ideas from other programs:** name them in the [legal notice](docs/wiki/credits-and-legal.md#legal-notice).
  No code from GPL/AGPL projects, no scraping of song sites, no logos, names or lyrics of others.
- **Architecture decisions:** a short ADR in `docs/adr/`.

## Remote control (development)

People use it through the package `tonwerk-bridge` ([README](src/plugins/builtin/remote-api/README.md)): `npm run bridge:build` puts it
into `dist-bridge/` – the app built with `--mode bridge`, the bridge as one file (`server/cli.ts`), Swagger UI – and every
release has it as `tonwerk-bridge.tgz`. It is not on the npm registry. Both ways share `server/bridge.ts`; only how the tab is
reached differs (`server/vitePlugin.ts`: Vite's WebSocket, `server/standalone.ts`: an event stream at `/__remote`; `channel.ts` is the
tab's side).

With `npm run dev` the dev server also takes REST requests under `/api` and runs them as commands in the Tonwerk tab
used last (plugin `remote-api`, bridge in `src/plugins/builtin/remote-api/server/`):

```bash
curl http://localhost:5173/api/health
curl http://localhost:5173/api/commands
curl -X POST -H "Content-Type: application/json" -d '{"bpm":120}' http://localhost:5173/api/commands/metronome-ui.setTempo
curl http://localhost:5173/api/project
curl http://localhost:5173/api/player
curl -OJ http://localhost:5173/api/library/<song id>/file
curl -o sheet.png http://localhost:5173/api/screenshot
```

Every call with its parameters: Swagger UI at `/api/docs`, the OpenAPI 3.1 description at `/api/openapi.json` –
built from the commands of the open tab. A command describes itself for it with `description` and `params` (JSON
Schema) in its `CommandSpec`; `remote: false` keeps it out (e.g. `library.add`, which needs a file), `readOnly: true`
marks a command that only reads (MCP `readOnlyHint`; the AI assistant runs it without asking). The panel
`/remote-api` shows whether a tab receives the requests and what they did. Swagger UI comes from `swagger-ui-dist`
(dev dependency, served by the bridge only).

AI clients connect over MCP (Model Context Protocol) at `/mcp` – one tool per command programs may call, the name
with `_` for `.` (`metronome-ui_setTempo`). JSON-RPC over plain HTTP POST (Streamable HTTP without an event stream
or sessions), server in `src/plugins/builtin/remote-api/server/mcp.ts`:

```bash
claude mcp add --transport http tonwerk http://localhost:5173/mcp
```

Clients that only speak stdio start `node src/plugins/builtin/remote-api/server/mcpStdio.mjs` (dev server address in
`TONWERK_URL`, token in `TONWERK_REMOTE_TOKEN`); it passes every line to `/mcp`. The panel shows these set-ups to
copy.

A tool that gives back a file (`project_export`, `library_saveAs`) answers with its name, size and an address to download it
from (`/api/files/<id>`; the last eight are kept until the dev server stops).

The first time a program runs a command, the app asks the person whether it may (always, for now, not at all). The request
waits up to a minute, then it gets `remote.notApproved` (403). Health, the docs and the list of commands need no answer.
Programs are told apart by their User-Agent without the version; the panel takes answers back.

Only this computer may call it (Host header, origin); from another computer (`npm run dev:lan`) only with
`Authorization: Bearer <token>` where the dev server was started with `TONWERK_REMOTE_TOKEN=<token>`.

## AI assistant (development)

The plugin `ai-assistant` talks to a local AI server straight from the browser. Servers without CORS headers (LM
Studio with CORS off, own servers) are reached in development through the dev server's proxy `/__ai_proxy`
(`src/devServer/aiProxy.ts`, same request guard as the remote API). Ollama allows
`localhost` origins by itself; the installed app on another origin needs `OLLAMA_ORIGINS`.

The assistant uses the same commands as the remote API as tools (function calls). Commands with `readOnly: true` run
at once; every other one waits for the user's yes and then runs inside `ai-assistant.apply`, an undoable command, so
all of one answer are one undo step.

## Releases

Every push to `main` whose checks are green becomes a release – made by GitHub Actions
([`.github/workflows/release.yml`](.github/workflows/release.yml)), which never commits anything. The versions are
raised in each change, in the working tree, before it is committed:

```bash
npm run bump -- tab-player=minor fretboard=patch   # plugins that changed (the app follows with the highest level)
npm run bump -- app=patch                          # a change outside the plugins
```

- **Levels:** new features `minor`, fixes and translations of a few texts `patch`, breaking changes `major`.
- **Versions add up until they are released:** the base is the newest tag `v<x.y.z>` – several changes before a push
  make one version, a `minor` after a `patch` raises it to the minor one.
- **What the script edits:** `package.json` and `package-lock.json`, the plugin's manifest version
  (`src/plugins/builtin/<id>/index.ts`), the newest section of its `CHANGELOG.md` and of the root
  [`CHANGELOG.md`](CHANGELOG.md) – with a row in the version table and a column in the plugin table. Write the entries
  (what changed, for users) yourself, and the plugin's new version in brackets at the root entry, e.g. _(Tab player
  1.1.0)_.
- **After a release** the next `npm run bump` writes the release date into the released headings (app and plugins,
  `– <date> · Tonwerk <version>`) and opens the next version.
- `test/unit/versions.test.ts` checks that package.json, the manifests and the changelogs agree.

After the push, CI runs; when it is green, the release workflow sees the version without a tag, puts the web build
as a zip and the package `tonwerk-bridge.tgz` into a draft release with the version's changelog section as notes, adds the
installers of the desktop app (`desktop.yml`, about 15 minutes; not signed yet), deploys the web app to GitHub Pages and
publishes the release – that creates the tag. A version with a suffix (`1.0.0-rc.1`) becomes a pre-release.

GitHub Pages once: Settings › Pages › Source "GitHub Actions", and the repository variable `DEPLOY_PAGES` = `true`
(Settings › Secrets and variables › Actions › Variables). The app then runs under `/<repository>/`; `BASE_PATH`
sets that path for the build (`BASE_PATH=/tonwerk/ npx vite build`), and router, manifest, service worker and the
player's font and SoundFont follow it.

### Plugin portal

The plugin packages in [`plugins/`](plugins) are released on their own and installed from the plugin portal
([ADR-006](docs/adr/006-plugin-packages.md)). The production build leaves them out; every other build bundles them as
if installed (`src/plugins/index.ts`: the dev server, the E2E tests – `--mode acceptance` for the installed app's
tests – and `npm run screenshots`).

- **Release:** raise a package's version with `npm run bump -- <id>=<level>` and write its changelog entry. After the
  push and green CI, the workflow `plugin-release.yml` releases every package whose version has no tag
  `<id>-v<version>` yet: `<id>-<version>.zip` (the installable folder) and its SHA-256, the notes from its changelog.
  The next `bump` of that package dates the released section.
- **Portal:** the same workflow unpacks the newest release of every package on GitHub Pages
  (`plugins/<id>/latest/` is the address to install from), writes the catalog `plugins/index.json` with
  `scripts/plugin-catalog.mjs` – these packages and the community plugins of `plugins/community.json` (id, name, an
  https address of the package folder; checked by `test/unit/pluginCatalog.test.ts`) – and puts the portal
  ([`portal/`](portal)) around it: a card per plugin with its picture, icon and a "Copy address" button. Only when the
  repository variable `PLUGIN_PAGE` is `true` (Pages source "GitHub Actions"). `APP_URL`, if set, adds "Install in
  Tonwerk": it opens `<app>/plugins?install=<address>`, where Tonwerk asks before it installs. A repository has one
  Pages site: set either `PLUGIN_PAGE` or `DEPLOY_PAGES`, not both.
- **Locally:** `npm run portal` builds the packages and shows the portal with them (port 5197); install one in the app
  with its address there.
