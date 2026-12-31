---
title: Log
sources: []
updated: 2026-11-20
---

# Log

Newest first. One line per change: date, what, why.

- 2026-12-31: UI and styling: `TwCodeField`, a text field with colours and suggestions – for patterns and TonScript, without an editor library.
- 2026-12-25: Plugins and commands: effects and instruments that load, keep a state and bring a window (`ready`, `state`, `settings`, `player.made`) – needed for modules of others.
- 2026-12-25: Project conventions: `AGENTS.md` is the only file with working rules; `CLAUDE.md` is gone.
- 2026-12-24: Project conventions: the working rules live in `AGENTS.md`, which every AI tool reads; `CLAUDE.md` only imports it.
- 2026-12-23: Project conventions: notes and chords are shown through `showNote` – German said H on one page and B on the next.
- 2026-12-23: UI and styling: 44 px on touch screens comes from the `Tw*` controls (daisyUI's `btn` is 40 px); corner items sit in the dock on phones and beside the page elsewhere – the guide covered buttons.
- 2026-12-22: Plugins and commands: `registerHomeStart` and `main` home tiles – the start page showed 16 equal tiles.
- 2026-12-20: Testing: the bare mouse in Playwright does not scroll, and a page loaded right after a change comes before it is saved – 12 red tests. Plugins: clips a plugin makes say so (`made`).
- 2026-12-19: Plugins and commands: new data of the project with times in it goes through `timeEdit.ts` – the chords did not move with their bars at first.
- 2026-12-19: Plugins and commands: first knobs of a worklet, and a sidechain key whose source is over – ducking stuck down after the voice ended.
- 2026-12-14: Plugins and commands: plugin data that names a recording keeps it; data kept per song goes with the song.
- 2026-12-13: Vue components: a select used as an action resets in `nextTick` – the mixer's “+ effect” kept showing what was added.
- 2026-12-13: Vue components: swipes over an element go through VueUse `usePointerSwipe` – pointer capture and touch scrolling come with it.
- 2026-12-12: Plugins and commands: search the glossary before adding a term – a doubled one broke the CI.
- 2026-12-12: Plugins and commands: effects – context, worklets via `prepare`, ring-out via `tail`.
- 2026-12-12: Plugins and commands: `merge` keys make a fader drag one undo step.
- 2026-12-11: Plugins and commands: instruments build in the context they are given.
- 2026-12-11: Plugins and commands: change project arrays in place – a filtered reactive array broke undo.
- 2026-12-10: Plugins and commands: no placeholder plugin left (`planned/` deleted, `studio` is real).
- 2026-12-10: Plugins and commands: fade-ins set the gain's start value at once – measured click of one sample.
- 2026-12-10: Plugins and commands: songs are scheduled from the song transport's `stretches`.
- 2026-12-10: Plugins and commands: audio files only through the audio store – an unmentioned source is deleted after a week.
- 2026-12-10: Plugins and commands: the open project saves itself (`projectSession`) – no feature saves it on its own.
- 2026-12-10: Plugins and commands: sound for the studio follows ADR-007 – effects and instruments take the context they are given, so export can render them offline.
- 2026-12-09: UI and styling: `TwChordDiagram` (from the assistant) – the lessons show chord boxes too.
- 2026-12-09: UI and styling: `TwLinkCard` for a card with its own buttons – a button may not sit inside a link, so the title link stretches over the card (user: the copy button belongs inside the card, cards of one size).
- 2026-12-08: Plugins and commands: a service acting for another plugin (microphone, MIDI) takes that plugin's `ctx` – its permissions, not the service's.
- 2026-12-08: Plugins and commands: `playAlong.open` plays a song handed over as a project – lessons need no library entry.
- 2026-12-08: Plugins and commands: adapters name their input and honour the source chosen – the band mode keeps players apart.
- 2026-12-08: Plugins and commands: microphone (one voice) and MIDI adapters come from the play-along service – plugins share code only through services.
- 2026-12-08: Plugins and commands: adapters may trace their pitch (`start(report, trace)`) – the voice's pitch line; notes are still events.
- 2026-12-08: Plugins and commands: a format may claim a shared extension by its content (`recognizes`) – UltraStar songs and text tabs are both `.txt`.
- 2026-12-08: Plugins and commands: onsets carry their spectral centroid – drums by microphone tell kick, snare and cymbal apart by it.
- 2026-12-08: Plugins and commands: drum adapters take the drums and the GM drum map from the play-along service – one map, not one per adapter.
- 2026-12-07: Plugins and commands: plugin packages live in `plugins/<id>/` – `plugins/example/` is the template, `npm run plugins:build` makes them installable; built-in plugins start from a small built-in one.
- 2026-12-06: Plugins and commands: plugin packages from outside share the app's `vue`, `vue-i18n`, `vue-router`, `@/plugin-api` and `@/shared/ui` (ADR-006) – Vue's reactivity only works with the app's own instance.
- 2026-12-05: Plugins and commands: pitch/chroma frames with `time`, `analysis.windows`, play-along adapters with `anyOctaveOn` – `play-guitar` places pitch and chroma after each onset.
- 2026-12-05: Plugins and commands: `analysis.onsets`, and worklet timing from `currentFrame` per block – counting samples from the start put onsets 34–77 ms early in Chrome.
- 2026-11-30: Plugins and commands: `ctx.help.search` – the AI assistant answers from the help and names its sources.
- 2026-11-30: Plugins and commands: `ctx.ui.page()`, `ctx.ui.onToast`, `tours.forPage` – Taktilo's help for the open page and its errors.
- 2026-11-30: Plugins and commands: `ctx.ui.registerCornerItem` (bottom-right corner of every page) – the guide Taktilo sits there.
- 2026-11-30: Plugins and commands: `ctx.help.registerFaq` and `ctx.help.registerGuide` (guides are tours with a title, steps with a `route`) – the user asked for an FAQ and how-tos for the coming avatar guide.
- 2026-11-29: UI and styling: `TwTextarea` (several lines, e.g. the AI chat's message field) – the chat needed one; raw `<textarea>` stays in the library.
- 2026-11-29: Project conventions: pre-commit formats Markdown/JSON/CSS too, a pre-push hook runs lint and format check, lint/format scripts take the three folders (no globs) – CI failed on Markdown that the Windows check never saw.
- 2026-11-28: Project conventions: versions and changelogs per change (`npm run bump`), plugins in `src/plugins/builtin/<id>/` with their own versions – asked for by the maintainer; workflows never commit.
- 2026-11-27: Plugins and commands: file formats register with the `formats` service; results are checked.
- 2026-11-26: UI: tooltips teleported to `body` (cards clip); meaningful colours not hidden by `disabled`.
- 2026-11-26: UI: no `<figure>` inside cards (daisyUI makes it a centred flex box).
- 2026-11-26: Testing: E2E against a development build, 4 workers, 60 s per test – random timeouts came from machine load.
- 2026-11-26: UI: paragraphs in a card grow (daisyUI) – `grow-0` in flex columns.
- 2026-11-26: Plugins and commands + UI: plugin services with `forPlugin` for registrations; `TwProgress`; no `disabled` binding on links (renders `disabled="false"`).
- 2026-11-26: Plugins and commands: navigating from `activate` (first-run only); Testing: returning-user storage state for E2E.
- 2026-11-26: Plugins and commands: a plugin offers a UI piece to others as a service (tuner panel).
- 2026-11-25: Plugins and commands + UI: help commands (`category: 'help'`), `persisted` in the plugin API, first-render state read in `activate`; `TwCheckCard`.
- 2026-11-23: Plugins and commands + Testing + UI: MIDI through `input.midi`, `TwPianoKeyboard`, first component test.

- 2026-11-23: Plugins and commands: chord recognition through the `analysis` service (chroma + tracker).

- 2026-11-23: Plugins and commands: timing is judged against the measured latency from the `input` service.

- 2026-11-23: Plugins and commands: tours as data through the `tours` service; service views get the plugin's tracker so registrations through services are withdrawn too.

- 2026-11-23: UI and styling: `TwRange` (slider) – needed for the metronome tempo.

- 2026-11-22: UI and styling: nothing may jump when something appears – reserve room or use one fixed slot; the user saw the tuner's controls move.

- 2026-11-22: Testing: recorded samples are checked in the browser against their tuning table; a weak-fundamental fixture guards the pitch detector against octave errors.

- 2026-11-22: UI and styling: material colours (wood, metal, bone) for drawings live in the theme CSS – drawn headstocks for the tuner.

- 2026-11-22: Testing: harness for real recordings (`test/fixtures/recordings/`, file name gives note and cents) and shared WAV helpers.

- 2026-11-22: Plugins and commands: per-plugin service views (`forPlugin`) enforce `audio-input`; microphone channel choice.

- 2026-11-21: UI and styling: classes per prop come from maps (`TYPES`, `VARIANTS`, `SIZES` …), looked up instead of picked with ternaries; few-look props are string unions (`TwMenu` `direction`) – the user wants as few ifs and elses as possible.

- 2026-11-21: Project conventions: translations next to each `en.json`, every part registers its own, the `languages` plugin only picks the language; UI and styling: `TwToggle` (TwInput checkbox) – user asked that the core not know the plugins and for a switchable tuner scale.

- 2026-11-21: Plugins and commands + Testing: app state for plugins as a service (`settings`); a generated WAV as fake microphone in browser tests – first visible P1 feature, the tuner.

- 2026-11-21: Plugins and commands + Testing: pitch through the `analysis` service; audio-thread code allocates nothing and is measured against the render quantum (YIN needed an FFT); generated signal fixtures and fake audio contexts in tests.

- 2026-11-21: Plugins and commands: microphone through the `input` service – acquire in the click handler, analysers only, dispose when done, `input.*` error codes.

- 2026-11-21: Plugins and commands: section Audio – one context from the service, resume in the click handler, connect to master, schedule on the transport's audio clock.

- 2026-11-21: Plugins and commands: services register themselves (`ctx.services`, `ServiceMap` by declaration merging, ADR-003); the plugin API knows no service – the user wants the API core to change rarely.

- 2026-11-21: Plugins and commands: manifest field `package` and package switch – first P1 task.

- 2026-11-21: UI and styling: the logo is one generated file, `src/shell/logo.svg` (favicon + inlined header logo with theme variables) – the user wanted the logo in an SVG file.

- 2026-11-20: UI and styling: Storybook for the `Tw*` library (stories next to the components, theme toolbar, guard test); `TwRadio` builds on `TwInput` with `type="radio"`, raw `<input>` only in `TwInput` – request from the user.

- 2026-11-20: UI and styling: `TwButton` got `variant="bare"`; `TwCardButton`, `TwMenuItem` and the `TwInfoTip` trigger build on it, raw `<button>` only in `TwButton`/`TwDialog` (guard test); home tiles with a route are links – question from the user whether `TwCardButton` should use `TwButton`.

- 2026-11-20: UI and styling: TwKbd renamed to TwShortcut, new base TwRadio (used by TwChoiceCard); the guard test now checks every base class (btn, input, radio, select, kbd) – user asked for clearer names and a radio base.

- 2026-11-20: UI and styling: library components build on each other – every btn is a TwButton (TwIconButton, TwSegmentedControl), guarded by a test – user asked that UI components use each other.

- 2026-11-20: CLAUDE.md/CONTRIBUTING: licences and credits – LICENSE, NOTICE, docs/wiki/credits-and-legal.md, hand-written THIRD-PARTY-NOTICES.md only for plugins that bundle libraries – user asked for a simple licence setup.

- 2026-11-20: Project conventions: pre-commit hook (husky + lint-staged) activated and extended to scripts/ and root configs; warning not to run lint-staged before the first commit – it reset partially staged files while testing.

- 2026-11-20: Principles: separation of concerns, always – bootstrap only wires; plugin manager, settings and project set themselves up; UI command runner in commands – user pointed out plugin loading in startApp.

- 2026-11-20: UI and styling: logo with treble clef (Bravura, OFL) and note heads on the E line, all generated from one script into src/shell/logoShape.ts + favicon – user asked for clef and note heads.

- 2026-11-19: Project conventions: package by feature instead of by layer (ADR-002) – folder table, shared rules, boundary test; all file references updated – user asked for package by feature.

- 2026-11-19: UI and styling: `TwSelect` (native dropdown) for growing lists, `TwSegmentedControl` only for 2–4 fixed options. Plugins and commands: `registerHeaderItem`, header controls from `lg` up plus a settings section – user wanted the language picker in the main navigation as a dropdown.

- 2026-11-19: UI and styling: pointer cursor rule, logo generated from Fredoka (`scripts/build-logo.mjs`; opentype.js gives NaN coordinates when paths are built with an offset, so the script translates instead). Plugins and commands: settings sections need `defineAsyncComponent`. Project conventions: `languages` plugin is live, translation keys checked by a test – user missed the language switch, the hand cursor and a nicer logo.

- 2026-11-15: Project conventions: all Markdown files are English; plugins and commands: every home tile from a plugin (`glossary`, placeholders in `src/plugins/builtin/planned/`), core vs. community plugins – after the user asked for it.

- 2026-11-15: UI and styling: `TwCardButton` takes icon, title, description, meta, accent and muted as props instead of a slot; domain text stays in the app component – user pointed out that a card button should not receive free content.

- 2026-11-15: Project conventions: barrel files only at public boundaries (`src/shared/ui/index.ts`, `src/plugin-api.ts`); plugins import only `@/plugin-api` and `@/shared/ui`, views get `ctx` as a prop; import boundaries enforced by `test/unit/boundaries.test.ts` – after the user asked about barrel files.

- 2026-11-15: Vue components: "VueUse first" with a table of helpers; listeners, timers, theme, hover and cleanup moved to VueUse – user asked to use VueUse wherever possible.

- 2026-11-15: UI and styling: clickable cards use `TwCardButton`; `TwCard` lost `as="button"` and `interactive` – a `<div>` inside a `<button>` is invalid HTML and `as: string` was not type-safe (question from the user).

- 2026-11-15: UI and styling: no raw controls or daisyUI classes outside `src/shared/ui/`, guarded by a test; library grew by TwAlert, TwChoiceCard, TwInput, TwMenu/TwMenuItem, TwDock, TwInfoTip, TwKbd – after the user found buttons that bypassed the library.

- 2026-11-14: Wiki created: conventions, principles, plugins and commands, Vue components and reactivity, UI and styling (daisyUI 5 + `Tw*` library), accessibility, testing. Based on the official Vue docs, and the installed skills (`vue-best-practices`, `vue-pinia-best-practices`, `vue-testing-best-practices`, `accessibility`, `web-design-guidelines`), after splitting the shell into small components and moving plugins to their own page.
