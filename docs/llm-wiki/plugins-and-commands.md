---
title: Plugins and commands
sources: [src/plugin-api.ts, src/plugin-host/host.ts, src/plugin-host/context.ts, plugins/example/src/index.ts, src/settings/settingsCommands.ts, docs/adr/001-core-vs-plugin.md, docs/adr/003-service-registry.md, src/plugin-host/serviceRegistry.ts, src/audio/startAudio.ts, src/input/startInput.ts, src/analysis/startAnalysis.ts, src/plugins/builtin/tuner/index.ts]
updated: 2026-12-25
---

# Plugins and commands

## Start a plugin

1. A plugin of the app: copy the folder of a small built-in plugin (e.g. `src/plugins/builtin/faq/`) to `src/plugins/builtin/<id>/`. A plugin package: copy `plugins/example/` to `plugins/<id>/` (plugins/README.md).
2. Import only from `@/plugin-api` (`Plugin`, `PluginContext`, `API_VERSION`, `AppError` …) and `@/shared/ui`. Set the manifest: `id`, `name` and `description` as i18n keys, `version` (semver), `apiVersion: API_VERSION`, `builtin: true` for shipped plugins.
3. Register it in `src/plugins/index.ts`.

## Rules

- Register everything through `ctx`: commands, routes, home tiles, glossary terms, messages. The host disposes all of it when the plugin is switched off or fails, so never keep your own global listeners without a `Disposable`.
- Routes start with `/<plugin-id>` (`ctx.ui.registerRoute` refuses others). Load the view lazily and hand it the context: `component: () => import('./MyView.vue'), props: { ctx }`.
- Change the project only through commands with `undoable: true`. The snapshot transaction makes undo work without extra code.
- Keep plugin state in `ctx.storage` (its own key space), not in `localStorage`. What it keeps that names a recording (a copy of a song, say) keeps that recording from being cleared; so data kept per song is deleted with the song – clear the keys of songs that are gone at the start (`prune` in `src/plugins/builtin/snapshots/snapshots.ts`).
- Texts: `ctx.i18n.registerMessages('en', en)` with keys below the plugin id (`src/plugins/builtin/glossary/i18n/en.json`). Error texts of a plugin go below `errors.<plugin-id>`.
- A settings section: `ctx.ui.registerSettingsSection({ id, component, props, order })`; the component renders its own `fieldset`/`legend`. Load it with `defineAsyncComponent(() => import(…))` – unlike a route, a bare `() => import()` is not loaded there (`src/plugins/builtin/languages/index.ts`).
- A header control: `ctx.ui.registerHeaderItem({ id, component, props, order })`, same shape and the same `defineAsyncComponent` rule. Keep it compact (`size: 'sm'`). It shows only from `lg` up, because the header has no room below; so every header control also needs a settings section for phones and tablets (the language picker has both).
- A corner item: `ctx.ui.registerCornerItem({ id, component, props, order })`, same shape and rule; bottom right on every page, in the dock on phones; the shell keeps its place free (80 px, phones 64 px) (Taktilo, `src/plugins/builtin/avatar-guide/index.ts`). Keep it small, and register it only while it is wanted, so its code loads only then.
- Context for help: `ctx.ui.page()` is the open page (path and owning plugin, reactive); `ctx.ui.onToast(listener)` sees every toast, errors included; `ctx.services.get('tours').forPage(path)` lists the page's tour and the guides starting there. Use them to help on request, never to pop up uninvited.
- `ctx.help.search(question, limit)` is the help search without AI (FAQ, glossary, guides, tours, commands; translated, best first) – e.g. the AI assistant's sources.
- The big card on top of the home page ("Start here", "Continue"): `ctx.ui.registerHomeStart({ id, order, offer })`. `offer` returns the next thing to do or nothing; with `since` (ISO date) the latest one wins, without it the lowest `order` (`src/home/homeStarts.ts`).
- A home tile waits behind "More" in simple mode unless it says `main: true` – kept for the few things most people come for. One tile per page: a plugin that only opens songs has none, the library's button is its door.
- Every home tile comes from a plugin. A planned feature may show a `comingSoon` tile from a placeholder plugin with the final id; none is left.
- Core plugins set `builtin: true` (badge "Core plugin"); plugins from others are community plugins.
- Instrument packages (Riffwerk, Taktwerk …) are groups of plugins: set `package: 'riffwerk'` in the manifest (ids in `src/plugin-host/packages.ts`, names under `plugins.packages.<id>` in `en.json`). No package = for everyone. The plugins page groups by package; `plugins.setPackageEnabled` switches every plugin of a package, so the list of switched-off plugins in the settings stays the only state.

