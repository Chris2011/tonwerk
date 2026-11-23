# ADR-003: Services register themselves

- **Status:** accepted
- **Date:** 2026-11-21

## Context

The plugin API (`src/plugin-api.ts`, `PluginContext`) was meant to grow one group per core service:
`theory`, `audio`, `input`, `analysis`, `formats`, `library`, `tours` … The first service, music theory,
was added as a list of re-exports in `src/plugin-api.ts`. Every new service – and every service a plugin
wants to offer to other plugins – would have changed the API module again. The API would know every
feature, and the maintainer would have to touch it with every phase.

## Decision

1. `PluginContext` gets one generic group: `ctx.services.get(id)` and `ctx.services.provide(id, service)`
   (`src/plugin-host/serviceRegistry.ts`). The API module knows no service.
2. The types come from an open interface `ServiceMap`. Whoever offers a service adds its entry by
   declaration merging next to its own code:
   ```ts
   declare module '@/plugin-api' {
     interface ServiceMap { theory: Theory }
   }
   ```
3. Core features register themselves at start (`startTheory()` in `src/theory/startTheory.ts`, wired by
   `src/app/startApp.ts`). Plugins provide through `ctx.services.provide`; the host withdraws the
   service when the plugin is switched off.
4. One provider per id. `get` throws `service.missing` when nobody provides it; a plugin that needs a
   service from another plugin lists that plugin in `dependsOn`.
5. A service may give each plugin its own view: `forPlugin(manifest, track)`. With `track` a service's
   registrations (tours, later panels …) are withdrawn with the plugin, like those through `ctx` itself.
6. Adding a service is additive and does not raise `API_VERSION`. Changing a service's shape is that
   service's breaking change, not the API's.

## Consequences

- `src/plugin-api.ts` and `PluginContext` change rarely: only for new kinds of extension points, not
  for new services.
- Plugins name a service by a string id; a typo is a type error, because the id must be a key of `ServiceMap`.
- Types of a service are reached through the map (`ServiceMap['theory']`), not by importing the
  feature, so plugins still import only `@/plugin-api` and `@/shared/ui`.
- The existing groups (`commands`, `ui`, `glossary`, `i18n`, `project`, `storage`) stay as they are;
  they are extension points of the app shell, not services.
