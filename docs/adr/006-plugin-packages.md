# ADR-006: Plugin packages from outside – a folder at an address, the app's shared modules, kept in the browser

- **Status:** accepted
- **Date:** 2026-12-06

## Context

Tonwerk's plugins ship with the app (`src/plugins/builtin/`). Extras – and plugins of others – should come from
outside: a plugin portal lists them, the app installs one from its address and keeps it working offline, like the
app itself. A plugin is Vue code: its components and reactive state only work with the app's own Vue, vue-i18n and
router, and it uses the app's plugin API and UI library. The app's modules are bundled at build time, so there are
no addresses an import map could point at; and a running page cannot add an import map in every browser.

## Decision

1. **A package is a folder at an address**: `package.json` (name, version and `tonwerk: { id, main, permissions }`),
   the plugin as **one ES module** (`main`, default export: the plugin), and – if it has them – `style.css` and
   `icon.svg`. `package.json` is read first; nothing runs until the user agreed.
2. **Shared modules come from the app.** A package's build keeps its imports of `vue`, `vue-i18n`, `vue-router`,
   `@/plugin-api` and `@/shared/ui` as they are. When it loads, the app points them (`linkShared`) at small modules of
   its own that re-export the app's modules from a global register (`src/plugin-host/sharedModules.ts`) – built from
   the names those modules really export. Everything else a package bundles itself.
3. **Installed packages live in the browser**: the table `pluginPackages` keeps each package's files; at start the app
   loads them as modules of their own address (a blob) and registers them with the host – offline too.
4. **The package's word holds**: the plugin's id must be the package's, its version is the package's, it asks for no
   permission the package did not name (those the user was shown), and it is never a plugin of the app (`builtin`).
   An id the app's own plugins use is refused.
5. **Installing and removing are commands** (`plugins.install`, `plugins.uninstall`) – never offered to programs or
   the AI assistant (`remote: false`): installing runs code from elsewhere, so only the plugins page, after asking,
   starts it. An update replaces the old version only once the new one has loaded.

## Consequences

- A package runs with the same rights as the app: the portal and the plugins page say so. Each release has its
  SHA-256 next to the zip; the app does not check it yet when it installs from an address (shortcut: a check against
  the catalog once plugins of others are listed).
- The packages of this repository are released on their own (`<id>-v<version>`) and offered on GitHub Pages; the
  production build leaves them out, every other build bundles them as if installed (dev server, tests, screenshots).
- The plugin API is the contract: what `@/plugin-api` and `@/shared/ui` export may only change with `API_VERSION`.
- Styles: the app's CSS holds only the classes found in the app's sources. A package that uses classes of its own
  brings them in `style.css`.
- Packages are single files: code splitting (more modules of its own address) is not supported.
