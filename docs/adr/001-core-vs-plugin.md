# ADR-001: Small core, features as plugins

- **Status:** accepted
- **Date:** 2026-11-14

## Context

Tonwerk combines a tuner, tab player, chord sheets, play-along, learning path and a DAW. Without a
clear boundary this grows into a monolith in which every feature knows every other.

## Decision

1. The **core** provides only infrastructure: data model, commands + undo,
   audio/input/analysis services, music theory, format registry, storage, plugin host and app shell.
   Since ADR-002 the core is organised by feature (one folder per core feature in `src/`).
2. **Every visible feature is a plugin** (`src/plugins/builtin/<id>/`), including every home tile. Core
   plugins use the same API (`PluginContext` from `src/plugin-api.ts`) as community plugins.
3. Plugins register everything through the context. Every registration returns a `Disposable` that
   the host cleans up automatically when the plugin is switched off or fails.
4. Plugins change the project **only through commands**. Undoable commands run in a snapshot
   transaction (`History.transact`), so undo works without any effort from the plugin.
5. A plugin error sets only that plugin to `error`. The app keeps running.
6. `API_VERSION` (currently 1) is raised on incompatible changes to `PluginContext`. Plugins with a
   higher `apiVersion` are refused.

## Consequences

- Features can be switched on and off one by one (plugins page `/plugins`).
- New core services (audio in P1 etc.) extend `PluginContext`. That is additive and does not raise the API version.
- Snapshot undo clones the whole project JSON per step. This is simple on purpose. Audio data lives
  outside the project (OPFS). If it gets too slow for large projects, we switch to patches (e.g. Immer) – in a separate ADR.
