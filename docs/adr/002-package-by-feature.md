# ADR-002: Package by feature

- **Status:** accepted
- **Date:** 2026-11-19

## Context

Until now `src/` was sorted by layer: `core/` (logic), `components/`, `composables/`, `views/`,
`utils/`, `ui/`, `i18n/`. One feature was spread over up to five folders – the home page, for
example, over `views/`, `components/home/`, `composables/`, `core/ui/registry.ts` and
`core/appCommands.ts`. Files such as `registry.ts`, `appCommands.ts` and `storage/db.ts` mixed several
features. The plugins already worked the other way: one folder per plugin with everything inside.

## Decision

1. `src/` is organised **by feature**. Each feature is one folder with everything that changes with it:
   view, components, composables, store, commands, repository, registry, pure helpers.
2. Core features: `app` (bootstrap), `shell`, `home`, `commands`, `palette`, `project`, `settings`,
   `plugin-host`, `toast`, `glossary`; later `audio`, `input`, `analysis`, `theory`, `formats`.
3. `src/shared/` holds only generic code without a feature of its own: errors, events, UI
   contributions, i18n, the database table definitions and the `Tw*` UI library. It never imports a
   feature; the UI library imports nothing from the app.
4. Mixed files are split by feature. Each feature registers its own commands (`registerSettingsCommands`
   …); `app/startApp.ts` only wires them. The database file declares the tables; each feature owns
   the repository for its table.
5. `app/services.ts` (the running services) is separate from `app/startApp.ts`, so features can use
   the services without importing the bootstrap that imports them.
6. `test/unit/boundaries.test.ts` enforces the rules: shared imports no feature, features import no
   plugins, no layer folders, no barrels inside features.

## Consequences

- A change to one feature touches one folder; finding all code of a feature is one directory listing.
- Features may import each other's files (`@/settings/settingsStore`); such dependencies are visible
  in the import path. When two features grow too entangled, that is a signal to rethink the boundary.
- The plugins and the core now follow the same structure, which makes moving a feature between core
  and plugin easy.
