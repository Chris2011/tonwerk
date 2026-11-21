---
title: Principles
sources: [docs/adr/001-core-vs-plugin.md, src/plugin-host/context.ts, src/commands/registry.ts, src/shared/ui/index.ts]
updated: 2026-11-20
---

# Principles

Principles serve one goal: code that is correct and easy to change. When two conflict, the order is correct, safe, simple, then elegant.

## KISS: keep it simple

- Take the simplest thing that fully works. Fully means edge cases and error handling too: simple is not incomplete.
- Prefer a plain function to a class, a class to a framework, the platform to a new dependency. The modal is the native `<dialog>` (`src/shared/ui/TwDialog.vue`), not a library.
- Test it: can someone who has never seen this code follow it in one read?

## YAGNI: you aren't gonna need it

- No option, parameter or abstraction until a real caller needs it.
- A known limit gets a comment naming the limit and when to lift it, e.g. the snapshot undo in `src/commands/history.ts` (ADR-001).

## DRY: don't repeat yourself

- DRY is about knowledge, not text. Two pieces of code that must change together are a duplicate; two that only look alike are not.
- Example: the main navigation exists once in `src/shell/navItems.ts` and feeds both the header and the phone dock.
- Wait for the third copy before extracting, unless the rule must never differ (validation of input from outside).
- A pattern used in three places becomes a `Tw*` component.

## SOLID, for TypeScript and Vue

Apply the idea, not the ceremony: a function or a type often does the job of an interface hierarchy.

| Principle | Means here | In this repository |
| --- | --- | --- |
| Single responsibility | One reason to change. A component shows, a composable holds logic | `src/home/useHomeTiles.ts` decides what a tile does; `src/home/HomeTileCard.vue` only shows it |
| Open/closed | Add behaviour by registering, not by editing the core | Plugins call `ctx.commands.register`, `ctx.ui.registerHomeTile` |
| Liskov substitution | An implementation keeps the promises of its contract | Every `Plugin` can be activated, deactivated and fail without breaking the host |
| Interface segregation | Small, focused APIs | `PluginContext` is grouped by area: `commands`, `ui`, `glossary`, `i18n`, `storage` |
| Dependency inversion | High-level code depends on a contract | Plugins import only `src/plugin-api.ts`, not app modules |

Split by job, never by line count. A helper that only makes a function shorter hides the flow.

## Separation of concerns – always

Every file, function and component has one concern, and every concern has one home. Before adding code, ask whose job it is and put it there, not where it happens to be called.

- The bootstrap only wires features together; it holds no feature logic. Each feature sets itself up with its own `start…` function: `startSettings` (`src/settings/startSettings.ts`), `startProject` (`src/project/projectStore.ts`), `startPlugins` (`src/plugin-host/pluginManager.ts`). `src/app/startApp.ts` only calls them in order.
- Each feature registers its own commands (`registerSettingsCommands`, `registerPluginCommands` …), owns its repository and its registry.
- Cross-cutting helpers live with the concern they serve: the UI command runner with the error toast is in `src/commands/commandRunner.ts`, not in the bootstrap.
- A component shows, a composable holds the logic, a store holds state, a repository talks to storage.
- Signs of a mixed concern: a file imports from many features to do work (not just to wire), a function needs a comment with "and" to describe it, a change to one feature touches a file of another.

## Everything is a command

Anything a user can do goes through the command registry (`src/commands/registry.ts`), with an id and JSON parameters. Then the palette, shortcuts, undo and later REST/MCP get it for free. UI code calls `run('app.setMode', …)` instead of writing the store (`src/settings/ModeSwitch.vue`).

## Errors are values

Commands never crash the app: `execute` returns `{ ok, error }`. Throw `AppError` with a code inside a command; the UI shows the translated text through `run`.

## Fail at the boundary

Check data where it enters: files, plugins, command parameters, storage. Inside, trust your own types. `migrateProject` in `src/project/schema.ts` validates stored projects once.

## Checklist before finishing

- Does every line serve the task?
- Is there an existing helper or `Tw*` component that does this?
- Did the change reach every caller, test and text it affects?
- What did you not check? Say so.
