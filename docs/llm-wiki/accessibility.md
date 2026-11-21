---
title: Accessibility
sources: [.claude/skills/accessibility/SKILL.md, https://www.w3.org/TR/WCAG22/, src/app/App.vue, src/shared/ui/TwDialog.vue]
updated: 2026-11-14
---

# Accessibility

Target: WCAG 2.2 AA. Tonwerk is for beginners of any age and ability, and music practice adds sound, timing and colour, so this matters more than usual. General rules: skill `accessibility`.

## Always

- Native elements first: `<button>`, `<a>`, `<input>`, `<dialog>`. ARIA only where no element exists (radio group of buttons in `src/shared/ui/TwSegmentedControl.vue`).
- Every control has a name. Icon-only buttons use `TwIconButton`, which requires `label`.
- Visible focus: `:focus-visible` outline in `src/app/styles.css`. Never remove it.
- Skip link to `#main` (`src/app/App.vue`). One `h1` per page (`TwPageHeader`).
- `lang` on `<html>` matches the UI language.
- Respect `prefers-reduced-motion` (global rule in `src/app/styles.css`).
- Errors and toasts: `role="alert"` for errors, `role="status"` otherwise (`src/toast/ToastItem.vue`).

## Music-specific

- Never colour alone: hit/miss, in tune/out of tune need a symbol, text or position as well.
- Every sound cue has a visual cue (metronome flash, count-in numbers), every visual cue a sound option.
- Timing windows and tempo must be adjustable (play-along, learning game).
- Everything playable with a pointer must also work with the keyboard; the on-screen piano gets key shortcuts.
- Microphone and MIDI are optional: there is always an on-screen alternative.

## Check

- Keyboard only: Tab through the page, open and close the palette with `Mod+K` and Escape.
- 375 px width and 200 % zoom without lost content.
- Lighthouse or axe for the automatic part; a passing score is not conformance.
