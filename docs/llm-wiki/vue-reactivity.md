---
title: Vue reactivity
sources: [.claude/skills/vue-best-practices/references/reactivity.md, .claude/skills/vue-pinia-best-practices/SKILL.md, src/settings/settingsStore.ts, src/project/projectStore.ts]
updated: 2026-11-19
---

# Vue reactivity

## Choosing the primitive

- Primitives (string, number, boolean): `shallowRef` (`src/settings/settingsStore.ts`).
- Arrays and objects that are replaced as a whole: `shallowRef` (`src/plugin-host/usePluginList.ts`).
- Nested data edited in place, like the project: `ref`, which makes it deeply reactive (`src/project/projectStore.ts`).
- Derive with `computed`; use `watch` only for side effects (saving, theme on `<html>`).

## Pinia

- Setup stores (`defineStore('id', () => { … })`) return every piece of state, so `$state` and devtools see it.
- Stores hold UI state. The command registry, history and plugin host live in their features outside Vue (`src/commands/`, `src/plugin-host/`); stores only mirror what the UI needs (`canUndo`, `undoLabel`).
- Settings persist through `bindSettings` (`src/settings/settingsStore.ts`): add a key to `PERSISTED` and it is loaded and saved.

## The project and undo

- The project is plain JSON. `History` clones it with `structuredClone(toRaw(…))` before and after each undoable command (`src/commands/history.ts`).
- Never keep class instances, functions or DOM nodes in the project: they break cloning and saving.
- Audio data will live outside the project (OPFS) and is referenced by id.

## Values that cross into IndexedDB

Vue proxies cannot be cloned by IndexedDB. Strip them first: `JSON.parse(JSON.stringify(value))` for small settings, `structuredClone(toRaw(value))` for project data.
