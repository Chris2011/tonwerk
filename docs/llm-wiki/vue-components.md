---
title: Vue components
sources: [.claude/skills/vue-best-practices/SKILL.md, https://vuejs.org/style-guide/, src/shell/AppHeader.vue, src/plugin-host/PluginCard.vue]
updated: 2026-11-15
---

# Vue components

Vue 3.5, `<script setup lang="ts">`, Composition API only. General rules: skill `vue-best-practices`. This page adds what is specific here.

## Structure

- Section order: `<script setup>`, then `<template>`, then `<style>` (rarely needed: use classes).
- One job per component. A view only composes parts and reads like a table of contents (`src/settings/SettingsView.vue`).
- A list item with its own actions is its own component (`src/plugin-host/PluginCard.vue`).
- Stateful logic used by a view goes into a composable next to its concern (`src/plugin-host/usePluginList.ts`). Pure calculation goes into `src/utils/`.
- No logic in templates beyond one simple expression. Name it with a `computed`.
- Use the `Tw*` library (see [UI and styling](ui-and-styling.md)) instead of repeating daisyUI class strings.

## Props and events

- Type with `defineProps<{ … }>()` and `defineEmits<{ … }>()`. Destructure props with defaults (Vue 3.5 reactive destructure), as in `src/shared/ui/TwButton.vue`.
- Props down, events up. Never change a prop.
- Pass what the component shows, not a whole object it could dig through.
- Two-way contracts use `defineModel` (`src/shared/ui/TwSegmentedControl.vue`, `src/shared/ui/TwDialog.vue`).
- A control that changes app state binds a computed with `get` from the store and `set` that runs a command (`src/settings/ModeSwitch.vue`).

## Services and stores

- Get services with `useServices()` from `src/app/services.ts`; stores with `useSettings()` / `useProjectStore()`.
- Core objects that are not reactive (command registry, plugin host) expose an `Emitter`. Subscribe in a composable and dispose in `onScopeDispose` (`src/palette/useCommandSearch.ts`).

## VueUse first

Before writing a listener, timer, media query, observer or storage code by hand, use the matching helper from `@vueuse/core`. They clean up with the scope and handle SSR/missing APIs.

| Need | Use | In this repository |
| --- | --- | --- |
| DOM/window event | `useEventListener` | `src/commands/keybindings.ts` |
| Light/dark, OS preference | `useColorMode` (`usePreferredDark` for the raw value) | `src/settings/settingsStore.ts` |
| Timeout / interval | `useTimeoutFn` / `useIntervalFn` | `src/toast/toasts.ts` |
| Hover, click outside | `useElementHover`, `onClickOutside` | `src/shared/ui/TwInfoTip.vue` |
| Cleanup that may run outside a component | `tryOnScopeDispose` | `src/plugin-host/usePluginList.ts` |
| Deep watch | `watchDeep` (also `watchDebounced`, `watchThrottled`) | `bindSettings` in `src/settings/settingsStore.ts` |
| Size, visibility, media query | `useElementSize`, `useIntersectionObserver`, `useMediaQuery` | – |
| Wake lock, fullscreen, permissions | `useWakeLock`, `useFullscreen`, `usePermission` | planned (stage mode, microphone) |
| Raw keys for games | `useMagicKeys` | planned (play-along); app shortcuts stay commands |
| Swipe or drag over an element (mouse, touch, pen) | `usePointerSwipe` (captures the pointer, sets `touch-action: pan-y`) | `src/plugins/builtin/takes/TakeLane.vue` |

- Vue itself first where it has the API: `useTemplateRef`, `useId`, `defineModel`.
- No `localStorage` through `useStorage` for app state: settings and plugin data go to IndexedDB (`bindSettings`, `ctx.storage`). `useColorMode` therefore runs with `storageKey: null`.
- Pure core code (`src/commands/history.ts`, the plugin host) stays free of Vue and VueUse so workers and tests can use it.

## Templates

- `v-for` always has a stable `:key` from the data.
- Never `v-if` and `v-for` on the same element: filter in a `computed`.
- Never `v-html` with text from files, plugins or users.
- A select used as an action ("＋ effect …") sets its model back in `nextTick`: back in the same tick, Vue sees no change and the select keeps showing the choice (`src/plugins/builtin/mixer/MixerInserts.vue`).
- Icons and decorative glyphs get `aria-hidden="true"`; the button carries the name.

## Testing hooks

Interactive elements that tests use get a `data-testid`. Library components accept a prefix for generated ids (`testIdPrefix` on `TwSegmentedControl`).