## Commands

```ts
ctx.commands.register({
  id: 'tuner.open',            // area.verb, starts with the plugin id
  title: 'tuner.open',         // i18n key, shown in the palette and the undo history
  category: 'app',             // palette group
  keybinding: 'Mod+T',         // optional; Mod = Cmd on macOS, Ctrl elsewhere
  palette: true,               // false for commands that need parameters
  undoable: false,             // true when it changes the project
  when: () => true,            // availability
  run: (params) => { … },
});
```

- Validate parameters at the top of `run` and throw `AppError` with a code (`src/settings/settingsCommands.ts`).
- Commands with required parameters set `palette: false`.
- UI code runs commands through `useServices().run(id, params)`, which also shows the error toast.

## Audio

- Use the one context of the app: `const audio = ctx.services.get('audio')`, `audio.engine.context`. Never create your own `AudioContext`.
- Call `await audio.engine.resume()` inside the click handler that starts sound or the microphone: iPad Safari only starts audio from a user gesture (the app also resumes once on the first gesture).
- Connect everything audible to `audio.engine.master`, never straight to `destination`.
- Microphone: `const { input } = ctx.services.get('input')`, then in the click handler `await audio.engine.resume()` and `const mic = await input.acquire({ deviceId, channel })` (channel `'mix'` or 0-based input of a USB interface; browsers often give at most 2); connect `mic.source` to analysers only (never to `master`) and call `mic.dispose()` when done – the microphone closes when the last user releases it. Errors arrive as `AppError` with `input.denied`, `input.noDevice`, `input.busy`, `input.unsupported`; show them with the error text. Declare `permissions: ['audio-input']` in the manifest.
- Pitch: `const { pitch, createPitchTracker } = ctx.services.get('analysis')`; `await pitch.listen(mic.source, (estimate) => tracker.push(estimate))` gives about 23 raw estimates a second; listeners of the same source share one worklet. Smooth with your own `createPitchTracker()` and dispose the subscription when done.
- Chords: `await analysis.chroma.listen(mic.source, (frame) => tracker.push(analysis.recognizeChord(frame.chroma)))` with `const tracker = analysis.createChordTracker()`; names via `theory.chordName(chord)`. Major and minor triads for now.
- Onsets: `await analysis.onsets.listen(mic.source, (onset) => …)` – every note, strum or hit as it starts, `onset.time` on the audio clock (s, ADR-005), about 20 ms after it sounded; `onset.strength` says roughly how hard, `onset.centroid` (Hz) where its energy sits – low for a kick, high for cymbals.
- Pitch estimates and chromas carry `time` too: the audio clock at the end of the window they looked at; `analysis.windows` gives the window sizes (samples), so a frame can be placed after an onset (`play-guitar`).
- Play-along adapters (`ctx.services.get('playAlong').registerAdapter`): report on the page clock with the delay taken off (ADR-005); `anyOctaveOn: ['easy']` lets a detection by ear count a note in any octave at those difficulties. Drum adapters report `{ kind: 'hit', drum }`; the drums and the General MIDI map come from the service (`playAlong.drums`, `playAlong.drumOf`), never a copy. An adapter that hears pitch all the time may also `trace` it (`start(report, { trace })`): the view draws the line. Adapters for one voice by microphone and for MIDI instruments come from the service (`playAlong.microphone(ctx, { id, title, lanes, lowest, highest, anyOctaveOn })`, `playAlong.midi(ctx, { id, title, lanes })`): an adapter plugin describes its input, it does not copy one. It passes its own `ctx`: a service that uses the microphone or MIDI for another plugin does it with that plugin's context, so the permission asked for in its manifest applies – the service's own plugin never asked. An adapter that can share its input with other players says so (`input: 'microphone' | 'midi'`) and honours `start(report, { source })` – a microphone channel or a MIDI device – so two players in the band mode never hear each other. A song that is not in the library – a lesson's – opens with `playAlong.open({ id, title, project, wait, back })`; `onResult` tells how it went (`fair`: a run whose points compare).
- Audio-thread code (worklets) allocates nothing per block and stays well below the ~2.7 ms of a render quantum: measure it (the YIN difference function needed an FFT, `src/analysis/pitch.ts`). Load worklets with `?worker&url`, so Vite bundles their imports.
- A worklet input without a sounding source has no channels (`inputs[0][0]` undefined), and the browser may skip blocks: count that as silence, and time results from `currentFrame` of the block they come in, never by counting samples from the start (`src/analysis/onsetProcessor.worklet.ts`).
- MIDI: `const { midi } = ctx.services.get('input')`; `midi.supported()` is false in Safari/iPad – offer `TwPianoKeyboard` there; `await midi.connect()` from a click, then `midi.onNote((n) => …)`. Declare `permissions: ['midi']`.
- Timing: judge a player's timing against `ctx.services.get('input').latency.ms()` (round trip speaker → microphone in ms, null until measured); `latency.measure()` measures it from a click handler.
- Schedule musical events on the audio clock with `audio.transport.beat.on(({ time }) => …)`, not with timers: the transport announces every beat ahead with its exact time (`src/audio/transport.ts`).
- The open project saves itself as it changes (`src/project/projectSession.ts`): change it through commands and it is kept – nothing else to call. A long gesture (a drag) is one command at its end, else every step is an undo step.
- Studio audio ([ADR-007](../adr/007-studio-audio.md)): an effect or instrument builds its nodes in the `BaseAudioContext` it is given, never in `audio.engine.context` – export renders the same chain offline. Clip starts are rounded to the sample frame; else chunks click at their seams.
- An effect or instrument that takes time to load says when it is there (`ready`: awaited before playing and exporting), keeps what does not fit knobs as text in the song (`state`), and names a command that opens its window (`settings`). Its live instance comes from `player.made(trackId, insertId)`; example: `plugins/wam-host`.
- A plugin that makes notes sets `made` on its clips (`by`: its id, `how`: what it needs to play them again). It replaces only clips that still have it: editing the notes takes it away, and then they are the user's (`layClips`, `src/project/layClips.ts`).
- New data in the project that lies at ticks (`Project` in `src/project/types.ts`) must move with the bars: add it to `cutAt`, `extract`, `remap` and `place` in `src/project/timeEdit.ts`, with a test that moves, copies and removes bars.
- What sounds in a song is scheduled from `audio.song.stretches(from, to)` (`src/audio/songTransport.ts`), which already knows the loop; on `changed` drop what is scheduled and begin anew. Nobody works out loops or tempo on their own.
- A gain that starts at 0 for a source (a fade-in) also gets `gain.value = 0` right away: an event at the very first frame may take hold one frame late, and that frame sounds at full level – a click.
- The microphone's node is shared by everyone who opened it: disconnect your own node from it (`source.disconnect(node)`), never `source.disconnect()` – that silences the others. Record with `input.tap`.
- A command changes arrays of the project in place (`push`, `splice`), never `list = list.filter(…)`: on a reactive array that returns Vue's proxies, and undo cannot clone them (`DataCloneError`).
- An effect (`ctx.services.get('effects').register`) builds in the context `create` is given, from `input` to `output`; one that needs a worklet loads it in `prepare` (an export awaits it) and lets the sound pass until then; one that rings on says how long in `tail`. Give a worklet its first knobs as `processorOptions`: a message may come after the first blocks. An optional input (a sidechain key) cannot tell “nothing connected” from “its source is over” – both have no channels; `Channels` leads endless silence into every driven key.
- An instrument (`ctx.services.get('instruments').register`) builds every node in the context `create` is given and sounds only into `out`: the same instance type plays live and in the export.
- A command a slider or a drag calls many times gives a `merge` key (`track.set:<id>:volumeDb`): steps with the same key within 2 s are one undo step.
- Before a plugin registers a glossary term, search the glossary for it: terms are shared, and an id used twice replaces the other plugin's.
- Audio files go through the audio store (`src/audio/store/audioStore.ts`), never to OPFS directly: it writes while recording and deletes after a week what no project mentions by its `sourceId` – so a source must be in the project, else it goes.
- Plugin packages from outside ([ADR-006](../adr/006-plugin-packages.md)) are one ES module that keeps its imports of `vue`, `vue-i18n`, `vue-router`, `@/plugin-api` and `@/shared/ui` – the app points them at its own modules when it loads the package. Everything a package may use from the app is what those export: a change there is a change of `API_VERSION`.

