---
title: Testing
sources: [.claude/skills/vue-testing-best-practices/SKILL.md, vitest.config.ts, playwright.config.ts, test/e2e/shell.spec.ts, test/fixtures/signals.ts, test/fixtures/wav.ts]
updated: 2026-11-21
---

# Testing

## What runs where

| Kind | Tool | Files | Covers |
| --- | --- | --- | --- |
| Unit | Vitest 5, happy-dom, fake-indexeddb | `test/unit/*.test.ts` | feature logic: commands, history, plugin host, project, settings, storage, toasts, helpers; boundary and UI-library guards |
| Browser | Playwright with the installed Chrome | `test/e2e/*.spec.ts` | real flows through the UI, desktop and 375 px |

`npm run test` and `npm run test:e2e` must both be green before a change is done. E2E runs against a development build (`vite build --mode development`, served by `vite preview`) with 4 workers and 60 s per test; specs that import app modules in the page run on the dev server (`playwright.config.ts`). A test that times out at random is load, not logic: run it alone before changing it. Browser tests start as a returning user (`test/e2e/globalSetup.ts` stores the state with the first-run assistant left); a test of the very first start uses `test.use({ storageState: { cookies: [], origins: [] } })`, and so does every `browser.newContext` that must be fresh. `PW_CHANNEL=chromium` uses Playwright's own browser after `npx playwright install chromium`.

## Rules

- Test behaviour through the public API: run commands and read the store, as in `test/unit/model-storage.test.ts`. Do not reach into private fields.
- Every bug fix gets a test that fails without the fix.
- Every `AppError` code a command can throw has a test that checks the code (`test/unit/appCommands.test.ts`).
- Pure functions get table-style tests (`test/unit/fuzzyScore.test.ts`).
- Storage tests use a fresh database name per test (`freshDb` in `test/unit/model-storage.test.ts`).
- Browser tests find elements by role and visible text first, `data-testid` second. Never by CSS classes: daisyUI classes may change.
- Each phase adds at least one browser test for its main flow.

## Audio (from P1)

- Pitch and chord detection are tested with fixtures in `test/fixtures/` (own recordings or generated signals only) and a tolerance, e.g. ±1 cent for the tuner. `test/fixtures/signals.ts` generates sines, plucked strings with a weak fundamental and seeded noise; test notes slightly detuned, not only exactly on pitch (`test/unit/pitch.test.ts`).
- Classes that use Web Audio take the context or node factory as a constructor argument, so unit tests pass a small fake (`test/unit/audio.test.ts`). A real check runs in the browser: an `OscillatorNode` as source needs no microphone.
- Recorded assets that must be in tune (the string samples of the `sounds` plugin) are measured in the real browser by the app's own pitch detection against their correction table (`test/e2e/soundSamples.spec.ts`; page modules loaded with `import(path)` from the dev server).
- Real recordings: drop `<what>_<note>_<cents>.wav` into `test/fixtures/recordings/` (rules in its README); `test/unit/recordings.test.ts` checks each one to ±1 cent and is skipped while there are none. WAV reading and writing for tests: `test/fixtures/wav.ts`.
- Library components with behaviour get a component test with `@vue/test-utils` (`mount`, `trigger`, `emitted`): `test/unit/pianoKeyboard.test.ts`.
- Browser tests feed a WAV as microphone: `test.use({ permissions: ['microphone'], launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=<wav>'] } })`; `test/e2e/tuner.spec.ts` writes the WAV itself before the browser starts.
- Browser tests: for the bare mouse (`page.mouse`) take the place from `boxOf` (`test/e2e/mouse.ts`), it scrolls first; `click()` does that by itself. After a change go on through links, not `page.goto`: a page loaded anew may come before the song is saved (a second after the last change).