## Extending the plugin API

The plugin API knows no service ([ADR-003](../adr/003-service-registry.md)). Services (theory, audio, input, analysis …) register themselves, so a new service never changes `src/plugin-api.ts`:
- Use: `const theory = ctx.services.get('theory')`; a service from another plugin needs that plugin in `dependsOn`.
- Offer from a core feature: a `start<Feature>()` that calls `provideService(id, impl)` (`src/theory/startTheory.ts`), wired in `src/app/startApp.ts`. Offer from a plugin: `ctx.services.provide(id, impl)` – withdrawn when the plugin is switched off.
- Types: the provider adds `declare module '@/plugin-api' { interface ServiceMap { <id>: <Type> } }` next to its code. Plugins reach types through the map (`ServiceMap['theory']`), never by importing the feature.
- App state a plugin may read comes as a service too: `ctx.services.get('settings').mode()` (simple/pro, reactive). Changes still go through commands.
- A tour for your page: `ctx.services.get('tours').register({ id: '<plugin>.intro', route: '/<plugin>', steps: [{ target: '[data-tour="…"]', title, text }] })` – texts are i18n keys, targets are `data-tour` attributes on your elements. It starts by itself on the first visit, "?" starts it again, and it is withdrawn with your plugin (`src/plugins/builtin/tuner/tunerTour.ts`).
- Help for your plugin: `ctx.help.registerFaq({ id: '<plugin>.<id>', question, answer })` for the FAQ, and
  `ctx.help.registerGuide({ id, title, steps: [{ route: '/<page>', target: '[data-tour="…"]', title, text }] })` for a
  how-to – a named tour that never starts by itself; the help lists it and its steps may lead across pages. Both
  feed the help search (`src/plugins/builtin/library/index.ts`).
- A file format is a plugin too: `ctx.services.get('formats').register({ id, name, extensions, read, write? })`; `read` returns a `Project` built with `newProject`/`newTrack` of the same service, and the service checks it before anyone uses it (`src/formats/formats.ts`). Two formats sharing an extension (`.txt`: text tab, UltraStar): the pickier one adds `recognizes(file)` – it is asked first, by the content, and passed over when it says no.
- A plugin's service can take registrations from other plugins (content, exercise types): provide it with `ctx.services.provide(id, impl, { forPlugin: (plugin, track) => … })` and wrap each registration in `track(…)`, so it goes away with the plugin that made it (`src/plugins/builtin/learn-path/learnPathService.ts`).
- A plugin can offer a piece of its UI to others as a service: a component bound to its own context (`src/plugins/builtin/tuner/tunerService.ts`, used by the assistant's tuning step). The user handles `service.missing` (the provider may be switched off) instead of importing the other plugin.
- Navigate from `activate` only for a first-run moment (the assistant): `ctx.ui.navigate` waits for the first page, and the plugin must remember that it did it, so it never pushes itself again.
- A command with `category: 'help'` shows as a button in the help dialog ("?"), e.g. `onboarding.start` – the dialog does not know the plugin.
- Plugin choices that survive a reload: `persisted(ctx.storage, key, fallback, normalize?)` from `@/plugin-api` gives a ref that loads once and saves every change. Something the first render needs (e.g. whether a home tile shows) is read with `await ctx.storage.get(...)` in `activate`, so it does not pop in later (`src/plugins/builtin/onboarding/index.ts`).
- A service can give each plugin its own view: `provideService(id, impl, { forPlugin: (manifest, track) => … })`; `ctx.services.get` passes the plugin's manifest and its tracker – registrations wrapped in `track(…)` are withdrawn when the plugin is switched off (`src/tours/startTours.ts`). `input` uses it to refuse the microphone to plugins without `permissions: ['audio-input']` (`src/input/startInput.ts`).
- New groups in `PluginContext` only for new kinds of extension points of the app shell (like `ui`), not for services. A type a plugin needs for such an extension point is exported from `src/plugin-api.ts`; nothing else is public. A breaking change raises `API_VERSION`, and the host refuses plugins built for a newer version (`src/plugin-host/host.ts`).
