# Tonwerk – Master plan

> **Name:** Tonwerk (checked 2026-11-14: no music app, company or GitHub organisation of that name found.
> Before a release, run an official trademark search at DPMA/EUIPO and check the domain.)
> **Goal:** One music program for everything, in the browser – guitar, bass, drums, rhythm,
> piano/keyboard, MIDI, notation, recording and mixing. Simple enough that people without any
> musical experience play their first chord or beat within five minutes, and deep enough that
> advanced users record, mix and notate in it.
>
> **Status:** 2026-11-28 · P3 (tab player) done, next: builds and releases (7.12) · keep the [Status](#status) section up to date.

---

## 1. Vision in one sentence

One app from one codebase – in the browser, installed as a PWA, as a desktop app (Windows, macOS, Linux) and as a
native app (iPad, iPhone, Android), see 7.11 – that combines a
**DAW** (SoundCraft/Cakewalk/BandLab/LMMS), a **tab and chord player** (Songsterr/Ultimate Guitar),
**notation** (MuseScore/TuxGuitar), a **tuner** (GuitarTuna), **learning** (Tabs for iPad) and a
**play-along mode with a real instrument** in one interface – with a small core and everything else
as a plugin.

### The -werk family (instrument packages)

Tonwerk is the program. Every instrument gets a **package**: a group of plugins under its own name.
A package can be switched on and off as a whole. Someone who only plays drums sees no guitar tiles.

| Package | Instrument | Plugins (see 5.2) |
|---|---|---|
| **Riffwerk** | Guitar, bass, ukulele | `tuner`, `tab-player`, `fretboard`, `chord-sheets`, `chord-library`, `play-guitar`, `play-bass`, `chord-trainer`, guitar lessons, amp sim |
| **Taktwerk** | Drums, percussion, rhythm | `beat-maker`, drum kits, rhythm trainer (clap/tap in time), e-drum play-along (`play-drums`), drum lessons, drum notation |
| **Tastenwerk** | Piano, keyboard, synths | On-screen keyboard, play-along with falling notes (`play-keys`), note-learning game, chord/scale trainer for keys, piano lessons, `instruments-basic` |
| **Notenwerk** | Reading and writing notation | `notation-editor` (visual), `notation-text` (notation as code: TonScript, ABC, alphaTex, LilyPond import), sight-reading trainer, ear training, print/PDF |
| **Codewerk** | Programming music | Live coding with a pattern language, script API `tw`, generators, REPL, example library |
| **Studiowerk** | Recording, mixing, producing | `studio`, `mixer`, `fx-basic`, `piano-roll`, `export-audio`, `loops`, `templates` |
| **Stimmwerk** | Voice | Voice tuner, pitch trainer, karaoke (`play-vocals`) |

Shared by all packages: `onboarding`, `metronome-ui`, `play-along`, `learn-path`, `lessons`
(learning frameworks; the packages provide the content), formats, library and `glossary`.

Technically, the plugin manifest gets a `package` field (e.g. `'riffwerk'`). The plugins page groups
plugins by package. The wizard asks "Which instrument do you play?" and switches on the matching
packages. Built in P1 together with the first Riffwerk plugin (`tuner`).

### Core plugins and community plugins

- **Core plugins** ship with Tonwerk (`builtin: true` in the manifest, badge "Core plugin").
- **Community plugins** come from others (later through a plugin portal, badge "Community plugin").
- **Every tile on the home page comes from a plugin.** Features that are planned but not built yet
  are placeholder core plugins with the final plugin id (`src/plugins/builtin/planned/`), so they appear on
  the plugins page and can be switched off. The glossary is its own core plugin with a page and a tile.

## 2. Role models and what we take from them

We rebuild **ideas and workflows**, **no code, no graphics, no names, no content** of other products.
Exception: SoundCraft is MIT/Apache-2.0 – algorithms and architecture ideas may be reused (with
attribution in `NOTICE` and `docs/wiki/credits-and-legal.md`).

| Role model | What we take | Where in the plan |
|---|---|---|
| **SoundCraft** (storytold/soundcraft, Rust/egui) | Layering (model → mix → engine → UI, UI replaceable), **everything is a command with an id and JSON parameters** (menu, keyboard, CLI, MCP), undo for everything, edit/mix windows, plugins (EQ, compressor, reverb, delay, chorus, synth, drum synth, sampler), YIN pitch detection, audio to MIDI, bounce with LUFS, autosave with recovery, "errors are values, never a crash" | Core, P6, P10 |
| **Cakewalk** | Pro DAW: tracks, clips, automation, buses, sends | P6 (pro mode) |
| **Ardour** (open source, GPL-2 – ideas only) | Pro DAW depth: playlists/takes and comping, range editing, routing matrix with sidechain, VCAs and monitor section, snapshots, tempo ramps, time stretching and transient slicing, loudness-normalised export, deep MIDI, clip launcher (Cue page), plugin hosting | P6, P7, P8 (7.6) |
| **Logic Pro** (ideas only) | Only what the plan lacks, each with a simple and a pro face: session players (drums, bass, keys) that follow a chord track, smart tempo, pitch correction per note, smart controls (a few big knobs over many parameters), MIDI effects, folder tracks, freeze, a mastering assistant. Already planned, so not taken twice: Live Loops → `clip-launcher`, step sequencer → `beat-maker`, stem splitter → `stem-split`, swipe comping → `takes`, arrangement markers → range editing | P6, P7 (7.6, 7.7) |
| **BandLab** | Very simple multitrack recording, loop library, templates, "start a song in 30 s" | P6, P7 |
| **Audacity** (GPL-3 – ideas only) | Open one recording, mark a spot in the waveform, cut, fade, clean, save – nothing else in sight; its projects open here | after P8 |
| **LMMS** | Pattern/beat editor (step sequencer), piano roll, song editor, built-in synths | P7 |
| **MuseScore Studio 4** (GPL-3 – ideas only) | Engraving, score, playback, MusicXML; its files open here and can be saved for it | P8, P9 |
| **MuseSounds** (closed – ideas only) | Playback that reads the score: strings, brass, winds, choir and guitars that play legato, staccato, pizzicato and dynamics as written, not each note by itself | P8, P9 |
| **TuxGuitar** | Tab editor, multitrack tabs, GP import | P3, P9 |
| **Songsterr** | Interactive tab player: show/hide tracks, solo/mute, tempo, loop, cursor follows | P3 |
| **Ultimate Guitar** | Chord sheets, transposing, capo, autoscroll, chord diagrams, simplifying | P4 |
| **Tabs for iPad** | Touch first, landscape, autoscroll, Bluetooth foot pedal, setlists, offline | P4, P12 |
| **GuitarTuna** | Tuner with automatic string detection, alternate tunings, needle and large display | P1 |
| **Guitar Hero-like** | Own game design: note highway, but with a **real instrument** (guitar, bass, drums, piano) | P5 |
| **SingStar-like** | Karaoke: pitch line while singing, scrolling lyrics, duet | P5 |
| **Duolingo-like** | Learning game: short units, streak, XP, play a real song yourself at the end | P2, P5 |
| **Yousician-like** | Guided learning with the real instrument: a structured curriculum with skill paths, real-time feedback per note (right/wrong, early/late), song arrangements in several difficulty levels, daily workouts, weekly challenges, progress overview | P2, P5 (7.5c) |

### Legal guard rails (binding)

- **No scraping** of Songsterr, Ultimate Guitar or similar. Their content is protected by copyright
  and their terms forbid automated access. Instead:
  - Import of files the user owns (GP, MusicXML, MIDI, ChordPro, text tabs …).
  - Pasting from the clipboard (text tabs/chord sheets) – the user is responsible for the source.
  - **Source plugins** for freely licensed libraries (public domain, Creative Commons), e.g. Mutopia,
    public-domain folk songs, an own community library.
  - Practice songs that ship with the app are our own compositions or in the public domain.
- Chord diagrams are **computed from music theory**, not copied from other databases.
- No logos, names or UI graphics of other products. The README says "inspired by – not affiliated with".
- No lyrics of copyrighted songs ship with the app.

## 3. Tech stack

A modern, light web stack the owner already knows well.

| Area | Choice | Reason |
|---|---|---|
| Framework | **Vue 3.5** + `<script setup>` + **TypeScript 6** | small, fast, typed components |
| Build | **Vite 8** | fast dev server and build |
| Styling | **Tailwind CSS 4** (`@tailwindcss/vite`) | utility CSS, consistent design |
| UI components | **daisyUI 5** (CSS only, since 2020, maintained) + own small `Tw*` components in `src/shared/ui/` | light; Tonwerk builds music controls (knobs, faders, fretboard, keyboard) itself anyway |
| Rules for agents | **LLM wiki** `docs/llm-wiki/` + skill `llm-wiki`; installed skills `vue-best-practices`, `vue-pinia-best-practices`, `vue-router-best-practices`, `vue-testing-best-practices`, `accessibility`, `web-design-guidelines` | clean code, KISS, DRY, YAGNI, SOLID, small components |
| State | **Pinia** | one store per domain |
| Routing | **vue-router** | areas: home, plugins, settings, plus plugin routes |
| Utilities | **@vueuse/core** – used wherever it fits | tested helpers instead of hand-written listeners and timers |
| i18n | **vue-i18n**, **English first**: core and plugins ship English only | more languages through the `languages` plugin |
| Lint/format | **oxlint** + **oxfmt**, **husky** + **lint-staged** | fast linting and formatting, checked before every commit |
| Tests | **Vitest** (unit), **Playwright** (E2E, fake microphone via `--use-file-for-fake-audio-capture`) | |
| Audio | **Web Audio API** + **AudioWorklet**, transport and scheduling of our own (ADR-007; no Tone.js) | low latency in the browser |
| Tabs/notation | **alphaTab** (MPL-2.0) | renders tab + notation, reads GP3–7, GPX, MusicXML, CapXML, alphaTex, plays via SoundFont |
| Waveform | an own canvas renderer over stored peaks (ADR-007) | clips in the studio |
| Storage | **IndexedDB** (Dexie) for projects/library, **OPFS** for audio data | offline, large |
| Audio decoding | `decodeAudioData`, WebCodecs; plugin **ffmpeg.wasm** for exotic formats | |
| ML (later) | **onnxruntime-web** / TF.js: Basic Pitch (audio → notes, Apache-2.0), Spleeter (stem separation) | |
| PWA | **vite-plugin-pwa** | install from the browser (desktop, Android, iPad), offline, update prompt |
| Desktop + native apps (P12) | **Tauri 2** | one build for Windows, macOS, Linux, iOS and Android from the same code: small apps, native file dialogs and file types, native MIDI, better audio latency, auto-update (7.11) |
| Local AI (P11) | Ollama / LM Studio (local), optionally cloud | AI assistant: create songs, beats and notation, explanations |
| Remote control (P10) | REST + **MCP server** through a bridge, as in SoundCraft | agents control the app |
| Code editor (P9/P10) | **CodeMirror 6** (MIT) | notation as text, live coding, scripts |

Node: `^20.19.0 || >=22.12.0`. Licence: Apache-2.0.

## 4. Audience and UX principles

1. **Two modes:** *Simple* (default) and *Pro*. Simple hides jargon, mixer details, automation etc.
   Switch any time in the settings and at the top right.
2. **Home page with large tiles**, all from plugins: *Tune* · *Learn* · *Play a song* · *Chords* ·
   *Play along* · *Make music* · *Glossary* … The tiles come from the enabled packages, so a drummer
   sees different tiles than a guitarist.
3. **No jargon without an explanation:** a "What's this?" tooltip on every technical word (glossary).
4. **Touch first:** at least 44 px tap targets, landscape layout for the iPad, gestures (pinch zoom,
   swipe), Bluetooth page turners as keyboard events.
5. **Immediate feedback:** green/red, sounds, progress bars. Friendly error messages, never a stack trace.
6. **Command palette** (<kbd>Ctrl</kbd>+<kbd>K</kbd> / <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd>) in pro mode.
7. **Dark/light** and large text as options. Accessible (keyboard, ARIA, colour-blind palette).
8. **Navigation:** Home · Plugins · Settings. Plugins have **their own menu entry** (`/plugins`), not
   inside the settings. In the header from `sm` up, as a dock at the bottom on phones.

## 5. Architecture: core vs. plugins

Basic rule: **the core provides infrastructure, the data model and services. Every feature a user
sees and could do without is a plugin.** Shipped plugins are *core plugins* and use exactly the same
API as community plugins (`@/plugin-api`).

### 5.1 What belongs in the core

The core is organised **by feature, not by layer**: each core feature is one folder in `src/` with
everything it needs (view, components, logic, store, commands, repository). Generic code without a
feature of its own lives in `src/shared/` (errors, events, i18n, the database tables, the `Tw*` UI
library). Details and import rules: `docs/llm-wiki/project-conventions.md`.

| Core feature (folder in `src/`) | Job |
|---|---|
| `project/` | Data model: project, song, tracks, clips, note/tab events, tempo and meter map, key, tuning, markers. Versioned JSON schema + migrations. |
| `commands/` | Command registry (id, title, JSON parameters, `when` condition), execution, **undo/redo** (copy-on-write snapshots or patches), shortcuts. Everything the UI does goes through it. |
| `audio/` | One `AudioContext`, transport (play/stop/loop/tempo/position), master bus, track channels (gain/pan/mute/solo), effect chain as a slot API, metronome click, latency measurement. |
| `input/` | Audio input: device list, permission request, `getUserMedia` with `echoCancellation`/`noiseSuppression`/`autoGainControl` **switched off**, level meter, latency calibration. Web MIDI input where available. |
| `analysis/` | Shared analysis worklets: pitch (YIN/MPM), onset, chroma (for chords). Several plugins (tuner, play-along, learning) share **one** analysis stream. |
| `theory/` | Music theory: notes, intervals, scales, chords (names ↔ notes), fretboard maths, tunings, transposing, chord diagram generator. Pure functions, easy to test. |
| `formats/` | **Format registry** (only the registry + detection by extension/magic bytes). The parsers are plugins. |
| `shared/storage` + repositories in their features | IndexedDB/OPFS, library, autosave + recovery, export/import of the own format `.tonwerk` (ZIP: `project.json` + audio). |
| `plugin-host/` | Plugin host: loading, manifest checks, permissions, enabling/disabling, error isolation. Public API in `src/plugin-api.ts`. |
| `app/`, `shell/`, `home/`, `settings/`, `palette/`, `toast/`, `glossary/` | App shell, layout, home page, settings, command palette, toasts, dialogs, theme, i18n, simple/pro mode, glossary registry, **tour/wizard framework** (steps, coach marks). |

### 5.2 What is a plugin (core plugins)

| Plugin id | Content | Phase |
|---|---|---|
| `glossary` | Basic music terms, glossary page with search, home tile; other plugins add terms | P0 ✅ |
| `tuner` | Tuner | P1 ✅ |
| `onboarding` | First-run wizard + tour content | P2 ✅ |
| `metronome-ui` | Metronome panel (the click itself is core) | P2 ✅ |
| `tab-player` | alphaTab view, track list, solo/mute/hide, tempo, loop | P3 ✅ |
| `format-guitarpro` | GP3/GP4/GP5/GPX/GP7-8 import (alphaTab), GP7 export | P3 ✅ |
| `format-musicxml` | MusicXML `.musicxml`/`.xml`/`.mxl` import/export | P3 ✅ |
| `format-midi` | Standard MIDI File `.mid`/`.midi` import/export | P3 ✅ |
| `format-alphatex` | alphaTex text format | P3 ✅ |
| `fretboard` | Fretboard view that follows playback | P3 ✅ |
| `chord-sheets` | Chord sheets: display, transpose, capo, autoscroll, simplify | P4 ✅ |
| `format-chordpro` | ChordPro `.cho`/`.chopro`/`.chordpro`/`.pro` | P4 ✅ |
| `format-texttab` | ASCII tabs and "chords over lyrics" from the clipboard/`.txt` | P4 ✅ |
| `chord-library` | Chord dictionary with generated diagrams | P4 ✅ |
| `keys` | Keys and the circle of fifths: a key's notes and chords, which keys fit some notes, a guide to try it out | P4 ✅ |
| `setlists` | Setlists, foot pedal control | P4 ✅ |
| `play-along` | Play-along engine for all instruments: play/hear/mute per track, band mode, wait mode, highway/falling notes/score | P5 |
| `play-guitar`, `play-bass` | Instrument adapters guitar/bass (Riffwerk) | P5 |
| `play-drums` | Instrument adapter drums: e-drums via MIDI, microphone, pads (Taktwerk) | P5 |
| `play-keys` | Instrument adapter piano: MIDI keyboard, on-screen keyboard, microphone (Tastenwerk) | P5 |
| `play-vocals` | Karaoke: pitch line, scrolling lyrics, duet (Stimmwerk) | P5 |
| `pitch-trainer` | Hit the note: a note sounds, you sing or play it; a live meter shows how many cents off you are, until it holds; levels from single notes to intervals and short phrases; voice and every instrument (Stimmwerk) | after P6 |
| `play-other` | Generic monophonic adapter (wind, strings …) | P5 |
| `chord-trainer` | Chord change trainer, single chord test | P5 |
| `lessons` | Learning path with lessons | P5 |
| `learn-path` | Learning game for every instrument in small bites: learn notes, listen, rhythm, play the song yourself at the end; XP, streak, repetition; skill paths (7.5c) | P2 ✅ (keyboard + guitar), P5 (drums, voice, play-along engine) |
| `progress` | Practice coach (7.5c): daily workout, goals, weekly challenges, progress overview per instrument and skill, practice history | P2 ✅ (daily goal, overview), P5 (workouts, challenges) |
| `arrangements` | Generates easier versions of a song in levels 1–5 (root notes → simple chords → full part) for practice and play-along (7.5c) | P5 |
| `format-karaoke` | LRC, MIDI karaoke `.kar`, UltraStar `.txt` | P5 |
| `languages` | Language choice (English, German): picker in header and settings, follows the browser language on first start. Translations live with each plugin (`i18n/de.json`) | P0 ✅ (pulled forward) |
| `studio` | DAW: arrange view, tracks, clips, recording | P6 |
| `mixer` | Mixer view | P6 |
| `fx-basic` | EQ, compressor, gate, reverb, delay, chorus, phaser, distortion, amp sim | P6 |
| `piano-roll` | MIDI editor | P6 |
| `instruments-basic` | Subtractive synth, drum synth, sampler, SoundFont player | P6 |
| `export-audio` | Bounce WAV (16/24/32f), FLAC, MP3/OGG/Opus, EBU R128 loudness analysis and normalise to a target, export ranges and stems | P6 |
| `takes` | Playlists per track, loop recording into takes, comping (7.6) | P6 |
| `audio-tools` | Time stretch, pitch shift, transient slicing/audio quantise, strip silence, normalise (7.6) | P6 |
| `routing` | Routing matrix, sidechain, VCAs, monitor section (7.6) | P6 |
| `snapshots` | Named project versions and session archive (7.6) | P6 |
| `beat-maker` | Pattern/step sequencer | P7 |
| `loops` | Loop library (own, CC0) | P7 |
| `songwriting` | Chords for a tune, a tune for words, a song made easier, worked out with rules | P11 ✅ |
| `templates` | Song templates "Rock song", "Podcast", "Beat"; track templates | P7 |
| `clip-launcher` | Clip and scene grid for jamming and live performance, record into the arrangement (7.6) | P7 |
| `format-lmms` | LMMS `.mmp`/`.mmpz` (note patterns, tempo, tracks) | P8 |
| `format-musescore` | MuseScore `.mscz`/`.mscx`, import and export, with the sounds chosen in the score | P8 |
| `format-tuxguitar` | TuxGuitar `.tg` | P8 |
| `format-powertab` | Power Tab `.ptb` | P8 |
| `format-abc` | ABC notation `.abc` | P8 |
| `format-soundcraft` | SoundCraft session `.scraft`, `.scraftz` (JSON schema `craft-scraft-format`) | P8 ✅ (a package) |
| `format-capella` | capella `.capx` (read by alphaTab) | P8 ✅ (a package) |
| `format-ffmpeg` | More audio files, and the sound of videos, through FFmpeg (WASM) | P8 ✅ |
| `sound-editor` | Edit one recording: mark, cut, fade, clean, save; on into the studio | after P8 ✅ |
| `format-audacity` | Audacity projects `.aup3`, `.aup4`, `.aup` as a song in the studio | after P8 ✅ |
| `format-tonscript` | TonScript, our own way to write music as text: `.tonscript`, pasted text | P9 ✅ |
| `wam-host` | Hosts third-party Web Audio Modules 2 (WAM) instruments and effects (7.6) | P8 ✅ (a package) |
| `notation-editor` | Visual notation/tab editor | P9 – tabs (two voices), notes (piano on two staves), drums and all of it as text (TonScript, ABC, alphaTex, LilyPond) ✅ |
| `notation-text` | Notation as text, in sync with the visual editor | P9 – part of `notation-editor`; TonScript is `format-tonscript` ✅ |
| `live-coding` | Pattern language, live playback (Codewerk) | P10 – patterns, live, into the studio ✅ |
| `scripting` | Script API `tw` in a web worker, generators, example library (Codewerk) | P10 – script API, music ideas (generators), examples ✅ |
| `remote-api` | REST + MCP server through a bridge (Vite plugin / Tauri / Node), all commands | P10 – Vite bridge, REST, MCP ✅ (pulled forward), approval of new programs ✅, Node package ✅; Tauri bridge open (P12) |
| `stem-split` | Split audio into vocals/drums/bass/other (Spleeter, ONNX) | P11 ✅ |
| `transcribe` | Audio → notes/tab (Basic Pitch) | P11 ✅ |
| `ai-assistant` | AI assistant (local, optionally cloud): create songs/beats/notation from text, explanations, practice plans | P11 – providers, chat, commands as tools ✅ (pulled forward), beats, parts and whole songs from text ✅ |
| `avatar-guide` | 3D avatar as a guide: answers questions from the glossary, the FAQ and the help, shows how things work, explains errors; with the AI assistant also in its own words (7.13) | after 7.10 ✅ |
| `source-*` | Source plugins for freely licensed song libraries | P8 – `source-openscore` ✅, `source-mutopia` ✅, `source-songbook` ✅, others open |

Until a feature ships, `src/plugins/builtin/planned/` registers a placeholder core plugin with the same id
(currently `learn-path`, `tab-player`, `chord-sheets`, `play-along`, `studio`).

### 5.3 Plugin API

Plugins import from the app only `@/plugin-api` (`src/plugin-api.ts`) and the UI library `@/shared/ui`.
The context grows phase by phase; this is the target shape:

```ts
export interface PluginManifest {
  id: string;                 // 'tuner', 'acme.my-plugin'
  name: string;               // i18n key or text
  version: string;            // semver
  apiVersion: number;         // core API version the plugin was built against
  description?: string;
  permissions?: Array<'audio-input' | 'midi' | 'network' | 'storage' | 'clipboard'>;
  dependsOn?: string[];       // other plugin ids
  builtin?: boolean;          // core plugin
}

export interface PluginContext {
  commands: CommandApi;       // register, execute
  ui: UiApi;                  // registerRoute, registerHomeTile, navigate, toast (later: panels, settings, dialogs)
  glossary: GlossaryApi;      // registerTerm, all
  i18n: I18nApi;              // registerMessages, t
  project: ProjectApi;        // read the current project (changes only through commands)
  storage: PluginStorage;     // own key space
  log: Logger;
  services: ServiceRegistry;  // get/provide by id: theory, audio, input, analysis, formats, library … (ADR-003)
}

export interface Plugin {
  manifest: PluginManifest;
  activate(ctx: PluginContext): void | Promise<void>;
  deactivate?(): void | Promise<void>;
}

export interface Importer {
  id: string;
  label: string;
  extensions: string[];       // ['.gp', '.gp5']
  mimeTypes?: string[];
  sniff?(head: Uint8Array): boolean;           // magic bytes
  import(file: File | ArrayBuffer, opts: ImportOptions): Promise<ImportResult>;
}
```

Rules:
- Plugins change the project **only through commands** (so undo works automatically).
- A plugin error disables only that plugin and shows a toast – the app keeps running.
- Core plugins live in `src/plugins/builtin/<id>/`; community plugins later as ES modules (URL/file) and
  through a plugin portal (a community catalogue of plugins).
- DSP effects as an AudioWorklet processor + a parameter description (name, range, unit, default);
  the UI for the knobs is generated automatically.

### 5.4 Data model (draft)

```ts
interface Project {
  schema: 1;
  id: string; title: string; artist?: string;
  tempoMap: TempoEvent[];        // bpm from tick
  meterMap: MeterEvent[];        // 4/4 from bar
  keyMap: KeyEvent[];
  ppq: 960;                      // ticks per quarter note
  sampleRate: number;
  tracks: Track[];
  markers: Marker[];
  sections?: Section[];          // intro, verse, chorus – for looping/practice
  meta: { source?: SourceInfo; license?: string; createdAt: string; updatedAt: string };
}

type Track = AudioTrack | InstrumentTrack | TabTrack | ChordTrack;

interface TrackBase {
  id: string; name: string; color: string;
  mute: boolean; solo: boolean; hidden: boolean;   // hidden = Songsterr-like hiding
  volumeDb: number; pan: number;
  inserts: EffectSlot[]; sends: Send[];
}
interface TabTrack extends TrackBase {
  kind: 'tab';
  instrument: 'guitar' | 'bass' | 'ukulele' | string;
  tuning: number[];              // MIDI note per string, lowest first
  capo: number;
  measures: Measure[];           // beats → notes (string, fret, effects: bend, slide, hammer …)
  sound: { program: number } | { instrumentId: string };
}
interface ChordTrack extends TrackBase {
  kind: 'chords';
  lines: ChordSheetLine[];       // text with chord anchors (from ChordPro/text tabs)
}
```

The alphaTab model (`Score`) is translated into this model on import and back for display. Play-along,
studio and learning therefore do not depend on alphaTab.

### 5.5 Folder structure

```
tonwerk/
├─ MASTERPLAN.md          ← this document
├─ README.md              ← for users: what Tonwerk does, how to use it
├─ CONTRIBUTING.md        ← for developers: setup, structure, rules
├─ AGENTS.md              ← working rules for AI sessions
├─ LICENSE, NOTICE        ← Apache-2.0; bundled assets and runtime libraries
├─ docs/
│  ├─ adr/                ← architecture decisions (short, numbered)
│  ├─ llm-wiki/           ← code rules for agents
│  └─ formats.md          ← format matrix with test status (P8)
├─ public/
│  ├─ soundfonts/         ← free SoundFonts (e.g. sonivox, FluidR3 GM – check the licence)
│  └─ songs/              ← own/public-domain practice songs
├─ src/                  ← package by feature: one folder per feature, everything of it inside
│  ├─ app/                ← bootstrap (startApp, services), App.vue, styles.css
│  ├─ shell/              ← header, logo, navigation, dock, not-found page
│  ├─ home/  palette/  settings/  toast/  glossary/
│  ├─ commands/           ← command registry, undo history, shortcuts
│  ├─ project/            ← project model, schema, store, commands, repository
│  ├─ plugin-host/        ← plugin host, context, storage, plugins page
│  ├─ audio/  input/  analysis/  theory/  formats/   (from P1)
│  ├─ shared/             ← generic only: errors, events, contributions, i18n/, storage/db.ts, ui/ (Tw* library)
│  ├─ plugin-api.ts       ← public plugin API
│  ├─ plugins/<id>/       ← core plugins (index.ts, views, worklets/, i18n/)
│  └─ main.ts
├─ test/ (unit/, e2e/, fixtures/ with sample files per format)
└─ package.json, vite.config.ts, tsconfig.json
```

## 6. Format support

"All formats" realistically means: **every openly documented or reverse-engineered format directly**,
**closed project formats through exchange formats**. An honest matrix:

| Format | Extension | Import | Export | How |
|---|---|---|---|---|
| Guitar Pro 3–5 | `.gp3 .gp4 .gp5` | ✅ | ✅ | alphaTab; export: own writer (reverse-engineered binary format, checked against alphaTab's reader) |
| Guitar Pro 6 | `.gpx` | ✅ | ✅ | alphaTab; export: alphaTab's GPIF XML in an own BCFS container |
| Guitar Pro 7/8 | `.gp` | ✅ | ✅ | alphaTab (exporter) |
| MusicXML | `.musicxml .xml .mxl` | ✅ | ✅ | alphaTab / own writer |
| MIDI | `.mid .midi` | ✅ | ✅ | own parser/writer |
| alphaTex | `.atex`/text | ✅ | ✅ | alphaTab |
| Capella | `.capx` | ✅ | – | alphaTab (plugin); the older binary `.cap` is not read |
| TuxGuitar | `.tg` | ✅ | ⏳ | own parser (plugin) |
| Power Tab | `.ptb` | ✅ | – | own parser (plugin) |
| MuseScore | `.mscz .mscx` | ✅ | ✅ | ZIP + XML, own reader and writer from self-made files (MuseScore is GPL: no code taken): notes, tracks, tempo, chords, lyrics, articulations; no page layout |
| MuseSounds in a score | `audiosettings.json` in `.mscz` | ✅ choice only | ✅ choice only | which sound a track uses: mapped to the nearest one here, and written back, so MuseScore plays its own again |
| MuseSounds libraries | – | ❌ | ❌ | closed sampler and samples, licensed to the person who installed them: not read, not copied. Their sound comes in as audio exported from MuseScore |
| SoundFonts | `.sf2 .sf3 .sfz` | ✅ | – | the open way to more sounds, MuseScore's own among them (check the licence of each) |
| ABC | `.abc` | ✅ | ✅ | abcjs parser → model |
| LilyPond | `.ly` | ⚠️ subset | ✅ | own parser and writer (LilyPond is GPL: no code taken); engraving with an installed LilyPond only in the desktop app |
| MEI | `.mei` | ✅ | ✅ | open XML (music encoding for editions), own reader/writer |
| MNX | `.json` (MNX) | ✅ | ✅ | the open successor of MusicXML (W3C), once it is stable |
| TablEdit | `.tef` | ✅ | – | own parser (reverse-engineered) |
| Band-in-a-Box | `.sgu .mgu` | 🔬 | – | chords and style, reverse-engineered – check later |
| Finale | `.musx` | 🔬 | – | ZIP with an encrypted part: through MusicXML from Finale until a reader is possible |
| Sibelius, Dorico, Notion | `.sib .dorico .notion` | ❌ directly | – | closed and encrypted → export MusicXML there, instructions in the import dialog |
| Sheet music as PDF or photo | `.pdf .png .jpg` | 🔬 | – | optical music recognition (OMR, P11), as a draft to correct in the editor |
| ChordPro | `.cho .chopro .chordpro .pro` | ✅ | ✅ | own parser |
| Karaoke | `.lrc .kar`, UltraStar `.txt` | ✅ | ⏳ (LRC) | own parsers (`format-karaoke`; `.kar` in `format-midi`) |
| Text tab / chords over lyrics | `.txt`, clipboard | ✅ | ✅ | own heuristics |
| LMMS | `.mmp .mmpz` | ⚠️ partial | ⏳ | XML (+ zlib), patterns/notes/tempo; LMMS synth sounds approximated |
| Audacity | `.aup3 .aup4`, `.aup` + `_data` | ✅ | – | SQLite with the audio in blocks and the project as binary XML; the old one XML with `.au` files. Own reader (Audacity is GPL: no code taken): tracks, clips, volume, pan, envelopes, labels; no effects. Back to Audacity: as WAV per track |
| SoundCraft | `.scraft .scraftz` | ⚠️ partial | ⏳ | open schema `craft-scraft-format` (JSON; ZIP with the audio): notes, tempo, meter, key, markers, faders; no recordings yet |
| Tonwerk | `.tonwerk` | ✅ | ✅ | own format (ZIP) |
| Audio | `.wav .aif(f) .flac .mp3 .ogg .opus .m4a/.aac .webm` | ✅ | WAV, FLAC | browser decoder, fallback ffmpeg.wasm |
| Audio (compressed export) | `.mp3 .ogg .opus` | – | ✅ | `export-audio`: LAME and libvorbis (WASM), Opus by WebCodecs |
| PDF / print | `.pdf` | – | ✅ | print view (notation/tabs/chords) |
| Cakewalk | `.cwp` | ❌ directly | – | proprietary → export MIDI/WAV stems from Cakewalk, instructions in the import dialog |
| BandLab | (cloud) | ❌ directly | – | export stems/MIDI from BandLab, then import |
| AAF/OMF | `.aaf .omf` | 🔬 | – | check later |

Every format gets test files in `test/fixtures/<format>/` (only self-made or freely licensed files)
and a round-trip test where export exists.

**Files from tab and sheet music sites.** What people download from Songsterr, Ultimate Guitar, MuseScore.com,
Noteflight, Flat and the like – Guitar Pro (`.gp`, `.gp5`, `.gpx`), MusicXML, MIDI, MuseScore, PDF, text tabs – opens
in Tonwerk like any other file: drop it on the library, open it from the file manager (installed app, 7.11) or
share it to Tonwerk (native app). Tonwerk never fetches from these sites itself (no scraping, chapter 2): the user
downloads what the site allows them to, and Tonwerk reads the file.

**Closed formats.** Where a format is not documented, Tonwerk reads (and, where useful, writes) it by reverse
engineering for interoperability – from self-made test files, never with code from GPL/AGPL/LGPL projects, never by
breaking encryption or copy protection. Formats that are encrypted stay "export MusicXML there" with clear
instructions.

## 7. Feature specifications

### 7.1 Tuner (`tuner`) – P1
- Auto mode: detects which string is played and shows the target string and the deviation in cents.
- Manual mode: tap a string, play a reference tone.
- Instruments (like Yousician): guitar 6/7/12 strings, ukulele, bass 4/5, violin/fiddle, viola, cello,
  cavaquinho, mandolin, balalaika, banjo 4/5. Guitar tunings: standard, drop D, DADGAD, open G/D/E, half
  step down, custom (open).
- Adjustable concert pitch (default 440 Hz).
- Display: note with its frequency in Hz, labelled needle (−50 … +50 cents, too low/too high) + colour
  (green within ±3 cents), running line of the last seconds, "tune up/down" with an arrow; needle and
  running line can be switched off; cents for pros; optional strobe view (open).
- Algorithm: YIN/MPM in an AudioWorklet, window ~2048–4096 samples at 48 kHz (low E ≈ 82 Hz, drop
  tunings down to ~60 Hz), median smoothing, noise gate, octave error correction.
- Acceptance: sine and real guitar test recordings accurate to ±1 cent (unit test with fixtures).

### 7.2 Wizard and onboarding (`onboarding`) – P2
First-run assistant, available any time through "Help › Restart assistant":
1. **Welcome** – "What would you like to do?" (multiple choice): learn an instrument · play songs ·
   record music · build beats · just looking around.
2. **Experience** – "Never played" / "A few chords" / "Advanced" → sets simple/pro mode and the first lesson.
3. **Instrument** – guitar (acoustic/electric), bass, ukulele, drums/e-drums, piano/keyboard, voice,
   none (multiple choice). Switches on the matching packages (Riffwerk, Taktwerk, Tastenwerk …).
   For guitar: right- or left-handed.
4. **Connect** – illustrated guide: built-in microphone, USB audio interface, iRig-like adapter on the
   iPad. Permission request, level test ("Strum a string" → the bar moves).
5. **Latency** – automatic click test (speaker → microphone) or "play along in time"; the result is saved.
6. **Tune** – embedded tuner, "Next" when all strings are green.
7. **First success** – E minor chord with a diagram, the app recognises it → confetti.
8. **Done** – personalised home page.

Also: coach marks the first time each area opens, glossary tooltips, the "?" key shows a help overlay.
Content is data (JSON/Markdown), not hard-coded, so plugins can bring their own tours.

### 7.3 Tab player like Songsterr (`tab-player`) – P3
- Open/drop/share a file (Web Share Target on the iPad) → library.
- Track list: name, instrument, **eye (hide)**, **mute**, **solo**, volume.
- Display: tab, notation, tab + notation; page or endless layout; the cursor follows playback.
- Tempo 25–150 % without changing pitch (MIDI playback: trivial; audio backing: time stretch).
- Loop: select a range (bar selection by touch), count-in, "start slow, +5 % each time".
- Fretboard view (`fretboard`) at the bottom shows the current notes.
- Playback through a SoundFont (alphaTab synth) or optionally own backing audio in sync.
- Acceptance: open GP5, GPX, GP7, MusicXML and MIDI test files, hide tracks, play a loop, all offline.

### 7.4 Chord sheets like Ultimate Guitar / Tabs for iPad (`chord-sheets`) – P4
- Import: ChordPro, text with chord lines, ASCII tabs (heuristics tell chord lines from lyrics and
  detect `e|---3---|` blocks).
- Transpose (♯/♭ spelling selectable), capo suggestion ("easiest shapes"), simplify (barre → simple
  shape, seventh chords → triads).
- Chord diagrams generated by `theory/` (several voicings), left-handed mirroring,
  ukulele/bass/piano.
- Autoscroll with a speed per song (estimated from tempo + length, adjustable).
- Stage mode: large text, screen stays on (Wake Lock), the foot pedal turns pages/scrolls.
- Setlists, favourites, tags, search (local, full text).
- Own notes per song.

### 7.5 Play-along for all instruments (`play-along` + instrument adapters) – P5
Own game design, no copy of existing games (Guitar Hero, SingStar etc. are only genre role models).

**Engine (`play-along`, shared by all packages):**
- Plays a song (tab, notation, MIDI, chord sheet, karaoke file) and compares the target events with what
  the player delivers: hit, early/late, wrong note, points, streaks, a rating per section.
- **Switchable per track:** every track can be *played* (you play it), *heard* (backing) or *muted*.
  So you can play guitar to a song while drums and vocals run.
- **Band mode:** several players at once, e.g. guitar via microphone, piano via MIDI and drums via
  e-drum MIDI. Everyone gets their own lane and their own points.
- **Wait mode** for practice: the song pauses until the right note comes. Plus tempo 25–100 %, loops
  for difficult passages and latency compensation from the calibration.
- **Views:** note highway (lanes fly towards a hit line), falling notes (piano), score with cursor,
  tab view. Each package picks its default view.
- Instrument adapters are separate plugins. An adapter turns an input signal into events (note, chord,
  hit, pitch curve) and can be switched on individually.

| Adapter plugin | Package | Input | Detection |
|---|---|---|---|
| `play-guitar` | Riffwerk | microphone/interface | single notes (pitch + onset), chords (chroma) – details below |
| `play-bass` | Riffwerk | microphone/interface | single notes in the low range (larger analysis window) |
| `play-drums` | Taktwerk | e-drums via MIDI; microphone; keyboard/touch pads | MIDI notes by GM drum map; via microphone only hits + rough kick/snare/cymbal (onset + spectrum) |
| `play-keys` | Tastenwerk | MIDI keyboard; on-screen keyboard; microphone | MIDI exact incl. chords; microphone monophonic or chord via chroma |
| `play-vocals` | Stimmwerk | microphone | karaoke: live pitch curve against the target melody, scrolling lyrics, points for pitch and timing; octave does not matter |
| `play-other` | – | microphone/MIDI | generic for wind instruments, violin etc.: monophonic pitch |

**Karaoke (`play-vocals`):**
- Formats: LRC (`.lrc`, time-stamped text), MIDI karaoke (`.kar`) and UltraStar's open text format
  (`.txt` with notes and syllables). We write the parsers ourselves.
- Only own or public-domain songs ship with the app. Users load copyrighted lyrics from their own files.
- Duet mode for two microphones, if the device has two inputs.

**Guitar in detail (`play-guitar`, `chord-trainer`):**
- **Note highway:** strings as lanes, notes fly towards a hit line, fret number on the note.
  Alternative view "tab scrolls from right to left".
- **Detection:**
  - Single notes: pitch (YIN/MPM) + onset → note + time; fret/string is ambiguous, so the **pitch**
    counts (optionally tolerate the octave for beginners).
  - Chords: chroma vector (12 pitch classes) against chord templates (cosine similarity), threshold
    per difficulty. Later an ML model (Basic Pitch, polyphonic) as an upgrade.
  - Latency compensation from the calibration; hit windows: easy ±200 ms, medium ±120, hard ±70.
- **Modes:** single chord test ("Play a G"), chord change trainer (60-second challenge), riff
  practice, whole song, free play with detection ("which chord was that?").
- **Dynamic difficulty:** the song is simplified automatically (root notes only → power chords →
  full chords → original).
- **Points/statistics:** accuracy, streaks, practice time, progress per song/chord, streak calendar.
- **Learning path (`lessons`):** holding the guitar → first strings → E minor → A minor → C → G → D →
  changes → strumming patterns → first song. Each lesson: short text, animated chord shape,
  play-along exercise with detection.
- Acceptance: with recorded test files (Em, Am, C, G, D, clean and slightly sloppy) ≥ 90 % correct
  chord detection; manually tested with a real guitar.

### 7.5b Learning game: learn an instrument in small bites (`learn-path`) – P2, extended in P5
Own game design. Duolingo and similar apps are only a genre role model: short lessons, daily streak,
progress path. No name, mascot or graphics are copied. For every instrument: guitar, keyboard/piano,
drums, voice and more.
- **P2 (first version):** framework, first units for keyboard/piano (on-screen keyboard, MIDI keyboard,
  microphone via the P1 pitch worklet) and guitar (microphone), exercise types "recognise", "play a
  note", "listen", "rhythm", and a song at the end with its own simple wait mode (the song moves on
  only when the right note comes). Drums and voice units follow when their detection exists (P5).
- **P5 (extension):** the song at the end uses the play-along engine (views, backing tracks, wait
  mode), units for drums (e-drums/pads) and voice, more units for all packages.
- **Path of units:** each unit has 5–10 mini exercises of 2–5 minutes (pages that show new notes come on top). At the end of each unit there
  is a **real song** that you play note by note yourself.
- **Exercise types:**
  - Recognise a note: note head on the staff → tap the right key, string + fret or note name.
  - Play a note: the app shows a note, you play it on the real instrument. Detected via MIDI
    keyboard, microphone or on-screen keyboard.
  - Listen: two notes, which is higher? Interval, major or minor chord, clap back a rhythm.
  - Rhythm: tap note values in time (keyboard, touch, pad, e-drum).
  - Song section: 2–4 bars of a song, then the whole song.
- **Separate paths per instrument**, provided by the packages: piano (treble and bass clef), guitar
  (tab and notation), drums (drum notation), voice (hitting the pitch). The framework (`learn-path`)
  is shared, the content is data (JSON) from the packages.
- **Motivation:** experience points, daily streak with a reminder (notification, only after consent),
  levels, repetition of weak notes (spaced repetition), hearts/lives optional, off in simple mode.
- **Input:** MIDI keyboard via Web MIDI. iOS Safari has no Web MIDI; the on-screen keyboard and the
  microphone take over there. In the Tauri app MIDI also works natively.
- Songs: own compositions and public-domain folk songs/classical pieces, as data in the package.
- Acceptance: a user without prior knowledge learns the notes C–G in the treble clef in unit 1 and,
  at the end, plays a simple public-domain song without mistakes on a MIDI keyboard and on the
  on-screen keyboard.

### 7.5c Guided learning like Yousician (`learn-path`, `play-along`, `progress`, `arrangements`) – P2, P5
Yousician is the genre role model for learning with the real instrument: the app listens, the player
gets feedback on every note, and a curriculum leads from the first note to whole songs. Own design –
no names, characters, graphics, exercises or songs are taken; songs are own compositions or in the
public domain. Most of it builds on 7.5 (play-along) and 7.5b (learning game); this section adds what
is specific.

- **Curriculum with skill paths** (in `learn-path`): per instrument several parallel paths, e.g. guitar
  *melody*, *chords*, *rhythm/strumming*, *technique*, *theory*; piano *right hand*, *left hand*,
  *chords*, *reading*. A path is a sequence of levels, each with exercises, a song and a check at the
  end. The packages deliver the content as data (JSON).
- **Real-time feedback per note** (in `play-along`): every target note shows hit, wrong pitch or
  early/late (with the time difference), in the highway and on the staff/tab. After a run: accuracy,
  timing chart and the bars with the most mistakes, with a button "practise these bars" (loop + slower).
- **Practice tools** everywhere: tempo 25–100 %, loop a section, wait mode (song pauses until the right
  note comes), count-in, metronome, backing tracks on/off.
- **Song arrangements by difficulty** (`arrangements`): levels 1–5 generated from the song itself
  (root notes → single notes of the melody → simple chords/power chords → full chords → original part);
  the player picks a level or lets Tonwerk raise it after a good run.
- **Daily workout and goals** (`progress`): a short daily session put together from the current path
  (warm-up, new exercise, repetition of weak spots, one song), a daily practice goal in minutes, streak.
  Reminders only after consent.
- **Weekly challenges** (`progress`): a song or exercise of the week with a score to beat; local and
  offline first, an optional shared leaderboard only later and only with consent.
- **Progress overview** (`progress`): per instrument and path the level reached, accuracy over time,
  practice minutes, strongest and weakest skills, songs played. Data stays on the device.
- **Instrument views:** guitar/bass fretboard and tab, piano keyboard with falling notes and staff,
  drums lanes, voice pitch line – chosen by the instrument adapter (7.5).
- Acceptance (P5): a guitar beginner completes the first level of the chord path with real-time
  feedback; after a run, "practise these bars" loops exactly the bars with the most mistakes; the same
  song is playable in levels 1, 3 and 5.

### 7.6 Studio / DAW (`studio`, `mixer`, `piano-roll`, `fx-basic`, `instruments-basic`) – P6
Simple mode (BandLab-like):
- "New recording" → one track, a big red button, count-in, metronome.
- Add a track: guitar · voice · instrument (virtual) · drums · loop.
- Effect presets instead of knobs ("Warm", "Rocky", "Reverb").

Pro mode (Cakewalk/SoundCraft-like):
- Arrange view: move/trim/split/duplicate clips, fades, grid/snap, zoom.
- Mixer: fader, pan, mute/solo, 8 insert slots, sends, buses, master, meters with peak hold.
- Automation (volume, pan, every effect parameter) as envelopes.
- Piano roll with a velocity lane, quantise, transpose.
- Recording with input monitoring through the effect chain (amp sim for electric guitar without an amp).
- Bounce/export (mix, stems), LUFS/true peak display.
- Autosave every 30 s to IndexedDB, recovery after a crash.

Effects as AudioWorklets: EQ (biquad cascade), compressor, gate, reverb (convolution with own IRs or
algorithmic), delay, chorus/flanger/phaser, distortion/overdrive, **amp sim + cab IR**, tuner insert.

**Pro features modelled on Ardour** (pro mode; ideas only, Ardour is GPL-2, so no code is taken):

- **Non-destructive editing with playlists and takes:** every track has playlists; loop recording
  creates one take per pass; **comping** picks the best parts of several takes into one lane. Regions
  can be layered, trimmed, split, faded and crossfaded without touching the source audio.
- **Range and marker editing:** select a time range across tracks to cut, copy, move, insert or delete
  time; markers, loop range and punch range; snap to grid, bars, markers or region edges.
- **Flexible routing:** a routing matrix (any output to any input), buses, aux sends (pre/post),
  sidechain inputs for compressors and gates, VCA faders, a monitor section (dim, mono, solo-in-place,
  listen), plus phase invert and trim per strip.
- **Session snapshots:** named versions of a project ("before mixing", "radio edit") to switch between,
  plus a session archive (`.tonwerk` ZIP with all audio) for backup and sharing.
- **Tempo map with ramps** and meter changes; audio regions follow the tempo through time stretching.
- **Audio tools** (`audio-tools`): time stretching and pitch shifting without the other changing,
  transient detection to slice drum loops and quantise audio (like Ardour's "Rhythm Ferret"), strip
  silence, normalise, reverse, gain envelopes.
- **Loudness analysis and export:** EBU R128 / ITU-R BS.1770 measurement (integrated LUFS, true peak,
  loudness range), normalise on export to a target (e.g. −14 LUFS for streaming), export ranges, stems
  and several formats in one go.
- **MIDI in depth:** recording from MIDI controllers, step entry, quantise, transpose, velocity and
  timing transforms, program/patch changes, controller lanes, MIDI through to the selected track.
- **Clip launcher** (`clip-launcher`, like Ardour's Cue page): a grid of clips and scenes to start in
  time for jamming and live performance, recorded into the arrangement on request.
- **Third-party audio plugins:** desktop DAWs host LV2/VST; in the browser the open standard **Web Audio
  Modules 2 (WAM)** takes that role (`wam-host`): load, automate and save state of WAM instruments and
  effects. No sandbox: they need the page's audio context, so the user is asked before one is loaded.
- **Templates:** track templates (e.g. "Guitar with amp sim") and session templates, see `templates` (7.7).
- **Keyboard-driven editing:** every edit is a command with a shortcut; shortcuts editable in the settings.
- **Scripting:** the script API `tw` (7.9) covers what Ardour does with Lua scripts – batch edits,
  generators, custom actions.
**Modelled on Logic Pro** (ideas only; only what is not above, each with its simple and its pro face):

| Feature | Simple mode | Pro mode |
|---|---|---|
| **Smart tempo** | Play freely without a click; the song's tempo follows you | The detected beats as a tempo map to correct |
| **Pitch correction per note** (`audio-tools`) | One slider "in tune" for a voice take | Each sung note as a bar: move its pitch, length, drift and vibrato |
| **Smart controls** | Four big knobs per track ("Brightness", "Room", …) | Map a knob to any parameters with ranges; automate it |
| **Folder tracks** | Fold tracks into one row ("Drums") | The folder as a bus: one fader, inserts, sends |
| **Freeze** | – (done by itself when the computer is too slow) | Freeze a track to audio to save CPU; unfreeze to edit |
| **Mastering assistant** (`mastering`) | One button and a character ("Clear", "Warm", "Loud") | The chain it built (EQ, compressor, limiter) with every knob, and the target loudness |

- **Video timeline** (later, P12): a video track for scoring films and videos, synchronised to the timeline.

### 7.7 Beats and loops (`beat-maker`, `loops`, `templates`) – P7
- Step sequencer with 16/32 steps, drum kits (generated by the drum synth or CC0 samples).
- Arrange patterns in the song editor (LMMS principle).
- Loop library with tempo/key matching, preview, drag and drop into the studio.
- Templates: "Acoustic song", "Rock band", "Hip-hop beat", "Podcast".
- **Chord track and session players** (`session-players`, modelled on Logic Pro): a chord row over the song (typed,
  from a chord sheet or detected); a virtual drummer, bassist and keys player follow it. Simple: choose a style and one
  pad for loud–soft and plain–busy per section. Pro: fills, swing, feel per region, and turn a part into MIDI to edit.
- **MIDI effects** in a slot before the instrument: arpeggiator, chord trigger, stay in key. Simple: one switch each
  with a preset. Pro: every setting, several in a chain.

### 7.8 Notation editor, visual and as text (`notation-editor`, `notation-text`) – P9, package Notenwerk
Two views of **the same model**, side by side or switchable. A change in one view appears in the
other at once.
- **Visual:** place notes and tabs with mouse, touch, Apple Pencil or keyboard. Tab input by clicking
  the fretboard or by keyboard (string ↑↓, type the fret number). Note input via on-screen keyboard
  or MIDI keyboard. Note values, rests, bars, ties, dynamics, techniques (hammer-on, pull-off, slide,
  bend, vibrato, palm mute), drum notation, lyrics under the notes.
- **As text ("programming notation"):** a code editor with syntax highlighting, autocompletion and
  error markers. Supported:
  - an own, simple notation language (working name **TonScript**, e.g. `c4 d e f | g2 g`),
  - **ABC** (`.abc`),
  - **alphaTex** (tabs as text),
  - **LilyPond** (`.ly`): import of a subset with an own parser, export of everything the model holds. LilyPond
    itself is GPL, so we take no code from it; the desktop app can engrave with an installed LilyPond.
  - **MusicXML** and **MEI** as text for those who write XML by hand, with schema checks.
- Playback from the cursor; errors point to the line and explain it in plain words.
- alphaTab renders the visual view. Both editors change only our model, through commands, so undo works.
- Export: MusicXML, MIDI, GP7, ABC, TonScript, PDF/print.

### 7.9 Programming music and live coding (package **Codewerk**) – P10
- **Pattern language for live coding:** short text patterns create rhythms and melodies, for example
  `drums("bd sd [bd bd] sd")` or `notes("c e g").slow(2)`. Changes sound at once, without stopping.
  The concept is inspired by live-coding tools such as TidalCycles, Strudel and Sonic Pi. We take no
  code: Strudel is AGPL, TidalCycles is GPL.
- **Script API** (JavaScript/TypeScript, working name `tw`): `tw.track.add()`,
  `tw.notes.insert()` and `tw.transport.play()` reach everything through the same commands. Runs in a
  web worker with a time limit, so faulty code does not freeze the app.
- Scripts as **generators**: "create 8 bars of bass line in A minor", arpeggiator, random melodies
  with rules, generated exercises.
- Code view with a REPL and an example library for beginners ("Your first beat in 3 lines").

### 7.10 AI and remote control (REST + MCP) – P10/P11
- **Everything is a command**, since P0. REST and MCP make these commands callable from outside:
  list of all commands with a JSON schema of their parameters, execute, read the project, check the
  result (like `session.inspect` in SoundCraft).
- **Architecture:** the browser cannot run a server itself, so there is a small bridge: a Vite plugin
  in dev mode, later Tauri or an own `tonwerk-bridge` Node package. The bridge offers REST
  (`/api/commands`, `/api/project` …) and an MCP server and talks to the open app via WebSocket.
  Access only from localhost, with a token and an approval dialog in the app.
- **AI assistant (`ai-assistant`)**, local by default (Ollama / LM Studio), optionally a
  cloud provider with the user's own key:
  - "Make me a rock beat at 120 BPM" → writes TonScript or pattern code, shows it as a preview and
    inserts it only after confirmation (one undo step).
  - Suggest chord progressions, a melody for a text, a bass line for chords, simplify a song.
  - Explains music theory and mistakes and creates practice plans.
  - Uses the same commands internally as MCP agents from outside.
- **External agents** (e.g. Claude Code) control Tonwerk via MCP. They can build, mix and export songs
  and check screenshots, audio bounces and inspect results.
- Can be pulled forward: REST + MCP are only a thin layer over the command registry and would be
  useful right after P3.

#### Plugin `remote-api` in detail (REST, Swagger, MCP)
- **REST API** under `/api`, generated from the command registry plus a few readable resources: commands (list with
  JSON schema, execute), the project (read), the library (list, add a file, open a song), the player (play, pause,
  tempo, loop, tracks), the tuner and metronome (state, start/stop), the glossary, the learning paths (generate a
  unit), exports (MIDI, GP7, MusicXML, alphaTex, PDF later) and a screenshot of the current page.
- **Shown, not just there:** OpenAPI 3.1 at `/api/openapi.json` and **Swagger UI** at `/api/docs` – every endpoint with
  parameters, examples and "Try it out"; the documentation is built from the same schemas as the API, so it cannot
  drift.
- **MCP server** at `/mcp` (Streamable HTTP) with one tool per useful command (search and open songs, control the
  player, generate exercises, read the project, export, screenshot) and a small `mcp-stdio` script for clients that
  start servers themselves (Claude Code, Claude Desktop, IDEs) – with a copy-ready set-up snippet in the panel.
- **Panel** "Remote control": which tab receives the requests ("Use this tab"), an activity log of every REST and MCP
  call (time, caller, command, result), links to Swagger UI and the MCP set-up.
- **Where it runs:** the browser cannot listen on a port, so a bridge forwards requests to the open app over a
  WebSocket – first the dev server (Vite plugin), then the desktop app (Tauri, built in), and the small
  Node package `tonwerk-bridge`, which brings the app along. Not in the plain web build.
- **Security (binding):** only this computer – the bridge checks the Host header (DNS rebinding) and the origin;
  from elsewhere only with a token; first use of a new client asks in the app; answers `no-store` and `nosniff`,
  Swagger UI never in frames, limits on batch sizes; file exports only below an export folder. Everything an agent
  does is one command – undoable, and in the activity log.

#### Plugin `ai-assistant` in detail (local models, chat)
- **Providers:** any OpenAI-compatible endpoint – **Ollama** and **LM Studio** first, LiteLLM and a custom URL;
  local by default, a cloud provider only with the user's own key and an explicit opt-in. Nothing leaves the device
  unless the user chose so.
- **Set-up wizard:** pick the provider (with set-up steps), test the connection, pick or install a model – suggested
  models by size and what they are good at; a **model search on Hugging Face** (GGUF files, quantizations with their
  sizes, official repos first); a window with running downloads that stays open while working.
- **Chat panel:** history (kept on the device, grouped by day), streaming answers, Markdown and code blocks, the
  model's thinking folded, a warning when an answer was cut off, a stop button; quick switches (fast mode, run
  suggestions automatically or ask first).
- **It acts through commands:** the assistant gets Tonwerk's commands as tools (function calling) – "slow the
  chorus down to 70 % and loop it", "make me an exercise for the bass clef", "write a rock beat at 120 BPM" (as
  TonScript or alphaTex). Changes show as a preview and are applied only after confirmation, as one undo step;
  every plugin's commands and their descriptions are offered, so new plugins extend the assistant without changes.
- **Music help:** explains theory and mistakes in plain words (glossary terms linked), suggests practice plans from
  the progress data, describes what a song does (chords, form) from the loaded file.
- **Pictures and sound** (later): a photo of sheet music as input (with OMR, P11), a recording to analyse.
- Switched off, running answers and downloads stop; settings and history stay.

### 7.11 Platforms: browser, installed app, desktop app, native app – P3 (PWA), P12 (apps)
One codebase, four ways to run it. Every feature works the same everywhere; a platform only adds what the browser
cannot do.

| Way | How the user gets it | What it adds |
|---|---|---|
| **Browser** | open the address | nothing to install; the reference for everything else |
| **Installed web app (PWA)** – P3 | "Install" in Chrome/Edge (desktop, Android), "Add to Home Screen" on the iPad | own window and icon, works offline (app, fonts, SoundFont, samples cached), update prompt; file handling and share target where the browser supports them (Chrome/Edge – not iOS Safari) |
| **Desktop app (Tauri 2)** – P12 | installer for Windows (.msi), macOS (.dmg, signed and notarised), Linux (AppImage, .deb) | song files open in Tonwerk from the file manager (file types .gp, .gpx, .mid, .musicxml …), native file dialogs and drag and drop from the system, native MIDI, lower audio latency, auto-update with signed releases, the REST/MCP bridge built in (7.10), optionally a real library folder on disk |
| **Native mobile app (Tauri 2 mobile)** – P12 | App Store (iPad, iPhone), Play Store (Android) | "Open in Tonwerk" / share from Files, Mail and other apps (an iOS PWA cannot receive files), Bluetooth MIDI, audio in the background, store updates |

- **Platform layer:** a core service `platform` tells what the running Tonwerk can do (`kind`: web, pwa, desktop,
  mobile; open/save files, file types, share target, updates, native MIDI). Features and plugins ask the service –
  never `window.__TAURI__` or the user agent. The web implementation comes first; the Tauri one lives in
  `src-tauri/` plus one platform file, loaded only in Tauri builds.
- **Updates:** web and PWA through the service worker with a prompt ("New version – reload"); desktop through the
  Tauri updater; mobile through the stores. The service worker is registered on the web only – the apps ship their
  files themselves.
- **Data:** IndexedDB stays the store on every platform at first (Tauri's webview has it); a library folder on disk
  is a later desktop option, behind the same library service.
- **Builds:** `npm run build` (web/PWA); later `npm run tauri:build` per desktop system and a CI matrix (Windows,
  macOS, Linux); mobile builds need Xcode and Android Studio. Signing keys never live in the repository.

### 7.12 Builds, releases and the plugin portal (GitHub) – after P3, apps in P12
Everything is built and released by GitHub Actions from the repository – no release by hand, nothing built on a
laptop. Actions are pinned to commit SHAs (with the release in a comment); secrets (signing keys) live in the
repository's secrets only.

- **CI** (`.github/workflows/ci.yml`) on every push and pull request: lint, format, types, unit tests, web build,
  wiki lint and the Playwright tests (Chrome); later one job per external plugin package and a check of the community
  plugin list. Catches what the pre-commit hook does not (older files, commits with `--no-verify`).
- **App release** (`release.yml`) after every push to `main` whose CI is green: it releases the version in
  `package.json` when there is no tag `v<version>` yet. Versions are raised in each change, in the working tree, with
  `npm run bump -- <plugin id or app>=<level>` (app, touched plugins, their changelogs) – no workflow ever commits.
  Steps: check the version → release notes from the version's changelog section → web build → draft release with the
  web build as a zip → (P12) Tauri installers for Windows (MSI, NSIS), macOS (.dmg, universal, signed and notarised)
  and Linux (.deb, .rpm, AppImage) plus the updater files → publish (this creates the tag). The next `npm run bump`
  writes the release date into the released headings. Versions with a suffix (`1.0.0-rc.1`) become pre-releases.
- **Plugin versions:** every built-in plugin (`src/plugins/builtin/<id>/`) has its own semantic version in its manifest
  and its own `CHANGELOG.md` (`## [x.y.z] – <date> · Tonwerk a.b.c`); it rises only when the plugin changes. The root
  `CHANGELOG.md` holds the version table (one sentence per version) and the plugin table (plugin versions per app
  version, bold = new). Plugin packages of their own live in `plugins/<id>/` (see `plugins/README.md`).
- **The web app online:** the release also deploys the web build (the PWA, 7.11) to GitHub Pages, so Tonwerk can be
  opened and installed without building it. Optionally a small container image (static files behind nginx) on GHCR
  for self-hosting.
- **Plugin releases** (`plugin-release.yml`), once plugins can live as packages of their own (`plugins/<id>/` with
  `package.json`, `CHANGELOG.md`, own build): each plugin is released on its own with the tag `<id>-v<version>` when
  its version has a dated changelog section – a zip of its build plus its SHA-256, never marked "latest" (that stays
  the app's release).
- **Plugin portal on GitHub Pages**, when there are enough plugins to browse: the newest release of every plugin
  unpacked on Pages, a catalog (`plugins/index.json`) that the app's plugins page reads ("Discover"), community
  plugins from a reviewed list (`plugins/community.json`, checked in CI: complete entries, reachable, the id they
  claim), and a small portal site with a card per plugin (name, description, screenshot from its `README.md`,
  package, version, install link that opens Tonwerk). Plugins install from the catalog or from a zip; the SHA-256 is
  checked before anything runs.
- **Changelog and versions:** `CHANGELOG.md` (Keep a Changelog, semantic versions) for the app and for each plugin;
  `test/unit/versions.test.ts` keeps them in step with `package.json` and the manifests. The MASTERPLAN log stays the
  developer diary.

### 7.13 3D avatar guide (`avatar-guide`) – after 7.10
Asked for by the maintainer: a friendly 3D figure that helps – answers questions, knows the FAQ and the glossary,
shows how things work. It builds on what is there: glossary, tours, commands, the AI assistant.
- **Who:** an original mascot made for Tonwerk (own design, e.g. from the Tw logo and musical shapes; no figures,
  logos or names of others). Its name is chosen only after a thorough web search for conflicts. Low-poly glTF/VRM
  model (about 5 000 triangles), animations: idle, listening, talking, pointing, cheering, thinking. The model and its
  licence go into `NOTICE`.
- **Where:** small in a corner (desktop) or as a bubble above the dock (phone); a click opens a help panel with a
  question field. It can be switched off completely; then the same help stays as a plain panel. Simple mode offers it
  in the onboarding; pro mode keeps it off by default.
- **What it knows:** every glossary term (from all plugins), a new **FAQ** (each plugin registers its questions and
  answers, translated), the help texts and plugin pages, the tours, the commands with their descriptions, the page
  that is open, and – only on this device – the progress data.
- **Answers without AI:** a question is matched against glossary, FAQ, commands and tours (the fuzzy search of the
  command palette); the best answer as a card with its source, plus actions: "Show me" (starts a tour or points at the
  control with a coach mark), "Open" (the page), "Do it" (a command, with the usual confirm for changes).
- **Answers with the AI assistant** (when it is set up): the local model answers in its own words, with retrieval
  over glossary, FAQ and help (sources shown, nothing made up beyond them for how-to questions), and uses commands
  with the assistant's preview, confirm and one undo step. Its own help history, kept on the device.
- **Helps along:** explains the screen that is open, walks through a task step by step (coach marks on the real
  controls), explains an error (AppError text plus what to do), offers a tour after a failed attempt, cheers a streak
  or a new level. **Never interrupts uninvited:** tips only on request or after explicit opt-in, at most one at a
  time, never while recording or playing along.
- **Voice (opt-in):** speech output with the browser's local voices (`speechSynthesis`) and lip sync from the
  phonemes or the level; speech input later with a local Whisper model (WASM) – no cloud speech recognition by default
  (Chrome's `webkitSpeechRecognition` sends audio to a server).
- **Technology:** three.js (MIT) and `@pixiv/three-vrm` (MIT), loaded only when the avatar is shown; assets below
  about 1 MB; renders only while visible (Page Visibility, IntersectionObserver), at a low frame rate when idle, and
  pauses during audio-heavy work so the audio thread is never disturbed; 60 fps on an iPad.
- **Accessibility:** everything also as text (live region for screen readers), full keyboard use, the figure never
  covers controls, `prefers-reduced-motion` shows a still picture; contrast and size follow the theme.
- **Plugin API:** `ctx.help` – register FAQ entries and how-to guides (steps that point at elements by test id); the
  avatar offers help on AppError toasts only when the user allowed it.

## 8. Phases and milestones

Every phase ends with a running app, green tests and an updated [Status](#status). The order makes
something visible and useful early.

| Phase | Content | Result / acceptance |
|---|---|---|
| **P0 Foundation** | Project scaffold (Vite 8, Vue 3.5, TS 6, Tailwind 4, Pinia, router, vue-i18n, oxlint/oxfmt, husky, Vitest, Playwright), app shell with home page + tiles, dark/light theme, simple/pro switch, plugin host with manifest + activation, command registry + undo + palette, storage basics, glossary, `CLAUDE.md`, `LICENSE`/`NOTICE`, ADR-001 (core vs. plugin) | `npm run dev` shows the home page; a plugin registers a tile + command; unit tests for commands/undo/plugin host green |
| **P1 Audio core + tuner** | `audio/` (context, transport, metronome click), `input/` (device choice, permissions, level), `analysis/` pitch worklet, `theory/` (notes, tunings), plugin `tuner` | Tuning a guitar works in desktop Chrome and iPad Safari; pitch tests with fixtures ±1 cent |
| **P2 Wizard + learning game** | Tour/wizard framework, plugin `onboarding` (8 steps), latency calibration, `metronome-ui`, chroma worklet, single chord detection for the "first success" step, **`learn-path` first version** (framework, first units keyboard/piano + guitar, own wait mode, XP/streak, first skill paths), `progress` (daily goal, progress overview) | A new user gets from start to "E minor recognised" without help; acceptance from 7.5b (C–G in the treble clef, then a song on MIDI and on-screen keyboard) |
| **P3 Tab player** | Library (IndexedDB), alphaTab integration, model converter, `format-guitarpro`/`musicxml`/`midi`/`alphatex`, hide/mute/solo tracks, tempo, loop, count-in, `fretboard`, PWA basics | Test files of all P3 formats open and play, offline |
| **P4 Chord sheets** | `chord-sheets`, `format-chordpro`, `format-texttab`, `chord-library` (voicing generator), transpose/capo/simplify, autoscroll, stage mode, `setlists`, foot pedal | Text tab from the clipboard → transposed, autoscroll, the pedal turns pages |
| **P5 Play-along + learning game** | `play-along` (engine, tracks on/off, wait/band mode), adapters `play-guitar`/`-bass`/`-drums`/`-keys`/`-vocals`/`-other`, `format-karaoke`, `chord-trainer`, `learn-path` extension (drums, voice, songs on the play-along engine, more skill paths), real-time feedback per note and "practise these bars", `arrangements` (levels 1–5), `progress` (daily workout, weekly challenges), `lessons`, statistics | Acceptance values from 7.5 and 7.5c; the same song playable with guitar, MIDI keyboard, e-drums and voice |
| **P6 Studio** | `studio`, `mixer`, `fx-basic`, `instruments-basic`, `piano-roll`, recording, automation, `export-audio`, autosave/recovery; Ardour-like pro features: `takes` (playlists, comping), range editing, `routing`, `snapshots`, `audio-tools`, tempo ramps, MIDI controller recording; from Logic Pro: smart tempo, pitch correction per note, smart controls, folder tracks, freeze, `mastering` | Record a 4-track song, comp a guitar part from 3 takes, mix with a sidechain, export normalised to −14 LUFS; undo for everything |
| **P7 Beats + loops** | `beat-maker`, `loops`, `templates`, `clip-launcher`, chord track + `session-players`, MIDI effects | Build a beat and combine it with a guitar recording; jam with clips and record the jam into the arrangement |
| **P8 Format breadth** | `format-tuxguitar`, `-powertab`, `-musescore`, `-abc`, `-lilypond`, `-mei`, `-tabledit`, `-lmms`, `-soundcraft`, `-ffmpeg`, GP7/MusicXML export, GP3–5 and GPX export (own writers), MuseScore export, sounds that play articulations as written, MP3/OGG export, PDF/print, `source-*` for free libraries, `wam-host`, `docs/formats.md` | Format matrix from chapter 6 fulfilled, a fixture test per format |
| **P9 Notation editor** | `notation-editor` (visual: tab first, then notation, drums), `notation-text` (TonScript, ABC, alphaTex, LilyPond import), both in sync | Write a song visually **or** as text, both stay in sync; export GP7, MusicXML, MIDI, ABC |
| **P10 Codewerk + remote control** | `live-coding`, `scripting` (script API `tw`), `remote-api` (bridge, REST, MCP, approval dialog) | Change a beat live in pattern code; an external agent builds a song via MCP and exports it |
| **P11 AI** | `ai-assistant` (local Ollama, optionally cloud), `stem-split` (Spleeter/ONNX), `transcribe` (Basic Pitch) | "Make me a rock beat" → preview → insert; MP3 → isolate the guitar → tab draft |
| **P12 Platform + polish** | `platform` service, release workflow with desktop installers (7.12), Tauri 2 desktop apps (Windows, macOS, Linux) with updater and file types, Tauri 2 mobile apps (iPad/iPhone, Android) with share extension, iPad polish (Split View, Pencil, gestures), plugin portal, more languages, performance budget, accessibility audit, user docs | Release 1.0: the same Tonwerk in the browser, as PWA, as desktop app and as native app |

## 9. Risks and countermeasures

| Risk | Countermeasure |
|---|---|
| **Latency in the browser** (especially iPad Safari, Bluetooth headphones) | Calibration + compensation, hint "use wired headphones", Tauri build for low latency, `latencyHint: 'interactive'` |
| **Polyphonic chord detection inaccurate** | Chroma templates + difficulty thresholds; only check *whether* the expected chord matches (easier than free detection); ML model later |
| **Browser microphone filters distort the signal** | Force `echoCancellation/noiseSuppression/autoGainControl: false`, level test in the wizard |
| **No Web MIDI in iOS Safari** | MIDI optional, never required; on-screen keyboard and microphone as a fallback; native MIDI in Tauri |
| **Drums via microphone inaccurate** | Score only timing, rough drum distinction; recommend e-drums via MIDI |
| **Karaoke lyrics are copyrighted** | Ship no lyrics, only import of own files, own/public-domain songs |
| **iOS stops audio in the background / AudioContext locked until a tap** | Start the AudioContext only after a user gesture, resume logic, Wake Lock |
| **Proprietary formats (Cakewalk, BandLab)** | Communicate honestly, exchange via MIDI/WAV/MusicXML with instructions |
| **Copyright of song content** | Guard rails from chapter 2, no scrapers, only free source plugins |
| **Scope explodes** | Strict phases, every phase runs; "simple mode first"; keep the core small |
| **alphaTab licence (MPL-2.0)** | Use it as an unmodified dependency; changes to alphaTab files would have to be published |
| **Storage (large audio files)** | OPFS instead of IndexedDB blobs, precomputed peaks, show the quota |
| **Licences of libraries and assets** (e.g. Rubber Band is GPL/commercial) | Only licences compatible with Apache-2.0 (MIT, BSD, Apache, LGPL as a separate module) or own code; GPL/AGPL projects (Ardour, LMMS, MuseScore, LilyPond, Strudel …) as a source of ideas only. Planned: alphaTab (MPL-2.0, unmodified), CodeMirror/abcjs (MIT), Basic Pitch (Apache-2.0), Spleeter (model loaded by the user; not Demucs, whose weights are for research only), ffmpeg.wasm (use an LGPL build as a separate module), SoundFonts (check each). Each new one goes into `NOTICE` and the credits |

## 10. Quality rules

- TypeScript strict, no `any` in the core.
- Core modules have unit tests; every format has fixture tests; every phase has at least one E2E test.
- Errors are values (`Result` type or a thrown `AppError` with a user text) – never a white screen.
- The audio thread (worklet) does not allocate per block.
- Performance budget: home page < 1 s, first tone in the tuner < 300 ms after permission, 60 fps in
  the tab player on an iPad (9th gen.).
- All visible texts through i18n, source language English (`src/shared/i18n/en.json`, `src/plugins/builtin/<id>/i18n/en.json`).
- Code rules (clean code, KISS, DRY, YAGNI, SOLID, Vue, UI, accessibility, testing) are in
  `docs/llm-wiki/` and are enforced by tests where possible.
- Commit style: Conventional Commits.

## 11. How we continue (for later sessions)

1. Read `MASTERPLAN.md`, `AGENTS.md` and the relevant pages of `docs/llm-wiki/`.
2. Take the first open task of the current phase in [Status](#status).
3. Before coding, think it through out loud (chain of thought): goal, options, decision and why – short,
   in the chat, so the reasoning can be checked before code exists.
4. Implement and test (see the checks in `AGENTS.md`), check UI in the browser.
5. Work in small steps: every status task (or a smaller part of it) ends with a **commit** by the agent –
   Conventional Commits, one short line, no trailers and no mention of an AI tool. A finished package of
   work is a new version: the agent pushes `main` then, not after every commit, and looks at CI.
6. Tick the status, add date + short note to the log; new decisions as an ADR in `docs/adr/`.
7. Update this document when the plan changes – the plan is alive.

---

## Status

Legend: `[ ]` open · `[~]` in progress · `[x]` done

### P0 Foundation ✅ (2026-11-14)
- [x] Scaffold: Vite 8 + Vue 3.5 + TS 6 + Tailwind 4 + Pinia 4 + vue-router 5 + vue-i18n 11
- [x] oxlint/oxfmt + husky/lint-staged, Vitest 5, Playwright (uses the installed Chrome, `PW_CHANNEL=chromium` for the bundled browser)
- [x] App shell: home page with tiles, navigation, dark/light, simple/pro
- [x] `plugin-host/`: manifest, host, dependencies, API version, activation, error isolation, auto-dispose
- [x] `commands/`: registry, execution (errors as values), snapshot undo/redo, shortcuts, palette (`Mod+K` / `Mod+Shift+P`)
- [x] `project/`: types + schema v1 + migration scaffold + project/track commands
- [x] `shared/storage` + repositories in their features: Dexie (settings, projects, pluginData), persisted settings
- [x] Glossary registry + `GlossaryTerm` component
- [x] `LICENSE`, `NOTICE`, `docs/wiki/credits-and-legal.md`, `docs/adr/001-core-vs-plugin.md`, `README.md` (users), `CONTRIBUTING.md` (developers)
- [x] Core plugins `glossary`, `languages` (DE/EN) and placeholder plugins for planned features, `example` (reference, dev only); unit and E2E tests

### P1 Audio core + tuner (first Riffwerk plugin) ✅ code (2026-11-22) – the two checks by the maintainer are open
- [x] Manifest field `package`; the plugins page (`/plugins`) groups plugins by package; switch a package as a whole
- [x] `audio/`: context lifecycle (resume after a gesture), transport, master, metronome click
- [x] `input/`: devices, permissions, raw signal without filters, level meter
- [x] `analysis/`: pitch worklet (YIN/MPM) + smoothing
- [x] `theory/`: notes, frequencies, tunings
- [x] Plugin `tuner` (replaces its placeholder in `src/plugins/builtin/planned/`): auto/manual, tunings, concert pitch, needle, reference tone
- [x] Tuner round 2: 14 instruments, Hz under the note, labelled scale (labels switchable), running line, arrow with "tune up/down"
- [x] Fixture tests: generated sines and plucked strings ±1 cent; harness for real recordings
  (`test/fixtures/recordings/<what>_<note>_<cents>.wav`, `test/unit/recordings.test.ts`)
- [ ] Real recordings (maintainer): a few seconds per open string, slightly out of tune, phone and audio
  interface; guitar, bass, ukulele first; own recordings only → `test/fixtures/recordings/`
- [ ] Test in iPad Safari (maintainer): `npm run dev:lan` (https, accept the certificate once); check gesture
  start, interruption by a call, headset/USB interface, layout in portrait and landscape
- [x] `input/`: enforce the manifest permission `audio-input` (only plugins that declare it get the microphone)
- [x] `input/`: react to plugged/unplugged devices (`devicechange`), channel choice (USB interface input 2 …)
- [x] Tuner: device and channel choice (pro mode)
- [x] Tuner: tuned strings marked, target string in the middle of the scale, headstock view with pegs
- [x] Tuner: custom tunings (own notes per string, saved per instrument)
- [x] Tuner: strobe view (pro mode)
- [x] Metronome and transport are not reachable from the UI yet → moved to `metronome-ui` in P2 (commands + panel)

### P2 Wizard + learning game ✅ (2026-11-26)
- [x] Plugin `metronome-ui`: page + home tile, start/stop, tempo (buttons, slider, tap tempo), beats per bar,
  beat lights in time with the audio clock, commands for the palette; choices in plugin storage
- [x] Tour framework (core `tours/`, service): steps as data, coach marks the first time an area opens,
  "?" shows a help overlay; plugins bring their own tours
- [x] Latency calibration (`input/`): click from the speaker → microphone, round trip measured and stored
- [x] `analysis/`: chroma worklet and recognition of single chords (for "E minor recognised")
- [x] `input/`: Web MIDI input (where available) and an on-screen keyboard component
- [x] Plugin `onboarding`: the 8 steps of 7.2 (welcome, experience → mode, instrument → packages, connect +
  level test, latency, tune, first success E minor, done), restart from the help menu
- [x] Plugin `learn-path` framework: units and exercises as JSON data from the packages, exercise player,
  XP, daily streak, repetition of weak notes
- [x] Exercise types: recognise a note (staff), play a note (microphone/MIDI/on-screen keyboard), listen
  (higher/lower, interval, major/minor), rhythm (tap in time)
- [x] First units: piano notes C–G in the treble clef ending in a public-domain song with wait mode;
  guitar first unit (open strings, first notes)
- [x] Plugin `progress`: daily practice goal, progress overview per instrument and path
- [x] Acceptance: 7.2 – a new user gets from start to "E minor recognised" without help; 7.5b – unit 1 on
  MIDI keyboard and on-screen keyboard

### P3 Tab player ✅ (2026-11-28)
Goal (7.3): open a song file, see tab and notation, hear it, hide/mute/solo tracks, practise a loop slower – offline.
Order: the engine and the data first, then the player, then the practice tools, then offline.
- [x] ADR: alphaTab as the notation engine – unmodified npm dependency (MPL-2.0), loaded lazily by plugins only,
  worker/worklet/font/SoundFont bundled by `@coderline/alphatab-vite`, SONiVOX SoundFont (Apache-2.0) as default
  ([ADR-004](docs/adr/004-alphatab-notation-engine.md))
- [x] Install `@coderline/alphatab` 1.9.0 and `@coderline/alphatab-vite` 1.9.0 (maintainer approves the download),
  Vite setup, measure bundle and SoundFont size; NOTICE + credits
- [x] Core service `formats`: importers/exporters register by extension and MIME type (as `learnPath` takes
  paths); a file → `Project` or an error code (`format.unknown`, `format.broken`)
- [x] Model converter: alphaTab `Score` → Tonwerk `Project` (tracks, instruments, tuning, tempo map, bars, notes,
  tab positions); unit tests on small scores. The way back waits for editing (ADR-004 point 4)
- [x] Format plugins `format-guitarpro` (GP3–5, GPX, GP7/8 import), `format-musicxml`, `format-alphatex` through
  alphaTab's importers; fixtures in `test/fixtures/<format>/`, self-made only (alphaTex written here → GP7 exported
  by alphaTab with `scripts/make-format-fixtures.mjs`; MusicXML written by hand; GP3–5 and GPX need a self-made file
  from the maintainer)
- [x] Format plugin `format-midi`: alphaTab only writes MIDI, so a small reader of our own (Standard MIDI File
  type 0/1: notes, tempo, meter, key, programs, drums on channel 10); fixture exported by alphaTab
- [x] Plugin `library`: songs in IndexedDB (file + title, artist, instruments, added/opened), open via file picker
  and drag & drop, list with search, delete, open in the player; home tile
- [x] Plugin `tab-player` (replaces its placeholder): render tab, notation or both, page or endless layout, play/pause
  through the SoundFont synth, a cursor that follows playback, tap a bar to jump there; simple mode shows tab and
  the big play button, pro mode the rest
- [x] MIDI songs in the player: alphaTab reads no MIDI, so the player turns the `Project` into a score (alphaTex
  written from the model, or alphaTab's model built directly); until then a MIDI song shows "cannot show yet"
- [x] Track list: name, instrument, eye (hide), mute, solo, volume – through commands, kept per song
- [x] Practice tools: tempo 25–150 % (without pitch change), loop by selecting bars (touch and mouse), count-in,
  "start slow, +5 % each pass"; metronome click optional
- [x] Plugin `fretboard` (Riffwerk): the notes sounding now on a guitar/bass fretboard under the player, in the
  song's tuning; left-handed from the onboarding answer
- [x] PWA basics (7.11): `vite-plugin-pwa`, manifest and icons, offline app shell incl. SoundFont, fonts and samples,
  update prompt; song files open in the installed app where the browser allows it (file handling / share target in
  Chrome and Edge – iOS Safari cannot, the native app in P12 can)
- [x] Acceptance (7.3): GP5, GPX, GP7, MusicXML and MIDI fixtures open, a track hidden, a loop played – with the
  network off (Playwright `context.setOffline`)

### P4 Chord sheets ✅ (2026-12-03)
Goal (7.4): a chord sheet from a file or the clipboard, shown with its chords, transposed, with diagrams, scrolling by
itself – and on stage, a foot pedal turns the pages. Acceptance (8): text tab from the clipboard → transposed,
autoscroll, the pedal turns pages. Order: chord symbols and the formats first, then the sheet, then its tools, then
stage and setlists. Own parsers only; fixtures written by hand.
- [x] Chord symbols in `theory`: read root, suffix and slash bass ("F#m7b5", "Bbsus4", "C/G", "D6/9"), tell chords
  from words, write back with ♯ or ♭, transpose, reduce to the triad (simplify)
- [x] Format plugin `format-chordpro`: own reader and writer (`[C]` inline chords, title/artist/key/capo/tempo,
  chorus/verse/tab sections, comments) → a `Project` with a `ChordTrack`
- [x] Format plugin `format-texttab`: chords over lyrics and ASCII tabs from `.txt` and the clipboard – heuristics
  for chord lines, `e|--3--|` blocks and section headings; "Paste" in the library
- [x] Plugin `chord-sheets` (replaces its placeholder): the sheet – lyrics with chords above, sections, tab blocks
  in a fixed-width font – opened from the library; simple and pro mode
- [x] Transpose (♯/♭ selectable), capo with the "easiest shapes" suggestion, simplify – through commands, kept per
  song
- [x] Plugin `chord-library`: voicings generated by `theory` (guitar, bass, ukulele; playable spans, open strings),
  diagrams, left-handed mirroring, piano view; tap a chord in a sheet → its diagram; the song's chords at the top
- [x] Autoscroll: speed estimated from tempo and length, adjustable, kept per song; a touch pauses it
- Asked for by the maintainer – keys and the circle of fifths (plugin `keys`, for everyone):
  - [x] Keys in `theory`: scales spelled with each letter once, the triads on each degree (Roman numerals), key
    signature, relative key, circle of fifths, which keys hold a set of notes
  - [x] The key tool: choose major/minor and the tonic → the scale's notes with their degrees (on a piano, to hear)
    and its chords (to hear; diagrams with the chord library on); the key is in the address
  - [x] The circle of fifths: majors outside, relative minors inside, ♯/♭ count; tap a key to choose it; the key's
    chords marked on it
  - [x] Key finder: tap the notes you play → the keys that hold them, best fit first
  - [x] A guide to try it out: small tasks in the tool that tick themselves off
- [x] Stage mode: large text, screen kept on (Wake Lock), foot pedal (Bluetooth pedals send keys: Page Down, arrows,
  space) turns pages or scrolls
- Plugin `setlists`:
  - [x] Lists of songs in order, played through in stage mode (the pedal goes on to the next song)
  - [x] Favourites, tags, full-text search, own notes per song
- [x] Acceptance (8): text tab pasted → transposed, autoscroll, the pedal turns pages (Playwright)

### P5 Play-along + learning game
Goal (7.5, 7.5b, 7.5c): play a song with your real instrument and get feedback on every note – guitar and bass by
microphone, piano by MIDI or the screen keyboard, drums by e-drums, pads or microphone, voice as karaoke – alone or as
a band, at your level; the learning game and the practice coach build on it. Acceptance (8): the values from 7.5 and
7.5c; the same song playable with guitar, MIDI keyboard, e-drums and voice. Order: the engine with the exact input
first (MIDI, screen keys), then its view and practice tools, then the microphone (guitar, bass), feedback and
difficulty, then drums, voice and the band, then the learning game and the coach on top. Own game design and own
songs only; detection fixtures self-made.
- [x] ADR: play-along timing (audio clock, target events, hit windows, latency from the calibration) and the
  adapter interface (an adapter turns an input into events: note, chord, hit, pitch curve)
- [x] Plugin `play-along` (replaces its placeholder), the engine: target events from a `Project` per track,
  matching (hit, early/late with the time, wrong note), hit windows easy ±200 / medium ±120 / hard ±70 ms, points,
  streaks, a rating per section; pure functions with unit tests
- [x] Adapter `play-keys` (Tastenwerk): MIDI keyboard (exact, chords), screen keyboard; the first adapter end to end
- [x] Play-along view: falling notes (piano) and the score with a cursor; each track played / heard / muted (backing
  through the SoundFont synth); opened from the library ("Play along")
- [x] Practice tools: tempo 25–100 %, loop a section, count-in, metronome, wait mode (the song waits for the right
  note); kept per song
- [x] Onset detection in `analysis/` (worklet: spectral flux), tested with generated and plucked fixtures
- [x] Adapter `play-guitar` (Riffwerk): single notes (pitch + onset, octave tolerated for beginners), chords (chroma
  against templates, threshold per difficulty); note highway view (strings as lanes, fret numbers on the notes) and
  "tab scrolls from right to left"
- [x] Adapter for the bass (in `play-guitar`, the same listener): single notes in the low range, highway with
  four/five strings
- [x] Real-time feedback per note in every view (hit, wrong pitch, early/late with ms); after a run: accuracy, a
  timing chart, the bars with the most mistakes and "practise these bars" (loop + slower)
- [x] Arrangements: levels 1–5 generated from a song (root notes → melody notes → simple/power chords → full
  chords → original); pick a level, or Tonwerk raises it after a good run – in `play-along`, not a plugin of its own
- [x] Plugin `chord-trainer`: single chord test ("Play a G"), 60-second chord change challenge, free play "which
  chord was that?"
- [ ] Recorded chord fixtures (maintainer): Em, Am, C, G, D, clean and slightly sloppy, own recordings →
  `test/fixtures/recordings/`; detection ≥ 90 % (unit test)
- [x] Adapter `play-drums` (Taktwerk): e-drums via MIDI (GM drum map), pads (keys and touch); drum lanes view
- [x] `play-drums` by microphone: hits, rough kick/snare/cymbal from onset + spectrum (the onset analysis adds the
  spectral centroid of the attack)
- [x] Plugin `format-karaoke`: own readers for LRC, MIDI karaoke `.kar` and UltraStar `.txt` (notes and
  syllables); own fixtures
- [x] Adapter `play-vocals` (Stimmwerk): karaoke – live pitch line against the melody (octave does not count),
  scrolling lyrics, points for pitch and timing
- [x] Duet: two singers with a microphone each, a part each (with the band mode)
- [x] Adapter `play-other`: generic monophonic (wind, strings) by microphone or MIDI
- [x] Band mode: several players at once (e.g. guitar by microphone, piano and drums by MIDI), a lane and points each
- [x] `learn-path` on the engine: the song at the end of a unit plays in the play-along view (backing, wait mode)
- [x] `learn-path`: units for drums and voice
- [x] `learn-path`: skill paths (guitar melody / chords / rhythm / technique / theory, piano right hand / left hand /
  chords / reading) with a check at the end of each level
- [x] Guitar chord path (`lessons` as content of `learn-path`): holding the guitar → first strings → Em → Am → C → G
  → D → changes → strumming → first song; each lesson a short text, an animated chord shape and an exercise with
  detection
- [x] `progress`: daily workout (warm-up, new exercise, weak spots, one song)
- [x] `progress`: weekly challenge with a score to beat (local)
- [x] `progress`: overview per instrument and path (level, accuracy over time, minutes, strongest and weakest skills)
- [x] Acceptance (8, 7.5c): a beginner completes level 1 of the chord path with feedback (simulated input); "practise
  these bars" loops exactly the worst bars; the same song in levels 1, 3 and 5; the same song played with guitar
  (fixture audio), MIDI keyboard, e-drums (MIDI) and voice (Playwright)

### P6 Studio
Goal (7.6): record, arrange and mix a song of several tracks in the browser – a red button in simple mode, a DAW in pro
mode. Acceptance (8): a song of four recorded tracks, a guitar part put together from three takes, a mix with a
sidechain, exported at −14 LUFS; everything can be undone. Order: first what keeps the work safe (projects saved,
audio stored), then one recorded track from start to export – usable after the first block –, then more kinds of
tracks, the mix, and the pro tools last. What is there already: the project model with audio clips, sends and inserts,
commands with undo, the recorder worklet, latency calibration, MIDI input. What is missing: the open project is not
saved, audio has no place to live, the transport starts at beat 0 only and knows one tempo.

Foundation
- [x] ADR: the studio's audio – the timeline clock (position, seek, loop, tempo map), the graph of a track (clips →
  inserts → fader → sends → bus), where recordings live (OPFS, peaks), what is a core service and what the plugin's
- [x] Projects are kept: autosave (30 s and on every change that rests), the last one open again after a crash, commands
  to list, open, rename, copy and delete (`project/`, core); the list to look at comes with `studio`
- [x] Audio store (core): recordings and imported files in OPFS by `sourceId`, waveform peaks worked out once, unused
  files cleared; a message instead of a loss when the disk is full. The room left (`free()`) is shown by `studio`
- [x] Timeline transport (core): play from anywhere, seek, loop range, tempo and meter map; metronome and count-in on it

One track, from the red button to a file
- [x] Project player (core): audio clips scheduled on the audio clock with gain and fades; a channel per track – volume,
  pan, mute, solo – from the project model
- [x] Plugin `studio` (replaces its placeholder), simple mode: "New recording" → a track, the red button, count-in,
  metronome; the list of projects; the recording lands in time (latency taken off); play, stop, undo
- [x] Arrange view, first part: tracks and waveforms along the time; clips moved, split, copied, deleted; grid and snap,
  zoom; by mouse, touch and keyboard, each a command
- [x] Arrange view, second part: clips trimmed and faded by their edges
- [x] Plugin `export-audio`, first part: the mix as WAV (16, 24 bit, 32 float) and one file per track, rendered offline
- [x] Audio files as tracks: dropped or chosen (`.wav .mp3 .flac .ogg .m4a`), decoded by the browser

More kinds of tracks
- [x] Plugin `instruments-basic`, first part: subtractive synth and drum synth; instrument tracks play in the studio
  and in the export
- [x] A sampler on the recordings the app has – in `sounds`, which owns them, not in `instruments-basic`; a track's
  instrument is chosen in the studio
- [x] MIDI recording from a keyboard or the screen keys, quantise; MIDI through to the chosen track
- [x] Plugin `piano-roll`: draw, move, resize notes; velocity lane, quantise, transpose

The mix
- [x] Plugin `mixer`: fader, pan, mute, solo, meters with peak hold, master; buses and sends (pre, post)
- [x] Plugin `fx-basic`, first part: insert slots; EQ, compressor, gate, delay, reverb as worklets or Web Audio nodes;
  presets in plain words for simple mode ("Warm", "Rocky")
- [x] `fx-basic`, second part: chorus, flanger, phaser, distortion, amp sim with cabinet; recording heard through it
- [x] Automation, first part: volume and pan as envelopes, drawn
- [x] Automation, second part: every effect parameter, and moves of a fader recorded while it plays
- [x] `export-audio`, second part: loudness (EBU R128: integrated, range, true peak) shown and normalised to a target
- [x] The mastering reaches a target loudness; a look-ahead limiter with a true-peak ceiling
- [x] `export-audio`, third part: ranges; FLAC
- [x] Smart controls: simple: four big knobs per track in plain words; pro: map a knob to any parameters, automate it
- [x] Plugin `mastering`: simple: one button and a character ("Clear", "Warm", "Loud"); pro: the chain it built
  (EQ, compressor, limiter) with every knob and the target loudness

Pro tools (pro mode)
- [x] Plugin `takes`, first part: a loop in the studio, a take per pass of it, the takes of a track to listen to and choose
- [x] `takes`, second part: comping – the best part of each take, crossfaded; simple: swipe over a take to take that
  part; pro: the crossfade length (an edge moves by swiping again)
- [x] Range editing, first part: bars over every track – remove, insert empty ones, move and copy to the playhead; pro
  mode, on the bars of the loop
- [x] Range editing, second part: song sections (verse, chorus) – simple: a row of parts to drag to another place, copy
  or remove; pro: the loop made a part, parts named
- [x] Range editing, third part: punch in and out – recording starts and stops by itself at the bars of the loop
- [x] Routing, first part: sidechain – an effect driven by another track; simple: a ducking “quieter while … plays”;
  pro: the gate opened by another track, every knob
- [x] Routing, second part (plugin `routing`): a page with the matrix of tracks, buses and keys; trim and phase per strip
- [x] Routing, third part: VCA faders – simple: none; pro: a fader that moves the level of several tracks at once
- [x] Routing, fourth part: monitor section – dim, mono, solo in place or listen; simple: a “check in mono” button
- [x] Folder tracks: simple: fold tracks into one row; pro: the folder is a bus with fader, inserts and sends
- [x] Freeze: pro: a track frozen to audio and back; simple: done by itself when playback stutters
- [x] Plugin `snapshots`, first part: named states of a song to go back to – simple: keep, go back, delete; pro: rename
- [x] `snapshots`, second part: the `.tonwerk` archive (ZIP with all audio) to save and share – simple: one button “Save
  as file”, opening it is dropping it in; pro: with or without the snapshots
- [x] Plugin `audio-tools`, first part: normalise, reverse, strip silence on the chosen clip – simple: one tap each;
  pro: the target level and the silence threshold
- [x] `audio-tools`, second part: time stretch and pitch shift (own code) – simple: “slower / faster”, “higher / lower”
  in steps; pro: any amount
- [x] `audio-tools`, third part: transients to slice and quantise – simple: “on the beat”; pro: the sensitivity and the
  grid
- [x] Tempo map, first part: changes and ramps, edited in the studio – simple: from the bar of the playhead a little
  slower or faster; pro: every change, jumping or gliding to the next
- [x] Tempo map, second part: recordings follow a new tempo by time stretch – simple: by themselves; pro: per clip
  “follows the tempo” on or off
- [x] Tempo map, third part: smart tempo – simple: play without a click and the tempo follows; pro: the detected beats
  to correct
- [x] Pitch correction per note (`audio-tools`), first part: simple: one slider "in tune"; pro: each note to move and
  straighten
- [x] Pitch correction per note, second part: pro: a note longer or shorter, the pause after it giving the time
- [x] Acceptance (8): the four-track song with a comped guitar, a sidechain and −14 LUFS, and back to the start by undo
  (Playwright, generated signals as the microphone)

### P7 Beats and loops
Goal (7.7): a beat in a minute, songs from ready parts, and playing with clips. Acceptance (8): a beat built and combined
with a guitar recording; jamming with clips, the jam recorded into the arrangement. Order: first the beat, then what
makes a song of it, then what plays by itself, the clip grid last. What is there already: drum kit, note clips, loop,
sections, recordings, tempo-following clips. No pattern model of its own: a beat is a note clip.
- [x] Plugin `beat-maker`, first part: a grid of 16 steps a bar on a note clip of a drum track; simple: beats to begin
  with, steps on and off while it plays; pro: every drum, strokes, swing, two bars, the piano roll
- [x] `beat-maker`, second part: the beat through the song – simple: “play it for the whole song” and a fill before a
  part; pro: variations A/B/C per section
- [x] Plugin `templates`: songs to begin with ("Rock band", "Hip-hop beat", "Acoustic song", "Podcast") – simple: one
  tap; pro: a song or a track of your own as a template
- [x] Plugin `loops`, first part: own CC0 loops as notes, heard in the song's tempo and key before they are taken –
  simple: by mood and instrument; pro: your own clips of notes as loops
- [x] `loops`, second part (pro): recordings as loops of your own – stretched to the tempo and shifted to the key
- [x] Chord track: a row of chords over the song – simple: chosen from the key's chords; pro: typed, from a chord sheet
- [x] Plugin `session-players`: drummer, bassist and keys player who follow the chords – simple: a style and one pad
  loud–soft, plain–busy; pro: fills, swing, feel per part; as notes to edit
- [x] MIDI effects before the instrument: arpeggiator, chord trigger, stay in key – simple: a switch each; pro: every
  setting, several in a row
- [x] Plugin `clip-launcher`, first part: a grid of clips and scenes started in time
- [x] `clip-launcher`, second part: the jam recorded into the arrangement
- [x] Acceptance (8): a beat with a guitar recording, a jam into the arrangement (Playwright)

### P8 Format breadth
Goal (chapter 6): the format matrix fulfilled – what the other programs write opens here, and what Tonwerk writes opens
there. Acceptance (8): a fixture test per format, a round trip where export exists, `docs/formats.md` with the status.
Order: first saving what is already read, then MuseScore (asked for by the maintainer), then the other readers, then
sound and print. Simple: "Save for …" with the program's name; pro: every format with its options.
- [x] "Save as" for a song of the library: simple: for Guitar Pro, for MuseScore, for other programs (MusicXML), MIDI;
  pro: every writer a format plugin registers – first GP7, alphaTex and MIDI (alphaTab); `docs/formats.md` begun
- [x] MusicXML export (own writer): notes, tracks, tempo, chords, lyrics, tab and drums – round trip with the reader
- [x] GP3–5 and GPX export (own writers, checked against alphaTab's reader) – GP5 and GPX; GP3/GP4 left out: every
  program that opens them opens GP5 too
- [x] Plugin `format-musescore`, first part: `.mscz`/`.mscx` opened – notes, tracks, tempo, chords, lyrics,
  articulations; the sound each track uses mapped to the nearest one here
- [x] `format-musescore`, second part: saved for MuseScore, the sounds written back so it plays its own again
- [x] Plugin `format-abc`: ABC notation read and written – simple: paste a tune; pro: every voice and header
- [x] Plugin `format-tuxguitar`: `.tg` of TuxGuitar 2 opened (own reader)
- [x] `format-tuxguitar`, second part: the binary `.tg` of TuxGuitar 1.x (1.0–1.5)
- [x] Plugin `format-powertab` (`.ptb`): opened (own reader)
- [x] Plugins `format-lilypond` (a subset read, written) and `format-mei` (read, written)
- [ ] Plugin `format-tabledit` (`.tef`, own reader, reverse-engineered from self-made files) – waits: the format is
  written up nowhere, it needs files saved by TablEdit (maintainer)
- [x] Plugin `format-lmms` (`.mmp`/`.mmpz`): patterns, notes, beats, tempo, tracks (own reader)
- [x] Plugin `format-soundcraft` (`.scraft`, `.scraftz`): notes, tempo, meter, key, markers, tracks (own reader)
- [x] Plugin `format-capella` (`.capx`): read by alphaTab – promised by the matrix, found missing by the acceptance
- [x] SoundFonts (`.sf2`, `.sf3`) as sounds of an instrument track (plugin `soundfonts`) – simple: drop one on the song or
  pick from the app's own; pro: bank, program and range
- [x] `.sfz` (a text file with its samples beside it) the same way: a ZIP or a folder, every `.sfz` in it a sound
- [x] Sounds that play articulations as written: legato, staccato, pizzicato, accents and dynamics from the score
- [x] MP3, OGG and Opus export (in `export-audio`) – simple: MP3, three qualities; pro: OGG, Opus, kbit/s
- [x] Plugin `format-ffmpeg`: open audio the browser cannot, and the sound of videos (own LGPL build of FFmpeg, WASM)
- [x] PDF and print: notation, tabs and chord sheets as shown, through the browser's print window
- [x] `source-openscore`: 1,462 art songs (OpenScore Lieder, CC0) – simple: search and play; pro: language, collection,
  poet, only add
- [x] `source-openscore`, second part: 180 string quartets (OpenScore String Quartets, CC0) on the same page
- [x] `source-mutopia` (a package): 527 guitar and piano pieces of the Mutopia Project on the same page – simple: choose
  guitar or piano; pro: opus, only add
- [x] `source-mutopia`, second part: 318 more pieces – organ, choir, voice, bowed strings, wind, ensembles, koto and
  shamisen – chosen under “For” on the same page
- [x] `source-songbook` (a package): 213 well-known songs with melody, chords and words (The Public Domain Song Anthology,
  CC0) on the same page – simple: choose “Song with chords”; pro: poet, language, only add
- [x] Free instruments (`soundfonts`): 54 recorded instruments (VSCO 2 CE, SFZ Instruments; CC0 or Unlicense) fetched from
  GitHub one at a time – simple: one tap, then listen and use; pro: other ways to play them, who recorded them
- [ ] More `source-*` plugins for freely licensed song libraries (no scraping: open licences and APIs only) – candidates in
  `docs/wiki/music-sources.md` › "Fit for a source plugin"
- [x] Plugin `wam-host` (a package): Web Audio Modules 2 instruments and effects of others in the studio – simple: a short
  list, put on a track, its own window; pro: any address, knobs, automation
- [x] Acceptance (8): a fixture of each format opened, a round trip for each writer, `docs/formats.md` complete
  (Playwright + Vitest)

### Next after P8: a simple sound editor (asked for by the maintainer)
Goal: open a recording, cut it, save it – as with Audacity, without tracks, mixer or a song around it. A page in Tonwerk,
not a program of its own: waveform, clips, fades, `audio-tools` and `export-audio` are there and are used, not built
twice. Video editing with animation is not part of Tonwerk (a project of its own, decided by the maintainer).
- [x] Plugin `sound-editor`, first part: open a file or record, drag over the waveform to mark, then delete, keep only this,
  silence, copy and paste; undo; save as MP3 or WAV – simple: these as big buttons; pro: exact times, zoom to the
  sample, cuts at zero crossings, every export format
- [x] `sound-editor`, second part: fade in and out, louder and quieter and the tools of `audio-tools` on what is marked; "On
  into the studio" makes it a clip there
- [x] Take noise out (hiss, hum): simple: one button, less or more; pro: learn the noise from a marked spot, strength
- [x] More audio files open: AIFF, WMA, AC-3, AMR and others, and the sound of a video (`format-ffmpeg` of P8; the editor
  reads through `audio.files`)
- [x] Plugin `format-audacity`, first part: `.aup3` (Audacity 3) and `.aup4` (Audacity 4) opened – tracks, clips, volume,
  pan, mute, solo, envelopes, labels as markers. One track opens in the sound editor, several in the studio; what is
  left out (effects) is said. Read in pieces: projects can be gigabytes
- [x] `format-audacity`, second part: the old `.aup` with its `_data` folder, dropped, chosen as a folder or a ZIP
- [x] Acceptance: cut, clean and save a recording; an Audacity project of several tracks sounds in the studio as its
  own export does (Playwright)

### Next: a friendlier UI for beginners (asked for by the maintainer)
Goal: someone who has never made music finds their way without help, and a pro loses nothing. First an audit of
every page with fresh eyes (a beginner's first ten minutes, desktop and phone), then the fixes it finds, page by page.
- [x] UI audit: the first ten minutes of a beginner, every page in simple mode, desktop and 375 px; 17 findings, worst
  first: [docs/design/ui-audit.md](docs/design/ui-audit.md) (numbers in brackets below)

In this order; every step keeps pro mode as it is:
- [x] A page's tour ends when the page is left (1)
- [x] The main button in sight without scrolling: tuner, metronome, first steps (3); new pages open at their top
- [x] Lessons teach first: show and name the notes, a hint after a mistake, a way out (2)
- [x] The first song: a few own or public-domain songs in the library, an empty state that offers them, the list of
  formats behind "More" (4)
- [x] First steps end with one big first action chosen by the answers; no latency step for people who never played;
  a step count that does not jump; plain words instead of package names (5, 9)
- [x] Start page and learning page: one "Start here / continue" on top, the rest grouped or behind "More"; one tile
  for songs (6, 7)
- [x] Studio: an empty song shows record and "Add …"; mixer, mastering and export come with the first track (8)
- [x] Touch: targets of 44 px on touch screens (in `shared/ui`), Taktilo never above something to tap (12, 13)
- [x] Touch: the buttons of the studio's track heads: three of 44 px, the rest behind "⋯" (12)
- [x] Words: jargon out of simple mode or with its glossary entry; note names the same everywhere (H or B by
  language); the default song name translated (10, 11, 17)
- [x] Plugins into the settings in simple mode; help for the page you are on, no shortcuts on phones; a loading
  screen (14, 15, 16)

### P9 Notation editor
Goal (7.8): write a song visually or as text, both on the same model. Acceptance (8): the same song written both ways, both
stay in sync, export as GP7, MusicXML, MIDI and ABC. Order: tab first, then notes, drums, text.
- [x] A clip of notes that remembers its tab (`NoteClip.tab`, `noteClip.setTab`): strings, frets, note values, techniques –
  kept when a score is opened in the studio, written again by every writer
- [x] Plugin `notation-editor`, tabs: simple: tap the notes on a fretboard, note lengths, rests, play; pro: dots, triplets,
  ties, techniques, bars and beats put in and taken out, keys for everything
- [x] Tabs: other tunings and the capo, bars repeated, copied and pasted, a tab made from any notes (`notation-editor.fromNotes`)
- [x] Tabs: a second voice (`TabMeasure.second`), kept by every writer
- [x] Notes: a staff to write on, for every instrument track, with the piano keys or a MIDI keyboard
- [x] Notes: triplets (`beatsOfBar`) and dynamics, kept by every writer
- [x] Notes: two staves for the piano, kept by GP6–8, MusicXML, alphaTex and MuseScore
- [x] Notes: words, one field for all of them, kept by every writer with words
- [x] Notes: triplets of sixteenths (`stepsOf` in `writtenNotes.ts`)
- [x] Notes: both hands in ABC, LilyPond and MEI too (`joinHands`)
- [x] Notes: a second verse and more (`verse` of a `Lyric`), kept by every writer with words
- [x] Drums on a staff
- [x] Notes as text: alphaTex and ABC, errors in plain words at their line, in sync with the sheet (in `notation-editor`)
- [x] Notes as text: words
- [x] Notes as text: LilyPond (`checkLilyPond.ts`, `tidyLilyPond.ts` in `format-lilypond`)
- [x] Notes as text: TonScript, our own (`format-tonscript`), the one a text begins in
- [x] Acceptance: `notation.acceptance.test.ts` (one song drawn and typed, in sync, four files opened again) and Playwright

### P10 – Codewerk + remote control
- [x] `live-coding`: the pattern language, live playback, a picture of each line, examples, lines into the studio
- [x] `live-coding`: play with the open song, in its tempo
- [x] Typing help for patterns and TonScript: colours and completion, without a heavy editor (`TwCodeField`)
- [x] Typing help for ABC, alphaTex and LilyPond, too (`paint` and `suggest` of their formats)
- [x] `scripting`: the script API `tw` in a web worker with a time limit, through the commands; one run is one undo step
- [x] `scripting`: generators and an example library, with a simple face (choose, set, hear) and the code in pro mode
- [x] `remote-api`: a dialog in the app that approves a new client
- [x] `remote-api`: the bridge as a Node package of its own
- [x] Acceptance: change a beat live in pattern code (`codewerk.acceptance.spec.ts`); an external agent builds a song through
  MCP and exports it (`remote.spec.ts`)

### P11 – AI
- [x] `ai-assistant`: a beat, bass line or chords from a sentence – read, heard, then taken in on a yes; few tools for small models,
  the others looked up
- [x] `ai-assistant`: a whole song from a sentence (chords, sections, band), and changes to what it just wrote ("faster", "no hi-hat")
- [x] `songwriting`: chords for a tune, a tune for words – with a button, and from a sentence in the chat
- [x] `songwriting`: a song made simpler (key, chords, notes) – with a button, and from a sentence in the chat
- [x] `transcribe`: audio to notes (Basic Pitch), then to a tab as a draft to correct
- [x] `stem-split`: a song into vocals, drums, bass and the rest (model downloaded only after a yes)
- [x] Acceptance: an MP3, the guitar alone, a tab draft of it (`tabFromMp3.acceptance.spec.ts`, needs the model's files: skipped in CI).
  "Make me a rock beat" (`aiAssistant.spec.ts`)
- [ ] Later: sheet music from a photo (OMR), speech input (Whisper)

### P12 – platforms and polish
In this order: the desktop app first, as everything native builds on it; what needs an account or a paid certificate waits for the
maintainer.

**Desktop app**
- [x] `src-tauri/`: Tonwerk in a window of its own (Tauri 2, ADR-009) – the web build inside, no service worker, links open in the
  browser; microphone, saving a file and workers checked on Windows
- [x] Workflow `desktop.yml`: installers for Windows, macOS and Linux built by GitHub Actions and added to the release, unsigned at first
- [ ] `platform` service: what this Tonwerk can do; the code that asks the browser today (service worker, files opened from the file
  manager) asks it instead
- [ ] Song files open in the desktop app from the file manager, also when it is running already
- [ ] Updates: the app says that a new version is there and installs it (needs a signing key in the repository's secrets: maintainer)
- [ ] MIDI on macOS and Linux, where the webview has none; the microphone on Linux
- [ ] The bridge for REST and MCP built in
- [ ] Signed installers (certificates for Windows and macOS: maintainer)

**Phones and tablets**
- [ ] iPad polish: Split View, Pencil, gestures
- [ ] Tauri mobile for Android and iPad/iPhone, with "Open in Tonwerk" (stores need accounts: maintainer)

**Polish for 1.0**
- [ ] Performance budget, checked in CI: size of the first load, time to the first page
- [ ] Accessibility audit of every page
- [ ] User docs
- [ ] More languages

### Next after P6: pitch trainer (asked for by the maintainer)
Practise hitting notes, with the voice or any instrument (Stimmwerk; uses the tuner's pitch detection and `sounds`).
- [x] Plugin `pitch-trainer`: a note sounds, you sing or play it; a live meter shows cents off and turns green when
  it holds for a moment; levels – one note, the same note in another octave, intervals up and down, short phrases;
  range set by voice type or instrument; points and the day's goal in `progress`
- [x] Acceptance: a round of ten notes sung right and wrong (Playwright, generated tones as the microphone)

### Next after P3: builds and releases (7.12)
Asked for by the maintainer: build and release with GitHub Actions; a plugin portal on GitHub Pages once there are
enough plugins.
- [x] CI workflow: lint, format, types, unit tests, build, wiki lint, Playwright (Chrome) on every push and pull
  request; actions pinned to commit SHAs
- [x] `CHANGELOG.md` (Keep a Changelog) and the app version in `package.json` as the single source
- [x] Release workflow: a new version in `package.json` with its changelog section → draft release with the web
  build → publish (tag `v<version>`); the web app deployed to GitHub Pages
- [x] Desktop installers in the release (Tauri: Windows, macOS universal, Linux); the updater and mobile builds: see P12
- [x] Plugin portal on GitHub Pages, first step: a catalog of the built-in plugins (`scripts/plugin-catalog.mjs` →
  `plugins/index.json`), the portal (`portal/`) and its workflow (`plugin-pages.yml`, variable `PLUGIN_PAGE`)
- [x] Plugins as packages of their own (chord sheets, setlists, ChordPro, text tabs, chord library, keys, fretboard,
  example), plugin releases (`<id>-v<version>`, `plugin-release.yml`), the catalog of packages + community list on
  GitHub Pages, the portal's "Copy address" / "Install in Tonwerk", the app installing from an address
  (`/plugins?install=`); the production build leaves the packages out
- [x] The AI assistant as a package (its dev-server proxy moved into the app: `src/devServer/aiProxy.ts`)
- [ ] The app checking a release's SHA-256
  against the catalog; a Tailwind build per package (packages of others bring `style.css`)

### Next: remote control and an AI chat (7.10) ✅ (2026-11-29)
Asked for by the maintainer: REST APIs shown with Swagger, an MCP server, and a plugin to connect local models with a
chat – pulled forward from P10/P11.
- [x] Bridge: a Vite dev-server plugin with a WebSocket to the open app ("use this tab"), Host/origin checks, token
- [x] Plugin `remote-api`: REST under `/api` from the command registry (+ project, library), OpenAPI 3.1 at
  `/api/openapi.json`, Swagger UI at `/api/docs`, activity log panel; e2e against the dev server
- [x] More resources of the remote API: player state (`/api/player`), a song's file as a download
  (`/api/library/<id>/file`)
- [x] Screenshot of the view for the remote API and MCP (the tab player's sheet as a PNG, an image over MCP)
- [x] MCP server at `/mcp` (Streamable HTTP) + `mcp-stdio` script, tools from the commands; set-up snippet for
  Claude Code / Claude Desktop in the panel; a test with an MCP client
- [x] Plugin `ai-assistant`: providers (Ollama, LM Studio, LiteLLM, OpenAI-compatible URL), set-up wizard with
  connection test and model choice (presets with quantization, one-click install through Ollama with progress)
- [x] AI chat: chat panel with history and streaming
- [x] Assistant tools: Tonwerk commands as function calls, preview + confirm, one undo step per answer
- [x] Model search (Hugging Face, GGUF, quantizations) and model downloads through Ollama with progress

### Later: 3D avatar guide (7.13)
Asked for by the maintainer: a 3D avatar that helps with questions, knows the FAQ and the glossary, and shows how
things work.
- [x] FAQ: registry `ctx.help.registerFaq` (translated), an FAQ page with search, first entries for every plugin
- [x] Help search without AI: one question field over glossary, FAQ, commands and tours; answer cards with source
  and actions ("Show me", "Open", "Do it")
- [x] How-to guides: `ctx.help` steps that point at controls (coach marks, reusing the tour framework)
- [x] Mascot: own design, name only after a web search, glTF/VRM with animations, licence in `NOTICE` – Taktilo, built
  in code with three.js instead of a model file
- [x] Plugin `avatar-guide`: three.js scene loaded on demand, speech bubble, states, off switch, reduced motion,
  renders only while visible, pauses during audio work
- [x] Context help: knows the open page, explains AppErrors, offers a tour after failed attempts – never uninvited
- [x] With the AI assistant: answers from the local model with retrieval over glossary, FAQ and help (sources shown),
  commands with preview, confirm and undo
- [x] Voice (opt-in): local speech output with lip sync
- [ ] Speech input with a local Whisper model (WASM; model download only after the user's yes)
- [x] Tests (search ranking, guides, reduced motion), glossary terms (avatar, FAQ), docs and screenshots

### Later: procedural lessons (endless learning) ✅ (2026-11-29)
Asked for by the maintainer, after P3: lessons generated from rules instead of written by hand, from beginner to
advanced, adapting to the player – so there is always a next unit. Hand-written units stay as the red thread.
- [x] Curriculum as data per instrument: skills with levels – beginner (C–G treble, open strings, higher/lower,
  quarter notes, major/minor by ear), intermediate (whole staff with ledger lines, bass clef, ♯/♭, scales, triads,
  intervals up to the octave, eighth notes, guitar up to fret 5), advanced (key signatures, seventh chords and
  inversions, syncopation and sixteenths, sight-reading in keys, progressions by ear, higher positions)
- [x] Seeded generators per exercise type (recognise, play, listen, rhythm, song): a level in, an exercise out;
  the same seed gives the same unit (replay, tests)
- [x] Melody generator: own rule-based melodies (mostly steps, leaps resolve, end on the tonic, 2–4 bars) in key and
  range – no third-party material
- [x] Adapting: about a third of each unit drills the weakest items (spaced repetition from the progress data);
  ≥ 90 % right moves up a level, < 60 % down
- [x] Endless "Training" path per instrument (piano first, then guitar), generated unit by unit
- [x] Property tests over many seeds: notes in range, exactly one right answer, melodies end on the tonic,
  determinism

### Log
- 2027-01-02 – **P12, the desktop app, first step** (app 0.46.0, `faq` 1.0.3, ADR-009). Tauri 2.13 around the normal web build; no
  capability file, so pages and plugins cannot reach the system. Built by GitHub Actions for three systems (Windows and Linux in
  about six minutes), unsigned. The Windows app is started there and tried: onboarding, a page after a reload, storage, microphone
  (a generated one), and a recording that becomes notes. By hand on Windows: a file saved to Downloads, a link opened outside,
  `file:` refused. A missing installer does not stop a release, as GitHub often has no Mac free. `Cargo.lock` is over the
  commit limit in a commit of its own, agreed with the maintainer. Not tried: the app on macOS and Linux, a real microphone.
- 2027-01-02 – **P11 accepted** (`stem-split` 1.0.1, `audio-tools` 1.2.1, app 0.45.1). An MP3 of 192 kbit/s, 26 s, played by our recorded
  bass and steel guitar with generated drums: split, then a tab of the guitar, in Chromium with the real model. Found and mended: the tab
  stood in bars of 120 BPM, as tempo was not followed with several tracks there, and beats were counted from the off-beat when a file
  begins with its first note. Share of the notes found at their pitch and place: picked 88 %, strummed 57 %, a riff on the low strings
  25 %. All notes written: 48 % right, 56 % found; the guitar alone 71 and 85, the mix without splitting 57 and 67. So splitting
  gives tracks to hear, but for this piece no better tab: the bass track takes the guitar's low notes. Not measured: real songs.
- 2027-01-02 – **P11, split a song** (new `stem-split` 1.0.0, `studio` 1.7.0, app 0.45.0). Spleeter instead of Demucs: the author of
  Demucs wrote that its weights are for research only, and took the MIT tag off them in August 2026; the authors of Spleeter call
  its models MIT in their paper, though the README is silent. The user loads the model (79 MB, Hugging Face, fixed state, SHA-256);
  it is neither in the repository nor in the app. ONNX Runtime has one thread without special headers, so up to four workers compute one stem
  each: half the length of a song on 16 threads. Measured with a generated piece (drums, bass, guitar; SDR in dB, in the mix → split):
  drums 3.9 → 15.7, bass −8.2 → 4.0, guitar −8.1 → 5.5; the tracks add up to the mix at −145 dB. ONNX Runtime (14 MB) is kept out of the
  offline files and stored with the model. The browser pane of the development tools starts no worker inside a worker on a
  second port; Chromium does. Not measured: real songs, vocals.
- 2027-01-02 – **P11, notes from a recording** (new `transcribe` 1.0.0, `studio` 1.6.0, app 0.44.0). Basic Pitch on TensorFlow.js as
  WebAssembly in a worker; only core, converter and the WebAssembly part, not the npm package of the model, which brings an old
  TensorFlow.js. The model (0.7 MB) is part of the app, so it works offline. Measured with six pieces played by our recorded
  instruments (F1): 0.91, with Spotify's own way from activity to notes about 0.72 – its guessed beginnings are left out, and overtones
  weaker than 0.8 of the note below. Pieces begin 142 frames apart exactly, so there is no drift to correct. Hearing is not part
  of the undo step, writing is. A third of the length of a recording without a graphics card. Not yet: bends and slides,
  triplets, several instruments (needs `stem-split`), real recordings as fixtures.
- 2027-01-02 – **P11, a song made simpler** (`songwriting` 1.1.0, `ai-assistant` 1.5.0, `studio` 1.5.0, app 0.43.0). Rules again, no
  model: easiest key nearby (few black keys, open chords, only when clearly easier), triads, notes on half or whole beats; of a chord
  the highest and the lowest stay. It changes the song, while the levels of `play-along` and the simple chords of `chord-sheets`
  only show it otherwise; those stay. A snapshot is taken before. Learned: a note goes to a later step only when it still sounds there
  (else short ones slip over the bar line), and a track counts as a whole, as clips may lie on each other. Not yet: easier drums,
  recordings in another key, fingerings.
- 2027-01-02 – **P11, a tune for words, chords for a tune** (new `songwriting` 1.0.0, `ai-assistant` 1.4.0, `session-players` 1.2.0,
  `studio` 1.4.0, app 0.42.0). Worked out with rules, not by the model: it is there at once, works without an AI, and small models write
  poor notes. Chords: key by note weights, then the best way through the chords of the key (Viterbi). Tune: syllables by rules for
  German and English, strong ones on strong beats, then pitches over the chords with small steps; the same kind of part gets a like
  tune. It follows chord changes like the band does. `qwen3:8b` without a graphics card: 14–50 s for a call once it is loaded; words of
  its own rhyme now and then. It asked for sevenths nobody wanted, hence "leave it out" in the description. Not yet: chords for a
  recording (needs `transcribe`), upbeats, a dictionary of syllables.
- 2027-01-01 – **P11, a whole song from a sentence** (`ai-assistant` 1.3.0, `session-players` 1.1.0, `live-coding` 1.4.0, app 0.41.0).
  The model only lays the song out, the band plays it (`session-players.song`). The parts are lines of text, `Verse (8): G | D`, not
  JSON: measured with `qwen3:8b` on a computer without a graphics card, a song took 112 s instead of 202 s. It is written over itself,
  never over music of one's own; that is saved and a new song begun. A change is the whole text again (`again` for patterns). The
  model claimed changes it had not made, so the same music sent again goes back to it once. No tune yet: next step.
- 2027-01-01 – **P11, music from a sentence** (`ai-assistant` 1.2.0, `live-coding` 1.3.0, app 0.40.0). Measured with real models on a
  computer without a graphics card: with all 215 commands as tools (some 20,000 tokens, the model's memory is 8,192) `qwen3:8b` gave
  no answer within five minutes. Now ten tools and `find_tools` to look up others, 1,500 tokens, and a beat after 74 s without
  thinking; thinking took three minutes, so there is a switch, off at first. Written in
  the pattern language, which the reader checks before the person is asked, and `live-coding.play` lets them hear it.
  Tried with the real model: a line end written as `\n` and bars taken for lines were its mistakes; the first is read now, the
  second told in the description of the language. Five requests in a row were readable. Its ideas are plain, though: it likes
  to copy the example of its instructions, so a whole song should lean on the band and the generators.
- 2027-01-01 – **P10, the bridge as a Node package** (`remote-api` 1.4.0, app 0.39.0): `tonwerk-bridge`, attached to every release. It
  serves the built app and the API on one address, rather than joining a Tonwerk opened from a web site: that would need other
  origins let in, and browsers ask before a site may reach the own computer. No dependencies; the tab is reached by an event stream
  and POST, since Node has no WebSocket server. Shared with the dev server: `server/bridge.ts`. Checked with the packed file
  installed in an empty folder: a stdio client made a song and fetched it, two tabs handed over, a restart was survived. Not on the
  npm registry (the maintainer's decision), no token access from other computers.
- 2027-01-01 – **P10, typing help for ABC, alphaTex and LilyPond** (`format-abc` 1.7.0, `format-alphatex` 1.3.0, `format-lilypond`
  1.6.0, app 0.38.0). A `typing.ts` in each format, nothing new in the editor. Offered is only what changes a part in Tonwerk,
  and a test reads every suggestion with the format's own reader. A word that could be a note is never covered by a list. Left
  out: a LilyPond comment over several lines has its colour on the first only.
- 2027-01-01 – **P10, acceptance** (app 0.37.0, `remote-api` 1.3.0, `session-players` 1.0.1). Live: what goes to the loudspeakers is
  measured – the bass drum goes and the hi-hat comes while the bars count on. Agent: a song made over MCP only (script, band),
  exported for Guitar Pro, opened again with the same notes. Found by it: no command gave the open song as a file, and MCP told
  only a file's name – now `project.export`, and an address for each file; a wrong player's name let everybody play. Sound
  (WAV, MP3) is not exported for programs yet: too big for the one message a file travels in.
- 2027-01-01 – **P10, approval of new programs** (`remote-api` 1.2.0, app 0.36.0). The tab asks, not the bridge: it has the person and
  the storage, and every way in (REST, MCP, stdio) ends there. A program goes by its User-Agent without the version. That name can
  be made up, so this keeps out what nobody started on purpose, not a program that lies; a key would do that, but MCP clients
  cannot receive one while running. Listing commands is free, or clients could not connect before the answer. The bridge as a
  package is a task of its own now.
- 2026-12-31 – **P10, generators** (`scripting` 1.1.0, app 0.35.0). A generator is a script with its settings as constants on top: the
  simple page fills them in, pro mode shows the same text. Bass and drums to chords are the band's, so they are not made again
  here. The chords idea sets the key and the chord row; tune and arpeggio read them. "Another one" undoes only when the song is
  still as the idea left it.
- 2026-12-31 – **P10, scripts** (`scripting` 1.0.0, app 0.34.0; ADR-008). A worker of our origin could read every song and send it
  away, so it lives in a sandboxed iframe without network. The script does not talk to the app while it runs: it gets the song as
  data and hands over steps at the end – no `await`, nothing half done, one undo. Line numbers of mistakes come from the call stack.
- 2026-12-31 – **P10, typing help** (`TwCodeField`; `live-coding` 1.2.0, `format-tonscript` 1.1.0, `notation-editor` 1.12.0, app 0.33.0).
  No editor library: a plain text field stays best for phone keyboards, screen readers and undo; its text is see-through, the
  same text in colours lies behind it. A format brings `paint` and `suggest` in its `text`. The first suggestion is not chosen
  beforehand, so Enter stays a new line. Still without colours: ABC, alphaTex, LilyPond.
- 2026-12-30 – **P10, patterns with the song** (`live-coding` 1.1.0, app 0.32.0). One switch, not a second player: the scheduler asks
  a `Clock` (`clock.ts`), its own or that of the song. A bar is what the song says it is, so 3/4 works without a word in the
  text. A song without a loop of its own is looped in whole bars while patterns play with it, and is as before afterwards.
- 2026-12-30 – **P10 begins, live coding** (`live-coding` 1.0.0, app 0.31.0). P10 broken down into tasks. The pattern language is
  lines, `drums: kick hihat snare hihat`, not calls such as `drums("…")`: nothing to close, and one part is one line. Notes and
  drums are typed as in TonScript; what reads them moved from there to `src/theory/typedNotes.ts`. The steps share one bar, `|`
  begins the next; `<a b>`, `*2` and `kick(3,8)` and changes such as `.every 4 reverse` are for pro mode's help, but read in both.
  A pattern is a function from a bar to its hits, so changes nest and nothing is laid out ahead. The text itself is the REPL:
  what can be read is heard at once, what cannot leaves the music as it was. No editor library yet: that is a task of its own.
- 2026-12-30 – **P9, TonScript** (`format-tonscript` 1.0.0, `notation-editor` 1.11.0, app 0.30.0). Our own way to write music as
  text: `c4 d e f | g2 g`. Built in, not a package: in the released app only alphaTex was there without fetching a plugin. A bare
  line of notes is a song; settings are `name: value`; what a part is (notes, frets, drums) is told by its first note. Lengths are
  numbers as in LilyPond, chords in round brackets and triplets as `8t`, since `[ ] { }` are hard to type on a German keyboard.
  One reader for files and for the check: it leaves out what is wrong, tells it, and goes on. Tabs are written from our model,
  staves from the score `projectToScore` cuts. The text view begins in it; a choice made before stays.
  Limits: repeats are written out, no plucked notes, no words in tabs, no colours or completion while typing.
- 2026-12-30 – **Guitar Pro 7/8: “let ring throughout”** (`alphatab` 1.9.0). A setting of the track that alphaTab does not read;
  we take it from `score.gpif` and put it on each note. Found with three files of the maintainer; the rest of them (strings,
  frets, capo, tempo, key) agrees with the PDFs that came with them. Not in Guitar Pro 6 files.
- 2026-12-30 – **P9, LilyPond as text** (`notation-editor` 1.10.0, `format-lilypond` 1.5.0, app 0.29.0). No new view: the format says
  `text`, as ABC and alphaTex do. The reader takes a `tell`: with it, it names what it cannot read and goes on, so several
  mistakes are told at once; without, it throws as before. Brackets are checked first, since after a lost one nothing can be told
  right. Commands it leaves out and bars of a wrong length are only pointed out. Checked with 370 files of Mutopia it can read: 8
  were told a mistake, from odd LilyPond or typing errors of the file. `tidyLilyPond` shortens what the writer made. Found on the
  way: a tab changed as text lost its capo where the text counts it in with the strings. Limits: short and bound notes are not
  written; a text is written in absolute octaves, `\relative` is read but becomes absolute when the notes change elsewhere.
- 2026-12-30 – **P9, several verses** (`notation-editor` 1.9.0, `alphatab` 1.8.0, `format-musescore` 1.4.0, `format-abc` 1.6.0,
  `format-lilypond` 1.4.0, `format-mei` 1.4.0, `play-along` 1.1.2, app 0.28.0). A `Lyric` may have `verse` (2, 3 …); the first
  has none, so old songs need no migration and cutting and pasting takes all verses along. In the field an empty line begins the
  next one: nothing to choose, in both modes. Every reader took the first verse only; one song with three goes through all
  formats and back (`verses.test.ts`). alphaTab makes a row of words as high as its letters, so verses were not in line: `inRows`
  puts a space without width behind each syllable, on the sheet only. Play-along and MIDI sing the first. Limits: a verse on
  repeated bars is not sung in turn (repeats are not kept); a file whose first verse is empty shows its second as the first in
  the field.
- 2026-12-30 – **P9, both hands in ABC, LilyPond and MEI** (`format-abc` 1.5.0, `format-lilypond` 1.3.0, `format-mei` 1.3.0,
  `notation-editor` 1.8.1, app 0.27.0). Each says it in its own way: `%%score {1 2}`, `PianoStaff`, a `staffGrp` with a brace. The
  readers share `joinHands` (plugin API): braced staves are one part, the first the right hand, unless their names or
  instruments differ – two violins have a brace too. Found on the way: ABC measured the bars of a second voice by the last meter
  of the first. Limits: ABC voices that share a staff, `{(1 2) 3}`, stay parts of their own.
- 2026-12-30 – **P9, triplets of sixteenths** (`notation-editor` 1.8.0, app 0.26.0). `writtenNotes.ts` now finds the steps of each
  eighth, not of each quarter: sixteenths, thirds or sixths of the beat, so `16t 16t 16t 8` is one beat. Sixths are so fine that
  any notes come near to them; they count only where a note was written exactly on one, or where both places inside an eighth were
  played – and the end of a note played freely says nothing. Triplets cut by a bar line (7/8) are written exactly now. One song
  with every kind goes through Guitar Pro 5/6/7, MusicXML, alphaTex, MuseScore, ABC, MEI and LilyPond and back. Limits: nothing
  shorter than that, no quintuplets; three eighths of a triplet played short stay eighths.
- 2026-12-30 – **P9, a second voice in tabs** (`notation-editor` 1.7.0, `alphatab` 1.7.0, `format-musescore` 1.3.0, `format-abc`
  1.4.0, `format-mei` 1.2.0, `format-lilypond` 1.2.0, `format-tuxguitar` 1.0.1, `play-along` 1.1.1, `tab-player` 1.2.3, app 0.25.0).
  A bar may have `second` beside `beats`; without it nothing changes, so old songs need no migration. The editor edits only
  `beats`: for the bass it turns the voices about (`swapped`), so every tool works on both. `wholeBar` moved to `src/project` and
  the plugin API – readers fill the gap before a voice that begins later. Checked by one tab of four bars through Guitar Pro
  5/6/7, MusicXML, alphaTex, MuseScore and LilyPond and back (ABC and MEI as notes). It showed that readers lost triplets in tabs.
  Limits: two voices, no more; none on staves; TuxGuitar and Power Tab files bring the first only; a tab made from notes has
  one; bars of the wrong length are not pointed out in the text of a tab with two voices.
- 2026-12-30 – **P9, words** (`notation-editor` 1.6.0, `alphatab` 1.6.0, `format-midi` 1.2.2, `tab-player` 1.2.2, `format-abc`
  1.3.1, app 0.24.0). Kept where karaoke files have them, `track.lyrics`: a syllable at the time of its note. `words.ts` puts one
  text on the notes and back; `noteClip.setNotes` takes the words of the clip with its notes, so one undo is enough when bars move.
  Words with no note yet wait in the field only. `syllablesOf` reads both ways of files to end a word. Found on the way: Guitar
  Pro and alphaTex lost which syllables belong together, words of notes played early were under the note before, MIDI had no
  words and read UTF-8 as Latin-1. Not there: words in tabs, a second verse.
- 2026-12-30 – **P9, acceptance** (`notation-editor` 1.5.1, `alphatab` 1.5.1, `format-midi` 1.2.1, `format-abc` 1.3.0, app
  0.23.1).
  `notation.acceptance.test.ts` uses the commands and the format plugins of the app: a tune (triplet, tie over the bar line,
  chord, staccato, two levels, 3/4 in G) and a guitar tab with techniques, once with the tools of the editor, once as ABC and
  alphaTex – the same project; a change on one side is on the other, undo too; as Guitar Pro 7, MusicXML, MIDI and ABC every note
  comes back with its place, length and pitch. `notationEditor.acceptance.spec.ts` does it in the browser (CI). Found by it:
  alphaTab stops at a bar without beats after one with some, so a tab shorter than its song could not be saved at all
  (`wholeBar` fills with rests); ABC knew no staccato and no slurs; MIDI had no key, and a bent note came back as a part of its
  own; `useStaff` did not see notes another command wrote, so a text typed just before was missing on the staff.
  What is left open: a second voice, words, triplets of sixteenths, both hands in ABC, LilyPond and MEI, TonScript.
- 2026-12-30 – **Notes as text** (`notation-editor` 1.5.0, `format-abc` 1.2.0, `format-alphatex` 1.2.0, `alphatab` 1.5.0, app
  0.23.0). No plugin `notation-text`: the text needs the sheet, the player and the bar of the editor, and plugins do not import
  each other. A language is a format with a reader, a writer and `text` (`check`, `help`, `tidy`), so a package can bring another
  one. The text of a clip is read twice, as it was and as it is, and only what differs goes into the song (`changeOf`): notes
  played freely keep their timing. New command `project.setMaps` (tempo, meter, key). A plain text field instead of CodeMirror:
  works on a phone, nothing to load; colours and completion can come later. Found on the way: ABC wrote a tie before the length.
- 2026-12-30 – **A piano on two staves** (`notation-editor` 1.4.0, `alphatab` 1.4.0, `format-musescore` 1.2.0, `tab-player` 1.2.1,
  `piano-roll` 1.0.1, app 0.22.0). `Note.hand` says which staff a note is on; without it middle C decides (`src/project/hands.ts`),
  and only a piano that goes below G3 counts as played with two hands. The editor edits one hand at a time, so `staffEdit` did not
  change; bars are repeated and removed for both. `projectToScore` gives two staves only to who asks for them, so writers that know
  one staff (ABC, LilyPond, MEI, GP5) lose no note. Found on the way: `scoreToProject` read only the first staff, and took a piano
  of Guitar Pro for a tab. Limits: a note cannot be handed to the other hand yet; one voice per staff.
- 2026-12-29 – **Drums on a staff** (`notation-editor` 1.3.0, `alphatab` 1.3.1, `studio` 1.3.2, app 0.21.0). The same editor with
  pads (`drums.ts`, `DrumPads.vue`); alphaTab's lines name the drum of a tap. Hits have no length that matters, so writing adds
  instead of replacing, the chosen length is the step of the cursor, and `asHits` writes each hit up to the next one or the end
  of its quarter – in every file we save as well; how long a drum was written in an opened score is not kept. Limits: one voice
  (stems of hands and feet together), no ghost notes or rolls.
- 2026-12-29 – **Triplets and dynamics** (`notation-editor` 1.2.0, `alphatab` 1.3.0, `format-musescore`, `format-abc`,
  `format-lilypond`, `format-mei` 1.1.0, app 0.20.0). Still nothing beside the notes: `snap` decides per quarter whether notes
  begin nearer to thirds than to sixteenths (or end exactly on a third), so recordings in threes and swing are drawn so too, and
  the staff editor asks the same function where a note is. Loudness is the velocity; `src/project/dynamics.ts` holds the eight
  levels alphaTab reads. A level counts as written when the note beside it has one as well; played music gets the average of
  its bar. Found on the way: our writers (MusicXML, GP5, MuseScore, ABC, LilyPond, MEI) wrote triplets of tabs without the
  tuplet, so bars were too long; LilyPond's `c4\p` counted from the next note on. Limits: no triplets of sixteenths, quarters
  are counted from the start (after 7/8 bars triplets on the beat snap to sixteenths), tabs have no dynamics.
- 2026-12-29 – **Notes on a staff** (`notation-editor` 1.1.0, app 0.19.0). No notation is kept: the staff is a view of the
  notes of a clip, cut into written beats by `beatsOfBar`, so piano roll, recordings and staff never disagree and every clip
  can be opened. The price: what the notes do not say – triplets, a second voice, which hand – is not on the staff yet. The
  cursor is a time, not a beat; `staffPlace.ts` finds time and line from what alphaTab drew. Edits match notes by where they
  are drawn (sixteenths) and leave the timing of all others. `ClipView` opens a clip as a tab or as notes.
- 2026-12-29 – **Tab editor, part 2** (still app 0.18.0): whole bars (simple: repeat; pro: 1 to 8 copied, pasted, taken out),
  tunings of the theory service and the capo – frets stay, notes sound as tuned. **As a tab** writes free notes as a tab: the
  cutting of notes into written beats moved from `alphatab` to `src/project/writtenNotes.ts`, placing on strings from
  `play-along` to `src/theory/placeOnStrings.ts`, both now in the plugin API. A note held over a bar line stays on its string.
  Limits: sixteenth grid without triplets, no hand position across notes. 0.18.0 had not been released: a browser test loaded
  the page before the song was saved.
- 2026-12-29 – **Tab editor** (`notation-editor` 1.0.0, app 0.18.0): P9 begins with tabs. A written tab is no track of its own
  kind but a clip of notes that remembers how it is written (`NoteClip.tab`): player, mixer, export, freeze and arrange view
  need nothing new. What the notes say counts – `tabOf` compares them, so a change in the piano roll never leaves a wrong tab
  behind. `writeSong` turns such tracks into tab tracks again, so all writers have strings and frets; that also mends songs
  opened from the library into the studio, which lost them. alphaTab draws; the cursor and taps go through its bounds lookup
  (`place.ts`). Limits: bars cut or moved in the studio lose the tab, the whole tab is drawn anew after each change.
- 2026-12-29 – **Free instruments** (`soundfonts` 1.1.0, app 0.17.0): the next source is sounds, not scores. The list
  (`free.json`, from `scripts/fetch-instruments-list.mjs`) is made with the SFZ reader itself, so it names exactly the files a
  key press plays – of a repository of 2.3 GB an instrument needs 5 to 84 MB. They are fetched six at a time from
  raw.githubusercontent.com, zipped and kept like an SFZ file of one's own; everything after that existed. Only CC0 and
  Unlicense: what asks for a credit would ask for it in every song made with it. Left out: over 100 MB (memory), e.g. the
  basses, guitars and drum kits of Karoryfer. In the plugin `soundfonts`, not in one of its own: it is another way to add a
  sound there.
- 2026-12-28 – **Sound editor, acceptance** written as browser tests (CI): `soundEditor.acceptance.spec.ts` – a noisy
  recording cut, cleaned and saved: in the file the hiss is about 12 dB down, the tone as loud as before; and a project of
  several tracks (pan, volume, envelope, trim, one muted) whose export is what Audacity's rules give, to −60 dB (measured:
  −129). It found three mistakes: the song was mixed at 48,000 instead of the project's rate, so that clips began a part
  of a sample off (a real project with five tracks: 23 dB before, 66 now); a panned stereo track had one side moved over;
  a muted track made the file longer. All 18 real projects with an export were exported by the studio itself, not by a
  script: 16 match (42 dB and more; the lowest has a track at 96,000; one export holds only half the song), one has no sound files, and in one a single sound
  was changed after its export.
- 2026-12-28 – **Older Audacity projects** (`format-audacity` 1.1.0): `.aup`, an XML file with short AU files in `_data`,
  turned into the document the newer reader already knows, so that everything after it is shared. Files are found by
  name in the project's own folder, since two projects use the same names. Tried with 30 projects published by others
  (none kept), from Audacity 1.2.6 on: 29 open, one has no sound files in its repository and says so. Seven have an
  export and match it (48 to 211 dB); two of them could be compared only in part, since the export is shorter or a track
  has another sample rate. Not seen in a real file: 24 bits, big-endian. Not read: files a project points to
  elsewhere, even if they are there.
- 2026-12-27 – **Real Audacity projects** (`format-audacity` 1.0.1): 22 projects published by others, read on this computer
  only, none kept. Nine of a sound theme (CC BY-SA) with Audacity's exported WAVs: same length to the sample, difference
  55 to 80 dB below the sound (the dither of 16 bits) or none. They showed one mistake: the envelope of a stereo clip is
  written with its left channel only and holds for both. Audacity 4.0.0's own file opens; the `test.aup4` in Audacity's
  repository is damaged, SQLite refuses it as well. Not seen yet: stretched clips, labels and trims against an export.
- 2026-12-27 – **Audacity projects** (`format-audacity` 1.0.0, built in, as the sound editor and the studio offer it): an own
  reader for `.aup3` and `.aup4` – a small SQLite reader that takes the file page by page, and the project's document as
  numbered records. 350 MB (11 minutes, three channels, 31 clips) open in 10 s with 67 MB of memory. Clips cut from one
  recording share it and keep their trims; envelopes, stretch and pitch are worked into the sound. Mono pans sound as
  there: another place and gain on our panner give both sides the same level. Facts from descriptions of the format,
  no code. Not tested yet: a project saved by Audacity itself – that is part of the acceptance.
- 2026-12-27 – **Noise taken out** (`sound-editor` 1.2.0, `audio-tools` 1.2.0): own code, a Wiener filter over windows of 43 ms
  whose guess leans on the window before (no twinkling rest). The noise at each pitch is what is there in the quietest tenth of
  up to 1500 looks over the whole sound, or a part marked as noise. Measured on made-up notes with hiss and hum: pauses 12 dB
  quieter when 12 are asked for, 21 of 24, notes against noise up to 17 dB better, attacks within 0.1 dB. A tone held all
  through that carries more than a twentieth of the sound is kept. Works in slices, so the page goes on: about 5 s a minute.
  The FFT of the core is in the plugin API now (`createFft`).
- 2026-12-27 – **Sound editor, second part** (`sound-editor` 1.1.0, `audio-tools` 1.1.0): fades, louder and quieter, and the
  audio tools that need no song, through a new service `audioTools` which the clip commands use too. A changed part becomes a
  recording of its own in the list of pieces, so undo stays one step and nothing is lost by going too loud (samples are
  floats). With nothing marked they change everything, a fade the first or last two seconds. "On the beat" and smart tempo
  stay in the studio: they need a song. "On into the studio" makes a new song, in pro mode also a track of the open one.
  Tempo and pitch take about 20 ms a second of mono audio, tuning about 55 – on the page itself, so minutes stall it.
- 2026-12-27 – **Sound editor, first part** (`sound-editor` 1.0.0, a page and a tile of its own): open or record, mark, delete,
  keep only this, silence, copy, paste, undo, save. The sound is a list of pieces of recordings in the audio store: a
  cut changes the list and no sample, so every undo step costs nothing and the recording stays whole. The list is kept
  in the plugin's storage, which also keeps its recordings from being cleared. Cuts move to the next upward zero
  crossing within 25 ms (off in pro mode). Files are written by `export-audio` through its new service `audioExport`.
  Files are decoded, and saved, whole in memory: hour-long stereo needs over a gigabyte.
- 2026-12-27 – **More free classical pieces** (`source-mutopia` 1.1.0, now 845 pieces): of 880 one-file pieces for other
  instruments 319 pass `readsWell`. All 830 pieces that have a MIDI file at Mutopia were compared with it, the 527 of before too:
  that found two mistakes in the LilyPond reader (`format-lilypond` 1.0.1) – `\relative` without a first pitch counted from
  middle c before 2.18, and a mark after a space (`a ,`) belongs to the note before. Three piano pieces already in the
  list (Rimsky-Korsakov, op. 11 nos. 2, 3 and 4) had hands an octave too low. Where counts still differ, repeats, tremolos or grace
  notes are played out in the MIDI file. Left out: Giordani's Caro mio ben, an octave low for a reason not found.
- 2026-12-26 – **P8, acceptance**: `formats.acceptance.test.ts` asks the plugins themselves which song formats there are:
  each reader opens a file of ours, each writer's copy gives the same song again (title, tempo, pitches of every part,
  chords, chord sheet), and `docs/formats.md` names every extension. A new format without them fails. It found
  that `.capx` was in the matrix and read by alphaTab, but no plugin offered it: package `format-capella` 1.0.0 (fixture
  written by hand; no file saved by capella was at hand); that words and chords of MusicXML and Guitar Pro were lost on
  reading, against what `docs/formats.md` said (`alphatab` 1.2.0, bass notes and syllables too, `.mxl` as well); and gaps in `docs/formats.md` (`.crd`, `.ily`, `.txt`,
  SoundFonts). Left of P8: TablEdit (waits for files from the maintainer) and more sources if wanted.
- 2026-12-26 – **SoundCraft sessions** (P8, package `format-soundcraft` 1.0.0): an own reader after the published format
  (`craft-scraft-format`, MIT OR Apache-2.0). Clips lie in samples there, notes in ticks (960 a quarter, as here), so a
  clip's place is worked out through the tempo map. Recordings are not read: a format plugin cannot hand audio to the
  studio yet; a session with recordings only says so – for that the format registry now lets a format's own error
  through. The fixture is self-made, no file saved by SoundCraft was at hand. Of P8 are left: TablEdit (waits for files),
  more sources if wanted, the acceptance.
- 2026-12-26 – **Size limit of pull requests**: more than 10 files or 400 changed lines, and `pr-size.yml` closes it with
  a comment. It runs as it is on `main` (`pull_request_target`, no code of the pull request), so a fork cannot switch it
  off.
- 2026-12-26 – **Well-known songs** (`source-songbook`): 213 of the 348 songs of The Public Domain Song Anthology (CC0),
  fetched one by one from the University of Virginia. The anthology follows US law, so only songs count that are
  traditional or whose writers all died by the end of 1955 – a test checks the years kept in `songs.json`. Every January
  more become free. The files name no tempo: all start at 120.
- 2026-12-26 – **More audio files** (`format-ffmpeg`): AIFF, WMA, AC-3, AMR, Apple Lossless, WavPack … and the sound of
  videos open in the studio. ffmpeg.wasm is GPL, so the decoder is a build of our own from FFmpeg's LGPL parts with
  libav.js (`scripts/build-audio-decoder.sh`, 1.8 MB, loaded when needed). The browser is asked first; readers are
  registered with the new `audio.files`. No AAC in it: browsers have that, in MKV too (Chrome).
- 2026-12-25 – **Sound editor planned** (asked for by the maintainer): a page of its own for cutting one recording, and
  Audacity's projects as a format. Audacity 4 saves `.aup4`, so both are planned; there is no official description of
  either file, and whether `.aup4` differs from `.aup3` in more than added data has to be seen on real files.
- 2026-12-25 – **String quartets** (`source-openscore`): 196 scores of OpenScore String Quartets (CC0), in the same plugin,
  as origin, licence and page are the same; the new kind `strings`. All 196 read with our reader; the slowest
  to read (Reger op. 74, 1,403 bars) opens and plays in Chrome, about 10 s after the tap. Movements that are scores of
  their own are numbered in the order of the corpus' `scores.tsv`. Found and fixed: alphaTab puts the arranger after “Music by”.
- 2026-12-25 – **CI red since 2026-12-12**, so nothing was released. One real bug: clips of one recording each made its copy
  at the device's sample rate at the same time and got in each other's way (`atRate`, now one copy for all). The other
  four were the tests' fault: a page loaded anew before a setting was stored, a button that moves on purpose, a jam begun
  in a bar that still played, a fake microphone that beeps twice as fast on Linux.
- 2026-12-25 – **Instruments and effects of others** (`wam-host`): Web Audio Modules 2 in the studio. Effects and
  instruments may now take time (`ready`), keep a state of their own in the song (`state`, text) and name a command for
  their window (`settings`). Tried with 13 modules of the WAM project's collection: all load, all sound live and in an
  export. Many instruments act on a note only on the page, so an export stops after each note until they answered (about
  15 ms a note; Firefox cannot stop one). Code of others runs with all the page may do: asked before each, never by remote.
- 2026-12-25 – **Free guitar and piano pieces** (`source-mutopia`): 527 pieces of the Mutopia Project. One page for all
  sources, so “Free songs” takes collections (service `freeSongs`) and offers what a piece is for; its commands are now
  `freeSongs.*`. The LilyPond reader was tried on 1,781 pieces: 342 did not open, now 37. In the list are only pieces whose
  bar checks fall on the bars we count (`readsWell`); 65 of them compared with Mutopia's MIDI files, none wrong. Not in it:
  Capricho Árabe (right notes, but its bars are counted wrong after a pickup bar in the middle), pieces of several files.
  The Session is out: its licence forbids any use of the data with language models.
- 2026-12-25 – **Free songs** (`source-openscore`): the library takes places to get songs from (`registerSource`), the first
  is the OpenScore Lieder corpus. Its list (139 KB, 37 KB compressed) is made by `scripts/fetch-openscore-list.mjs` from the
  tree and `scores.yaml` and comes with the app, tied to a commit: searching sends nothing, links cannot break. 48 paths in
  the corpus' own `scores.yaml` are out of date, so the tree is what counts. 53 scores read with our reader, all fine; found
  and fixed: a MusicXML song of a collection had the title of the collection. Wikimedia Commons was not taken yet (its search
  was too busy, MIDI there is of mixed quality), LRCLIB neither (words of protected songs).
- 2026-12-25 – **SFZ with real libraries**: `ganjo` (61 WAVs, 32 bits) and `body_percussion` (nested `#include`s, 12 samples in turn),
  both CC0 from github.com/sfzinstruments, read and play in Chrome. Found and fixed: `amp_velcurve_N` was ignored, soft layers were
  nearly silent. The banjo is 20–60 cents sharp in its own recordings.
- 2026-12-25 – **SFZ instruments** (`soundfonts`): a ZIP with `.sfz` texts and samples is read as a font whose presets are the
  texts, so storing, listening, taking and playing are those of SoundFonts; a folder is zipped first. Own reader after the
  public description (sfzformat.com): headers that hand down, `#define`/`#include`, `default_path`, loops of the region or
  the sample, velocity layers, round robin, chance, one-shots, choke groups, key switches at their default. Bank 1 for our
  own, 128 for drums (by name). Archives over 150 MB load by the key, not ahead. Checked in Chrome with samples made for it
  (22 kHz/24 bits, loop, one-shot): pitch and level right. Notes: no release samples, controllers,
  filter envelopes or velocity crossfades; AIFF samples only where the browser decodes them.
- 2026-12-25 – **Print and PDF** in the tab player and the chord sheets: what is shown goes on paper, so there is nothing to
  set (pro: tab/notes and hidden tracks are chosen on the page already). `printPage` (plugin API) opens the browser's print
  window, which saves PDFs too; `styles.css` leaves out header and menus and prints black on white in both themes. The tab
  player draws the song once more at the width of A4/Letter, as the sheet on screen draws only what is scrolled to;
  alphaTab's own `print` needs a pop-up window, which tablets refuse. Checked as real PDFs (45 bars; 9 verses). Notes:
  Ctrl+P in the tab player prints the page as drawn so far, the button prints all; no setlist in one go; studio songs
  have no print yet.
- 2026-12-25 – **MP3, OGG and Opus export.** Not through ffmpeg.wasm (tens of MB for three encoders) but
  `wasm-media-encoders` (LAME 130 KB, libvorbis 440 KB, separate files loaded on first use, cached for offline) and the
  browser's own Opus encoder with an Ogg writer of our own (`oggOpus.ts`); Opus is offered only where the browser has it.
  Simple mode: WAV, FLAC, MP3 and Small/Good/Best; pro adds OGG, Opus and the kbit/s. Checked in Chrome at 44.1, 48 and
  96 kHz: OGG and Opus come back as long as the song and in place, MP3 is 1105 samples late (no gapless header), so
  loops are told to take WAV or FLAC. Found on the way: `persisted` overwrote a choice made before the stored one was
  loaded. Notes: no title or cover in the files; LAME is LGPL, listed in `NOTICE`.
- 2026-12-25 – **Songs of the library in the studio** (found with the articulations: imported songs had no way there):
  “Open in the studio” on a song. The library reads the file and hands the project to `studio.openScore`; `fromScore.ts`
  makes notes of tabs (ties, hammer-ons, slides, palm mute; dead notes silent) and leaves chord sheets out. The copy is kept
  per song and found again. The library only looks whether the command is there, so neither plugin needs the other.
  Tabs keep tuplets now (`TabBeat.tuplet`, set by the alphaTab reader, used by the studio and play-along) and a pick-up bar
  gets its own meter. Notes: bends and harmonics sound as the plain fret; readers of TuxGuitar, Power Tab and MuseScore
  tabs drop tuplets still, their bars are squeezed to length; writers do not write tuplets.
- 2026-12-25 – **Articulations** (P8): a note may carry `articulation`: staccato, legato or pizzicato; accents and dynamics
  stay velocity. `src/player/phrasing.ts` makes of it how long a note sounds and whether it is bound or plucked, for the
  player, the export and the clip launcher alike; instruments get only that hint (`NoteToPlay.how`). A legato note is bound to
  the note nearest in pitch where it ends, never over a rest, a leap or to the same pitch. Read from Guitar Pro, MusicXML,
  alphaTex, Capella and MuseScore, written to MusicXML and MuseScore, set in the piano roll. For that, imported General MIDI
  programs without a recording play on the app's own font (`registerPrograms`). Not read: articulations of LilyPond, MEI
  and ABC files; Guitar Pro 5 is written without them; tab tracks keep their own techniques. Glossary: Articulation.
- 2026-12-25 – **SoundFonts** (P8, plugin `soundfonts` 1.0.0): “More sounds” at an instrument track opens a page with the 132
  sounds of the font the tab player already brings, to search, hear and take; a taken sound is an instrument of the studio
  from then on. Own `.sf2`/`.sf3` files are kept on the device, chosen there or dropped on the song. An own reader after the
  published specification reads only the lists; samples come from the file when needed. Envelope, loops, filter, tuning,
  pan, velocity layers and hi-hat groups are played; modulators, LFOs and the modulation envelope are not. Found on the
  way: Chrome drops the last few hundred frames of an Ogg file, just where a `.sf3` loops, so the file is made to say it is
  longer. Measured against the plain `.sf2`: same pitch and level. A song names its sounds but does not carry the font.
- 2026-12-25 – **LMMS songs** (P8, package `format-lmms` 1.0.0): an own reader for `.mmp` (XML) and `.mmpz` (the same,
  packed with zlib by Qt). Instrument tracks with their patterns as clips; the beat editor's instruments with a clip
  wherever a beat is placed, repeated to its length; tempo, meter, volume, pan, mute, solo, master pitch. LMMS counts 48
  ticks to a quarter and, before 1.3, its keys an octave below MIDI; steps have a negative length. Its synths and samples
  are not here: sounds are guessed by name, drum samples become General MIDI drums. The shape was checked against demo
  songs of LMMS (looked at, not copied – GPL); the fixture is self-made. Not read: sample tracks, automation, effects,
  arpeggios. TablEdit skipped: no write-up of `.tef` and no file to check against. Glossary: LMMS.
- 2026-12-24 – **Plugins, help, loading** (UI audit 14, 15, 16 – the last ones): in simple mode the plugins page is
  opened from the settings (`PluginsSetting.vue`), pro mode keeps it in the navigation (`useNavItems`). The help begins
  with the open page (`HelpPage.vue`): what it is for, its tour and guides, its plugin's questions; no shortcuts on touch
  screens. `index.html` shows the logo until the app is mounted. The working rules moved to `AGENTS.md`. Notes: the
  plugins page itself is as long as before; core pages (home, settings, plugins) have no help of their own.
- 2026-12-23 – **Words** (UI audit 10, 11, 17; Chord library 1.0.2, Chord trainer 1.0.1, others unreleased): `showNote`
  (`theory/showNote.ts`, in `@/plugin-api`) writes notes and chords for the eye – H in German, B flat as B♭ –; data stays
  English. The piano gets it through `NOTE_TEXT`. Simple mode: no 32 bits, no broadcast, seven chord kinds, "Hear it as on
  a phone (mono)". The song begun at the start gets its name once the language is known (`session.nameNew`). The keys page
  keeps the written German names (Fis, B).
- 2026-12-23 – **Track heads for fingers** (UI audit 12; Studio 1.0.0, unreleased): on touch screens mute, 🎹/🎙 (or fold)
  and "⋯" of 44 px; "⋯" opens the panel of the folder button with the rest (`TrackMore`: volume line, takes, freeze,
  delete). With a mouse everything stays one click away. `HEAD` 156 px, `dense` of `TwButton` gone again.
- 2026-12-23 – **Made for fingers, Taktilo out of the way** (UI audit 12, 13; Taktilo 1.1.0, FAQ 1.0.2, unreleased):
  `pointer-coarse:` in the `Tw*` controls – 44 px on touch screens, unchanged for the mouse. `TwRange` gets a see-through
  border to grab and a `vertical` look (the mixer's faders; their knob was half hidden before). `TwPianoKeyboard`: white
  keys of at least 36 px, so an octave fits a phone, more is swiped. Corner items sit in the dock on phones and beside the
  page elsewhere: `main` keeps 80 px free. Measured on 30 pages at 375 px; e2e `touch.spec.ts`. Open: track heads.
- 2026-12-23 – **An empty song with 6 controls instead of 22** (UI audit 8; Studio 1.0.0, unreleased): `bare` in `SongView` –
  simple mode, no tracks, no chords, no loop, the clock at zero. Then only title, undo, the red button, "Tempo and click"
  and "Add …" (which opens the ways to add a track). Mixer, mastering and export come with the first track in both
  modes, instead of standing there switched off. E2E tests open "Tempo and click" or "Add …" first.
- 2026-12-22 – **One next step on the home and the learning page** (UI audit 6 and 7; Learn an instrument 1.2.0, Song library
  1.4.0, Studio 1.0.0, Getting started 1.1.0, all unreleased; Chords & lyrics 1.1.1): new `ctx.ui.registerHomeStart` –
  plugins offer the next thing to do, `pickStart` takes what was done last, else the first thing to start with.
  `TwStartCard` in `shared/ui` shows it on both pages. Home tiles: `main: true` for six, the rest behind "More" in
  simple mode; 14 tiles instead of 16, as Play along and Chords & lyrics only opened the library. Learning page:
  `nextUnit` stays on the path, then on the instrument; one main button instead of 35. Progress keeps the last path and
  when (`last`). Open: training and workout alone do not count as "last".
- 2026-12-22 – **First steps end with a first step** (UI audit 5 and 9; Getting started 1.1.0, unreleased):
  `firstActionFor` picks one action from goals, instruments and experience – the first lesson of the instrument for
  someone who never played, else lessons, library, studio or beat maker – and only one whose plugin is on. The count has
  two parts ("Question 2 of 3", "Setup 1 of 3"), as the setup depends on the answers; one bar runs through both. No
  latency step for "Never played". Found on the way: "Build beats" with an instrument switched the beat maker off (it is
  in the studio package); without an instrument goals switched instrument packages off although the page promised not
  to. Open: bass and ukulele have no lessons of their own, they lead to the lessons page.
- 2026-12-22 – **Songs to start with** (UI audit 4; Song library 1.4.0, Tab player 1.1.2, both unreleased): four songs set
  by us as text in `library/starters/` – Ode to Joy, Amazing Grace, First Riff (own), Auld Lang Syne. alphaTex, as it is
  always there; the ChordPro sheet shows only when a plugin reads it. One tap adds and opens. Offered while the library
  holds nothing else (`startersFor`). Formats behind "Which files?" in simple mode. Found on the way: alphaTab scrolled
  to the cursor on loading, past the play button – now it scrolls only once it plays. alphaTex to remember: put metadata
  arguments in parentheses (`\tuning (E4 …)`), and a lone drum note too (`(42).8`).
- 2026-12-22 – **Lessons teach first** (UI audit 2; versions stay, all unreleased): new exercise type `meet-notes` (staff,
  name, key, sound; nothing to get wrong) in the first piano, guitar and voice unit, a `lesson` text before the drums.
  A test keeps the written paths to it: no note is asked before it was shown. `useNoteHint` helps after a wrong note:
  higher or lower, after two misses the name and the key in blue. "Back to the path" sits in `UnitPlayer`, so every
  unit has it. Open: generated training and skill levels show no notes first (they do help after a mistake), and
  "Next" still needs scrolling in every exercise.
- 2026-12-22 – **Main buttons in sight, tours end with their page** (UI audit 1 and 3; Tuner 1.0.3, Metronome 1.0.4,
  Getting started 1.0.3): `startTours` closes a page's own tour when the route changes (it counts as seen; guides across
  pages go on). The tuner's start button takes the place of the note until it listens, the metronome's pendulum is
  smaller, the first steps keep their buttons at the bottom of the screen. Found on the way: the router never scrolled
  to the top of a new page (`scrollBehavior` in `startApp`). Measured in the browser at 1024 × 768 and 375 × 812. Open:
  "Stop" in the tuner and the headstock view on phones still need scrolling.
- 2026-12-22 – **UI audit** (a friendlier UI for beginners): every page that opens without a song walked through as a
  first-time user, desktop and 375 px, with sizes measured. 17 findings in `docs/design/ui-audit.md`; the section now
  holds ten steps in order. Worst: a tour stays and dims every page after leaving the tuner, the first lesson asks
  before it teaches, main buttons below the fold, no song to begin with. Nothing changed in the app yet.
- 2026-12-22 – **LilyPond and MEI** (P8, packages `format-lilypond` and `format-mei`, both 1.0.0): own readers and writers,
  the writers from the score through the alphaTab service. MEI: staves with name, instrument and clef, layers, tuplets,
  ties by element and attribute, words, `harm`, tempo, meter and key; checked both ways with MuseScore 4.5 – its MEI of our
  band gives the band, and it opened ours without loss (the key had to be an attribute: it passes over `keySig` in a
  `staffDef`). LilyPond: a reader that evaluates the part of the language songs are written in – each variable read where it
  is used, so `\relative`, `\transpose` and modes work inside it; TuxGuitar 2.0's exports (music functions, `TabStaff`)
  give the songs they came from. Several `\score` blocks that each name an instrument are parts of one song, else the
  first is the song. An unknown word is an error with its line. No LilyPond here: what we write is read back by our own
  reader only. happy-dom 21 refuses XML attributes with a dot – `mei.test.ts` works around it, the browser test reads MEI
  with the real parser. shortcut: voltas once, no grace notes, tabs in MEI as notation. Glossary: LilyPond, MEI.
- 2026-12-21 – **Power Tab files** (P8, package `format-powertab` 1.0.0): no Power Tab Editor here and none needed (the
  maintainer: work it out from what is written about it). The format put together from the forum and from Power Tab
  Editor 2.0's reader (GPL – facts restated, no code): MFC's little-endian archive with class tags, the song header,
  guitar and bass scores of guitars, guitar-ins, tempo markers and systems; a system's barlines with meter and key,
  staves of positions (note value, dots, rest, vibrato, palm mute, let ring) and notes (string and fret, tie, dead,
  hammer-on, pull-off, harmonic; slides and bends as symbols with data). Test files written by a small test writer
  (`test/unit/ptbWriter.ts`), then opened by TuxGuitar 2.0, which reads `.ptb`: its reading, saved as `.tg`, is what
  ours must match – notes, values, dots, ties, a triplet, slide, bend, vibrato. TuxGuitar itself leaves the artist,
  capo, hammer-ons, palm mute, harmonics and let ring behind, and a meter or key change on a barline: those follow
  the format write-up only. Glossary: Power Tab.
- 2026-12-21 – **TuxGuitar 1.x files** (P8, `format-tuxguitar`, second part; asked for by the maintainer: 1 and 2): the binary
  `.tg` worked out from files TuxGuitar 2.0 exported for us in 1.0, 1.1, 1.2, 1.3 and 1.5 – a riff, a band and an
  effects file (made as GP5 by Tonwerk). Texts: a length and UTF-16; measure headers with meter and tempo; tracks
  with their channel (1.3+: a table of channels with parameters); a measure's clef and key after its beats; beats
  with flags (1.0) or a voice byte (1.1+); notes with tie and effects (24 flags: bend with points, natural harmonic,
  vibrato, dead, slide, hammer-on, palm mute, let ring – the last not before 1.2); the capo as an offset of 24. Both
  readers now fill one song model (`tuxSong.ts`); the test asks every 1.x file for the same project as its 2.0 twin.
  What no file of ours holds (chords, texts, a second voice, repeats, lyrics, grace notes, trills, tremolo) is not
  guessed: such a file says so.
- 2026-12-21 – **Plan: a friendlier UI for beginners** (asked for by the maintainer): a section of its own – an audit
  of the first ten minutes of a beginner first, then one clear next step per page, plain words, bigger targets,
  progressive disclosure in the studio and the library, Taktilo where people stop.
- 2026-12-21 – **TuxGuitar files** (P8, package `format-tuxguitar` 1.0.0): TuxGuitar 2 saves `.tg` as a ZIP with
  `version.txt` and `content.xml` – read by an own reader: measure headers (meter, tempo), the key (sharps 1–7, flats
  8–14), channels (bank 128 or MIDI channel 10: drums), tracks with their strings (string 1 the highest) – guitars and
  basses as tabs, the rest as notes from string and fret, ties (`tiedNote`) joined. Fixtures saved by TuxGuitar 2.0
  (installed here) from our riff.gp5 and a GP5 Tonwerk wrote – which TuxGuitar opened. Found on the way: our GP5
  writer put a tied drum on another string, and Guitar Pro ties by string – fixed; and alphaTab's import made a note
  and its tie two strokes – now one note (`scoreToProject`); alphaTab's own GP5 reader still links drum ties to the
  wrong drum (its bug). Split off: TuxGuitar 1.x files (binary) and Power Tab (no program here writes `.ptb`).
- 2026-12-21 – **ABC tunes** (P8, package `format-abc` 1.0.0): an own reader and writer for ABC 2.1 – the first tune of a
  file: header (title, composer, meter, unit, tempo, key with its mode), voices with `%%MIDI program` and channel 10
  as drums, accidentals that hold to the end of the bar, octaves, lengths, rests, chords, ties, broken rhythm,
  tuplets, chord symbols, `w:` lyrics, inline fields. Simple: a tune pasted as text opens as ABC (it is one when it
  has `X:` and `K:`), else as a text tab; pro: every voice, and **Save as … › ABC** (the writer reads the score through
  the alphaTab service, so the package bundles nothing of alphaTab). Own parser instead of abcjs: plain text, our
  model straight away, nothing to bundle. Found by the test: the key in the header held only for the last voice
  named there. shortcut: repeats once, no ornaments or grace notes; writing snaps triplets to sixteenths.
- 2026-12-21 – **Music sources** (asked for by the maintainer): `docs/wiki/music-sources.md` – where to download scores,
  tabs, chord sheets, MIDI, karaoke, play-alongs, stems, recordings, samples, instruments and datasets, free and paid,
  with licence, how each gets into Tonwerk and whether it has an open API; the best candidates for `source-*` plugins.
  Tonwerk fetches from none of them itself.
- 2026-12-21 – **Saved for MuseScore** (P8, `format-musescore`, second part): an own `.mscx` writer from the alphaTab score,
  in a `.mscz` with its container – a part per track, MuseScore's nearest instrument by MIDI program (ids from
  MuseScore's own instruments.xml), so MuseScore picks its own sound again (MuseSounds where installed); tabs as tab
  staves with strings and frets, drums as the drum set; ties as MuseScore's spanners with their distance. Simple mode:
  "For MuseScore". Checked by hand: MuseScore 4.5 opened both of our files and saved them again with the same parts,
  notes, ties, tab, lyrics, chords, tempo, meter and key. shortcut: concert pitch, one voice; the MuseSounds an
  opened score had chosen are not kept (MuseScore chooses again per instrument). MuseScore's command line crashes on
  exit after writing – the files are complete.
- 2026-12-21 – **MusicXML tabs as tabs** (P8, `format-musicxml`): a tab part is written with the TAB clef; MuseScore
  4.5 now makes a tab staff of it, with the right tuning (before: a plain staff, tuned an octave high). Checked the
  whole way once by hand: riff.gp5 → our MusicXML → MuseScore → our MuseScore reader gives the same bars, strings and
  frets. Found by it: drum staves have strings in alphaTab – the writer gave drums a tuning and frets; now it does not.
- 2026-12-21 – **MuseScore files** (P8, `format-musescore` 1.0.0, first part): `.mscz` (ZIP, the score the container
  names) and `.mscx` opened by an own reader – each part a track (its staves together): with strings a tab (`fret`,
  `string`, string 0 the highest), percussion the General MIDI kit, else notes; ties (`Spanner type="Tie"`) as one
  note, tuplets, chord symbols (root and bass as tonal pitch classes), lyrics with syllables, dynamics, accents and
  staccato, tempo (quarters a second), meter, key (`concertKey`). Sound: the part's MIDI program. Fixtures made by
  MuseScore 4.5 itself from our riff.gp5 and a MusicXML file Tonwerk wrote – which showed MuseScore opens our MusicXML
  (chords right), but takes our tab as a plain staff: MusicXML has no TAB clef from us yet. Glossary: MuseScore.
- 2026-12-21 – **GP5 and GPX export** (P8, `format-guitarpro`, `alphatab`): an own Guitar Pro 5 writer (version 5.10),
  laid out after what alphaTab's reader expects – header, MIDI channels, bars with meter and key, tracks with tuning,
  capo and channel, beats with chords and tempo changes (mix table), notes with ties, dead notes and techniques. Parts
  without tab go on seven strings an octave apart, drums by their General MIDI number. GPX is alphaTab's GPIF score in
  an uncompressed BCFS container. Pro mode only ("Guitar Pro 5 (.gp5)", "Guitar Pro 6 (.gpx)"); simple mode keeps "For
  Guitar Pro" (GP7). GP3/GP4 left out – whatever opens them opens GP5. Round trips: the GP5 riff comes back bar for
  bar from both. shortcut: one voice, seven notes at once, no lyrics, repeats or markers in GP5.
- 2026-12-21 – **MusicXML export** (P8, `format-musicxml`, `alphatab`): an own writer from the alphaTab score (alphaTab
  only reads MusicXML) – a part per track, notes, rests, ties, tempo, meter, key, chord symbols (`harmony`, the symbol
  as the kind's text), lyrics with syllables, tabs (`staff-details` tuning and capo, `technical` string and fret),
  drums as unpitched General MIDI instruments. Lyrics and the song's chords now go into the score, so GP7 gets them
  too. Simple mode: "For other notation programs (MusicXML)". Round trips through alphaTab's reader: melody, GP5 tab,
  drums. shortcut: of the tab techniques only ties are written.
- 2026-12-21 – **Save as** (P8, `library`, `alphatab`, format plugins): a song of the library saved for another program –
  simple mode names it (“For Guitar Pro”, “As MIDI, for any music program”), pro mode lists every writer (alphaTex too).
  The writers go project → alphaTab score → alphaTab’s GP7, alphaTex and MIDI exporters; the score now holds tab tracks
  too (tuning, capo, strings, frets, chords, techniques). A writer’s failure is `format.notWritten`. Round trips in
  `writeProject.test.ts`: GP5 → GP7 and alphaTex give the same bars back, MIDI the same pitches. `docs/formats.md`
  begun. shortcut: MIDI notes on a sixteenth grid (through the score).
- 2026-12-21 – **P7 done, P8 broken down** into tasks: saving first (the writers alphaTab has), then MuseScore,
  the other readers, SoundFonts and articulations, audio codecs, print, free libraries, WAM, and the acceptance.
- 2026-12-21 – **P7, acceptance** written as a browser test (CI): `studio.acceptance.spec.ts` – a rock beat from the
  beat maker, through the song in two parts; a guitar recorded over it with a generated voice as the microphone; in the
  clip launcher the jam recorded – part 2, then part 1 – and kept from bar 17 on, two clips and two parts more; one undo
  takes the jam out, the guitar stays. Played through in Chrome before (without the voice): 16 clips, 18, then 16 again.
- 2026-12-21 – **The jam into the arrangement** (P7, `clip-launcher`, second part): recording keeps a copy of the runs of
  each column and every launch and stop, from the bar that plays (or the first launch). Kept, the jam goes after the end
  of the song – a clip for each run, a part (section) for each scene launched, a stop of all ending one – in one undo
  step; nothing in the song is overwritten, so no choice is needed. A scene started just before keeping gets a bar at
  least. While recording the clock keeps going, so a pause is part of the jam. Bars counted in the meter at the start.
- 2026-12-21 – **Clip launcher** (P7, `clip-launcher`, first part): the grid is made from the song each time – its parts
  are the scenes, its instrument tracks the columns – so no clips are copied and nothing has to be kept in step. A scene
  (simple mode) or a single slot (pro mode) plays over and over; launched while others play, it begins on the next bar,
  and so does a stop. It plays in the tempo and meter at the song's start, straight to the master (past faders and
  effects); audio tracks are not in the grid yet. Studio button **▦ Jam**, glossary “Scene”.
- 2026-12-20 – **MuseScore and MuseSounds in the plan** (asked for by the maintainer): `.mscz`/`.mscx` import and export (P8);
  of MuseSounds the choice of sound in a score, since its libraries are closed; its playing of articulations as an idea.
- 2026-12-20 – **Recordings as loops** (P7, `loops`, second part): in pro mode a recorded clip is kept as a loop, a copy cut to
  whole beats (64 at most). Laid into a song it is stretched to the tempo of each place and moved to the key, both in one
  go (`recorded.ts`); a switch leaves the pitch of a beat alone. What is made is a recording named after loop, length and
  semitones: made once, kept through cutting and copying, and moved again when the key changes. Limit: after a later change
  of tempo `audio.followTempo` makes a recording like any other of it, which no longer follows the key. Fixed on the way: the
  tempo of a song without recordings was remembered as the one they were made for, so later ones were stretched wrongly.
- 2026-12-20 – **MIDI effects** (P7, plugin `midi-effects`, “Note helpers”): no wrong notes, chords from one key, arpeggiator.
  They sit between the notes and the instrument (`InstrumentTrack.noteEffects`, commands `noteEffect.add/.set/.remove`), so
  clips stay as played; an effect is a pure function from notes to notes, registered with the new service `noteEffects`.
  One place applies them (`notesIn`) for playing, export and freezing; live, `LiveKeys` turns one key into several, and
  runs an arpeggio on the song's clock or its own. Simple: a switch and a kind each; pro: a row of eight with every knob.
  Not done: turning what they play into notes of the clip. Glossary: arpeggio (125 terms).
- 2026-12-20 – **Screenshots stay when nothing changed**: `npm run screenshots` compares and writes only pictures with
  something new to see; it waits for the whole page, without service worker and with Taktilo standing still.
- 2026-12-20 – **The band, and loops that follow the chords** (P7, plugin `session-players`): drummer, bassist and pianist in
  five styles, each three lines from plain to busy; simple: on/off, style and one pad (new `TwPad`); pro: each on their
  own, fills, swing, laid back. One engine in the core for both: `theory/phrase.ts` plays a line of steps over any chords
  (held notes again when the chord changes, slash basses, leading notes, bars of any length). New: `NoteClip.made` – which
  plugin made a clip and how; `noteClip.setNotes` takes it away, so what somebody changed is never played over. Chords
  changed in the studio go through `studio.changeChords`, which lets loops and band follow in one undo step. Loops are no
  longer told apart by name. `songParts` and `layClips` are shared by beat maker, loops and band. Glossary: laid back
  (124 terms).
- 2026-12-20 – **CI green again**: 12 browser tests were red since 2026-12-12, so 0.5.0 was never released. All were the
  tests' fault: an old number of tiles, the bare mouse outside the window or on a message (`test/e2e/mouse.ts` scrolls first),
  pages loaded anew before the song was saved, and two wrong expectations. New screenshots of the studio pages.
- 2026-12-19 – **Chords of the song** (P7, studio + core): `project.chords`, a map of changes like the tempo map and not a
  track, as it makes no sound; each chord goes on until the next, the same one twice is one. `chords.ts` (pure): written
  over a stretch, repeated to the end, as text and back (`C | Am | F G | %`, ChordPro, chords over words, the German H).
  Commands `chord.set`, `.remove`, `.write`; bars that move, are copied or go take their chords along (`timeEdit.ts`).
  Simple: the chords of the key, tap after tap a bar further; pro: the diminished one and the text. `useSongKey` is the
  key select for the studio and the loops. Open for the session players: who follows the chords (loops do not yet).
- 2026-12-19 – **Loops, first part** (P7, plugin `loops`): 28 loops written as steps over chords (`loops.ts`, pure), so tempo
  and key cost nothing and no audio is bundled. Each mood is four chords that all its loops play, so they go together;
  all are diatonic in C major / A minor and shifted by the key (minor: its relative major). `preview.ts` plays one
  without touching the song: by the song's `stretches` while it plays, by its own clock else. `loops.add` repeats it
  through the song, a part or the studio's loop on the track with its sound; other loops there give way, also in the
  middle, played notes do not. New in the core: `project.setKey` and `songEnd` (shared with the beat maker). Recordings
  as loops need stretching and pitch: split off as a second part. Glossary: loop (123 terms).
- 2026-12-19 – **Song templates** (P7, plugin `templates`): Rock band, Hip-hop beat, Acoustic song, Podcast. A template is
  a short description (`songs.ts`) that `fill.ts` carries out through commands – `section.add`, `beat-maker.add` and
  `.through`, `mixer.smart`, `insert.add` with the effects' own presets – so no beat or effect setting exists twice, and a
  plugin switched off leaves only its part out. All of it is one undo step. The podcast's music is ducked by the folder
  of the voices. Pro: the open song (recordings on request) or a track as a template, in the plugin's storage. New:
  `track.addLike` in the core (a track set up like another, without its clips; sends and keys only to what is there) and
  `studio.arm`, so the red button records into the template's first track.
- 2026-12-19 – **Beat maker, second part: the beat through the song.** “Play it for the whole song” lays the beat out as
  clips to the end of the other tracks (16 bars alone), with a fill in the last half bar before each new part; parts are
  the sections, or eight bars. Pro: a beat for each part – A, a new variation, none. No link is stored: clips with the
  same name whose notes are the beat's (whole, cut short, with the fill) are the same beat, so a change reaches them and
  a clip edited by itself is left alone (`song.ts`, pure). New in the core: `NoteClip.name`, shown in the studio, and
  `noteClip.setAll`, which lays out an instrument track in one step (for loops and session players too). Glossary: fill
  (122 terms).
- 2026-12-19 – **P7 begins: the beat maker** (first part): tasks of P7 broken down. Plugin `beat-maker`: a grid on a note
  clip of a drum track (`GM_DRUMS`, so the first kit there is) – no pattern model of its own, so studio, mixer, freeze,
  export and undo know beats already. `steps.ts` is pure: rows by General MIDI pitches, a note belongs to the step it is
  nearest to (swing and hand-played notes too), tap sets, changes or clears, swing read from and written to the notes,
  one and two bars. The page loops the clip and gives the song its own loop back when left. `beat-maker.add` puts a beat
  into the open song (an empty one takes its tempo). In the studio “＋ Beat”, and clips of drum tracks open in the grid.
  Glossary: step sequencer, swing (121 terms).
- 2026-12-18 – **P6, acceptance** written as a browser test (CI): `studio.acceptance.spec.ts` – four tracks recorded with
  a generated voice as the microphone, the fourth over a loop, put together from three takes; ducking driven by the
  first track; mastered, exported at −14 LUFS; nine undos back to the empty song. Played through in Chrome before: each
  part of the guitar has the pitch of its take, −14.0 LUFS, and nine redos bring it all back. Found by it: once the
  sounds of a driving track were over, its key had no channels, and the ducking (or gate) listened to the track itself
  – music stayed quiet after the voice ended. Now silence that never ends is led into every driven key (`Channels`).
- 2026-12-18 – **Sampler** (P6): the plugin `sounds` offers its recordings as instruments for tracks (`sampler.ts`: piano,
  guitar, bass, banjo, ukulele): each note from the nearest recording, shifted, levelled, quiet 80 ms after its key. It
  lives there, not in `instruments-basic`, because plugins do not import each other. `InstrumentType` gained `prepare`
  (loads the recordings of the pitches; awaited before the song plays and before an export – then a missing one is an
  error, `sounds.notLoaded`) and `programs` (the General MIDI programs of imported files it plays: piano 0–7, guitar
  24–31, bass 32–39, banjo 105; all else stays with the synth). `instruments.forTrack` tells plugins what plays a track.
  New tracks still start with the synth.
- 2026-12-18 – **Export of a part, FLAC** (P6, `export-audio` part 3): a FLAC encoder of our own after RFC 9639 (`flac.ts`,
  no library): frames of 4096, fixed predictors of order 0 … 4, Rice codes in 16 parts, stereo as left/right or with the
  difference, constant and verbatim frames, both checksums, no MD5. No LPC, so files some percent larger than the
  reference encoder's. Tested by a small decoder in `flac.test.ts`, and bit for bit against Chrome's. A part: a section,
  the loop, or bars in pro mode; the whole song is rendered and cut, so what rings from before is in it, and the file
  is exactly as long as the part. Loudness is measured over the part. The command is now `export-audio.save` (`format`,
  `part`; was `export-audio.wav`). Glossary: FLAC (119 terms).
- 2026-12-18 – **Play in the mixer** (P6): the studio stops the song when it is left, and the mixer had no way to start
  it – the meters and “Record moves” could not be used from the UI. The mixer now has ⏮, play/stop and the time, over
  `song.play`/`song.stop`; at its end the studio plugin takes the song back to the start, as before. Leaving the mixer
  stops it.
- 2026-12-18 – **Mastering to a loudness** (P6): `fx-basic.limiter` is now an audio worklet (`limiterCore.ts`) with 1.5 ms
  look-ahead: the gain each sample allows (its peak 4× oversampled), released over 100 ms, its lowest held and averaged
  over the look-ahead, so it has arrived when the peak comes out; the sound is late by about 1.6 ms. Its knobs follow no
  lines of automation any more. `mastering.run` renders the song through a chain (`player.render({ masterInserts })`),
  measures it and turns the limiter's gain until it is within 0.2 LU of the target (five renders at most), then puts
  the chain on the master with `mastering.set` – only that is an undo step, so a change made meanwhile keeps its own.
  Loudness by character (−14, −14, −10 LUFS), chosen in pro mode. `measureLoudness` moved to `src/analysis/`, in the
  plugin API. Fixed on the way: effects in worklets (gate, ducking) get their knobs when they are made, and an export
  waits for them to join – a song of instruments only could be rendered without them.
- 2026-12-17 – **Loudness on export** (P6, `export-audio` part 2): `measureLoudness` after ITU-R BS.1770-4 / EBU R128
  as a pure function – K-weighting as two biquads for any sample rate (coefficients after libebur128), the energy of
  each 100 ms, of which 400 ms blocks (4, gated at −70 LUFS and −10 LU: integrated) and 3 s windows (30, gated at
  −70 LUFS and −20 LU, 10th to 95th percentile: range) are sums; true peak 4× oversampled with a windowed sinc over 12
  samples, skipped between two samples under a quarter of the peak. Checked against EBU Tech 3341 (1 kHz at −23 dBFS
  = −23 LUFS) and 3342 (−20/−30 LUFS = 10 LU). Export: a target (Streaming −14, Podcast −16, Broadcast −23 or as it is);
  the gain is the target minus the measured loudness, but never more than brings the true peak to −1 dBTP – then it
  says how far under the target the song stayed and points to the mastering. Stems by the same gain. The command
  `export-audio.wav` takes `target` and returns the loudness. Glossary: LUFS, true peak. Not yet: the limiter driven
  to the target, ranges, FLAC (third part).
- 2026-12-17 – **Mastering** (P6): the master has effect slots of its own (`Project.masterInserts`), between the mix
  and the master fader; `insert.add/set/remove` reach them as the track `master` (`MASTER` in the plugin API), never
  driven by a track, without lines of automation. A stem is exported without them. New effect `fx-basic.limiter`: a
  drive and a ceiling – the compressor node with a hard knee, ratio 20 and no attack; its own make-up gain (spec:
  (1 / gain at full scale)^0.6) is taken back on its output. Plugin `mastering`: `mastering.set` replaces the
  master's effects with the chain of a character (Clear, Warm, Loud: EQ → compressor → limiter) or takes them off,
  one undo step; the page shows which character the master is at (or "own settings"), in pro mode the chain knob by
  knob, and leads to the mixer, whose master strip now has its insert slots. Glossary: limiter, mastering. Not yet:
  the target loudness and a look-ahead true-peak limiter (with the loudness part of `export-audio`).
- 2026-12-17 – **Smart controls** (P6): one model for both faces – `Track.controls`, a knob (0 … 1) mapped to volume,
  pan or knobs of the track's effects, each between two numbers. `control.add` (it starts where its first target is),
  `control.set` (turning writes the targets; one undo step a turn), `control.remove`; an effect taken out leaves its
  maps. A line `control:<id>` moves every target in the player (`reach`), and the effect leaves those knobs to it.
  Simple mode: Brightness, Warmth, Punch, Room in the mixer – `mixer.smart` puts the effect it needs on the track the
  first time and makes the control behind it, one undo step. Pro mode: own knobs mapped in a dialog; their lines in the
  studio and written while the song plays. Sliders, not round knobs: the UI library has them, and they are easier to
  reach by keyboard and finger. Glossary “Smart control” (114).
- 2026-12-16 – **Freeze** (P6): the project only says `Track.frozen`; the audio is a file the player keeps aside
  (`src/player/freezer.ts`), so nothing is locked and no archive grows. It is used while it matches what it was made of
  (clips, instrument, effects and their lines, trim, phase, tempo); after a change the track plays live, and it is made
  anew a second after the last change, only while nothing plays. Made before the fader: fader, pan, sends, mute, folder
  and lines of volume still work. Played by hand or through the microphone a track gets its effects back. Simple mode, by
  itself: when the audio clock falls 0.1 s behind the clock on the wall within 5 s, the track with the most effects or an
  instrument is frozen for this session once the song stops; at the next stutter another one. Not for buses, folders and
  tracks with an effect that listens to another track. An export never uses the files.
- 2026-12-16 – **Folder tracks** (P6): no new kind of track – a folder is a bus with `folded`, a track in it names it in
  `folder` and plays through it instead of straight into the master. So fader, effects, automation and VCA came for free;
  a folder may also send to buses, but is none to send to, and folders do not lie in folders: no loops (`feeds` follows
  the folder too). Its mute and solo are those of its tracks. `folder.add`, `folder.put`, `track.set` `folded`; the tracks
  in a folder follow it in the list, and stay when it is deleted. Studio: 📁 at a track, ▾ folds, a folded row shows a thin
  line per track. Glossary “Folder” (113). Shortcuts: folding is an undo step; a track exported alone leaves out the
  effects of its folder, as it does those of buses.
- 2026-12-15 – **Pitch correction per note, second part** (P6): `audio-tools.tune` takes `length` per note (0.25–4 times
  as long), `audio-tools.notes` says how long each can get (`longest`). Not as first planned with the rest moving: the
  pause after the note gives or takes the time, so every other note stays where it was sung, in time with the other
  tracks. The last 100 ms before a note are never touched (its consonant, the start of the tone); sung without a pause a
  note cannot grow, and a shorter one leaves silence. PSOLA does it in the same pass: a time map (`sourceOf`) says which
  grain comes where, so there are no cuts to hide. Pro only: − / + 10 % a note, the bars show it.
- 2026-12-14 – **Pitch correction per note, first part** (P6): `audio-tools.notes` hears the sung notes of a clip
  (YIN every 10 ms, runs without a jump of more than 0.7 semitones, at least 50 ms; each at its median pitch) and
  `audio-tools.tune` moves them – `amount` of the way to the nearest semitone, drift and vibrato out by `straighten`,
  single notes by `move` – with PSOLA (grains of two periods, the period from the pitch track), so the voice keeps its
  colour and audio between notes stays exactly as it was. Grains of fixed length were tried first: small moves washed
  out. Simple: a slider “In tune” (10–100 %); pro: the notes as bars, each ± a semitone and “Straight”. Glossary
  “Pitch correction” (112). Shortcut: PSOLA marks a period apart, not on the voice's pulses. Lengthening a note is the
  second part.
- 2026-12-14 – **Tempo map, third part: smart tempo** (P6): `audio-tools.smartTempo` hears the attacks of a take
  (the onset detector), finds the steady pulse they keep (60–180 a minute; of half and double the one nearest 120) and
  follows it beat by beat, each pulled to a near attack; the clip moves so its first beat is on the nearest bar, each bar
  it covers gets the tempo it was played in, the clip keeps its speed (`fixedTempo`) and other recordings follow. Simple:
  “Tempo follows this take”; pro: which attacks count, and in the tempo list each change ±1 BPM to correct it. Glossary
  “Smart tempo” (111). Shortcuts: one tempo a bar; the first attack is the first beat (a pickup is not known).
- 2026-12-14 – **Tempo map, second part: recordings follow** (P6): `tempo.set` and `tempo.remove` keep the tempo map
  the recordings were made for (`Project.followFrom`); the new core command `audio.followTempo` stretches each clip
  (WSOLA, now in the core as `src/audio/stretch.ts`, used by the audio tools through the plugin API) to the beats it
  covered, its pitch kept – the stretched audio a recording of its own in the clip's place, the clip's id, gain and fades
  kept – and forgets the old map; one undo step. The studio runs it 0.7 s after the last tempo click, with a note while it
  works. Pro mode: “Follows the tempo” on the chosen clip (`clip.set` `fixedTempo`). Checked in Chrome: 4 s of 220 Hz at
  120 → 115 BPM became 4.174 s at 220 Hz; a clip set not to follow kept its length; 375 px. Shortcut: one factor a
  clip, so across a ramp its middle is a little off.
- 2026-12-14 – **Tempo map, first part** (P6): `TempoEvent.ramp` – from there the tempo glides evenly to the next
  change; the timeline works out a ramp's time as the integral of 1/bpm (a logarithm, and back by its exponential), and
  everything that asks it (transport, click, player, notes, ruler) follows without a change of its own. Commands
  `tempo.set` (a change at a tick or the one there; a drag one undo step) and `tempo.remove` (not the first). Cutting
  time inside a ramp keeps it gliding from the tempo reached there. Studio: “From bar n: − 120 +” at the playhead
  (simple), the list of changes with “Glide to the next” and “Remove” (pro); a note that recordings keep their speed.
  Checked in Chrome: 100 BPM from bar 3, a ramp from 120 making bars 1–2 grow from 83.5 to 91.5 px, 96 px at 100 BPM;
  375 px (the list shows “BPM”, short).
- 2026-12-14 – **Audio tools, third part: on the beat** (P6): command `audio-tools.quantise` – the core's onset detector
  (spectral flux, now in the plugin API, windows of about 21 ms at any rate) finds the attacks of a clip; it is cut there
  and each piece moved to the nearest line of the grid, ending where the next one now begins, 5 ms fades at the cuts;
  one undo step. Simple mode: “On the beat” on the studio's grid (none: quarter beats); pro mode: the grid and which
  attacks count (soft, clear, hard). Checked in Chrome with four plucks at 0.02, 0.48, 1.03 and 1.51 s at 120 BPM: pieces
  on beats 1–4, cut 3–4 ms before each attack; 375 px. Not done: the very first note stays where it is (the clip's start
  is its piece's start), and pieces moved apart leave short gaps.
- 2026-12-14 – **Audio tools, second part: tempo and pitch** (P6): own code in `audio-tools/dsp.ts` – a time stretch
  by WSOLA (Hann windows of 40 ms laid half over each other, each moved up to ±12 ms to where it fits best; the search
  compares every fourth sample), pitch as a stretch read faster or slower (linear between samples). Commands
  `audio-tools.tempo` (50 … 200 %) and `audio-tools.pitch` (−12 … 12 semitones): the result is a recording of its own in
  the clip's place, one undo step. Simple mode: “Slower”, “Faster” (10 %), “A semitone higher / lower”; pro mode: any
  step from the lists. Checked in Chrome with 4 s of 220 Hz: 90 % → 4.44 s at 220 Hz, +1 → 233 Hz at the same length;
  86 ms for the tempo; 375 px. Shortcuts: on the main thread (a worker when long songs stall), linear resampling, and
  each step works on the last result, so many steps on one clip lose a little each time.
- 2026-12-14 – **Audio tools, first part** (P6, plugin `audio-tools` 1.0.0): on the chosen recording in the studio
  “Louder to the top” (normalise: the clip's gain, no new audio; pro: −0.1 … −6 dB), “Backwards” (a reversed copy of the
  audio takes the clip's place, the recording stays), “Cut out the quiet” (a clip for each stretch louder than the
  threshold, pauses under 250 ms kept, 20 ms of room and 5 ms fades at the cuts; pro: −60 … −30 dB). Each one undo step:
  plugin commands built of the core's `clip.*`, which merge into one transaction. The studio shows them when the plugin
  is on. Glossary: “Normalise” (110 terms). Checked in Chrome with a tone, a pause and a fading tone at 0.25: +11 dB,
  two clips at 0–1.02 s and from 1.98 s, undo to one, the reversed audio fading in first; 375 px.
- 2026-12-14 – **Snapshots, second part: the `.tonwerk` file** (P6): “Save as a file” on the snapshots page downloads
  the song with all its recordings (and in pro mode, if chosen, its snapshots and theirs) as one ZIP: `tonwerk.json` and
  `audio/<id>.wav`. “Open a song from a file” in the studio's song list: choose or drop one, it becomes a new song and
  opens. A small ZIP of our own in `src/shared/zip.ts` (stored when written, stored or deflated when read through the
  browser's `DecompressionStream`; no ZIP64) – no new library. Core: `store.file`, `store.put` (a plain id and our own
  WAV only, `audio.invalid`; one already there stays), command `project.import` (checked like a loaded project, a new
  id). Checked in Chrome: saved, the song and its recording deleted, the file dropped – the song back with its 48 000
  frames and its snapshot; a wrong file says so; 375 px. Learned: the ZIP holds the recordings as files of the store, read
  when the download starts – so it must not be kept for later.
- 2026-12-14 – **Snapshots, first part** (P6, plugin `snapshots` 1.0.0): “📌 Snapshots” in the studio – keep the song
  under a name, go back to it, delete it; pro mode renames. Kept in the plugin's storage, not in the song, so undo stays
  light. Going back is the new core command `project.restore` (everything but the id, checked like a loaded project,
  undoable). Recordings stay as long as plugin data mentions them (`mentions` reads `pluginData` too); snapshots of songs
  that are gone are cleared at the start (`prune`), so their recordings can go. Glossary: “Snapshot” (109 terms).
  Checked in Chrome: kept, two tracks added, back to one, undo to three; renamed in pro mode; 375 px.
- 2026-12-14 – **Routing, fourth part: monitor section** (P6): how the mix is heard, only in the live player – never in
  the project, never in an export (`ListenNode` between the channels and the speakers; command `listen.set`, not
  undoable; reactive state from `player.listening()`). Simple mode: “Check in mono” (left and right as one: a gain of
  one channel, explicit, the browser mixes them). Pro mode: “Quieter (−20 dB)” and 🎧 on each strip – that track alone,
  soloed in the player only, the song's solos untouched (solo in place stays the S button). Switches that are on show in
  simple mode too, and everything goes back when the mixer is left, so the studio never plays dimmed or one track alone.
  Glossary: “Mono” (108 terms). Checked in Chrome: the switches, 🎧, the song's solos untouched, the reset; 375 px.
  The sound itself is checked by a unit test of the nodes, not by ear.
- 2026-12-14 – **Routing, third part: VCA faders** (P6): `Project.vcas` (name, level, mute) and `track.vca`; commands
  `vca.add`, `vca.set` (a drag one undo step), `vca.remove` (its tracks keep their own levels), `track.set` `vca`. The
  channels add a VCA's level to each of its tracks and mute them with it; a line of volume automation gets the VCA's
  level on top. Pro mode only: VCA strips after the buses, “+ VCA”, and at the top of each strip the VCA it follows;
  simple mode shows none. Glossary: “VCA fader” (107 terms). Checked in Chrome with an offline render of two tracks of
  0.3: 0.30 at −6 dB on their VCA, 0 when it is muted, 0.60 at 0 dB; 375 px (the VCA's slider was too wide in its column,
  put in a row like a strip's). Not done: a VCA moved while a line of automation plays is heard from the next window.
- 2026-12-14 – **Routing, second part** (P6, plugin `routing` 1.0.0): a page “Where the sound goes”, opened from the
  mixer. Simple mode: a sentence per track (“Voice → Mix · Reverb”, “Ducking – driven by Voice”); pro mode: a matrix,
  a row per track and a column per bus, a tap switches a send (`send.add` / `send.remove`, so a loop is still refused),
  the last column the effects other tracks drive. Trim (−24 … 24 dB) and phase per track (`track.set` `trimDb`,
  `phase`; the input gain of the channel, a negative gain turns the phase), shown at the top of a strip in pro mode.
  Glossary: “Trim”, “Phase”, “Routing” (106 terms). Checked in Chrome: the sentences, a send switched in the matrix,
  trim +6 dB and phase in the mixer; 375 px.
- 2026-12-13 – **Routing, first part: sidechain** (P6): an effect may listen to another track (`EffectSlot.key`,
  `insert.set` with `key`; the effect's `key` input, fed from that track after its effects, before its fader). New
  effect “Ducking” (`fx-basic.duck`, a worklet: quieter by an amount while the key is louder than a threshold); the gate
  opens by a key too. Simple mode: add Ducking, choose “quieter while … plays”; pro mode: the knobs. A key or a send that
  would make the sound go round is refused (`feeds`, `insert.loop`); a removed track drives nothing any more. The two
  worklet effects share one maker (`workletEffect`). The compressor stays the browser's: it cannot take a key. Fixed on
  the way: the “+ effect” select now shows its prompt again after adding. Checked in Chrome by an offline render: music
  0.30 without the voice, 0.075 (−12 dB) while it plays, back after it; 375 px. Glossary: “Ducking” (103 terms).
- 2026-12-13 – **Range editing, third part: punch in and out** (P6): with a loop and an armed audio track, “Only redo
  the loop” records just those bars: the song plays from a bar before (pro mode: none, one or two), the recording goes
  into the track over the loop's bars and stops by itself 0.1 s after them, then the song waits at the start again.
  Command `clip.punch` (core): what played there gives way, each edge crossfaded over 10 ms (the recording and the old
  clips reach half of it over the edge); stopped early, only what was recorded goes in (`punchAt` finds the moment in
  the recording). Checked in Chrome with an 880 Hz tone as the microphone over a take of four tones: the take cut at
  4.005 s and from 7.995 s, the new clip 3.995–8.005 s, 10 ms fades, the stop by itself; pro choice of bars; 375 px.
  Not done: punching into a track's takes (the punch goes into what plays; choosing a take again brings that back).
- 2026-12-13 – **Range editing, second part: song parts** (P6): a row of parts under the ruler (`ArrangeSections`).
  Simple mode: “+ Part” with a kind (intro, verse, chorus, bridge, solo, outro) puts four bars at the playhead, up to
  the next part; drag a part or move it by the arrow keys (past a whole neighbour), copy it behind itself, delete it with
  its music, loop it. A dropped part never lands inside another (`dropAt`). Pro mode: the loop becomes the part, the name
  is typed. Commands `section.add` (no overlaps), `section.rename`, `section.remove` (the name only), core; the music
  moves with `time.move`, which now keeps the ids of what it moves (copies get new ones), and inserting time no longer
  stretches a part that ends there. Checked in Chrome: chorus dragged before the verse with its recording, keys, copy,
  delete, a solo from the loop renamed; 375 px.
- 2026-12-13 – **Range editing, first part** (P6): time over every track in whole bars – commands `time.remove`,
  `time.insert`, `time.move` (with `copy`), core (`project/timeEdit.ts`): clips that run over an edge are cut there
  (audio by samples, notes by their clip), and with them move takes, comp parts, automation points, lyrics, markers,
  sections, keys and tempo changes; the tempo of each bar goes with it. In pro mode the studio shows these tools over the
  bars of the loop (`RangeTools`), the loop then lies over the bars where they went; the studio now knows the mode
  (`studio.pro`). Whole bars keep the meter right: a song with meter changes or tab and chord tracks is refused for now
  (`time.unsupported`, a `shortcut:` in the code). Checked in Chrome with four tones a bar on a take: moving bars 2–3
  behind bar 4 gave 220, 550, 330, 440 Hz in the track and its take, copying and removing as expected, undo; 375 px.
- 2026-12-13 – **Takes, second part: comping** (P6, plugin `takes`): a swipe over a take on the takes page plays that
  time of the song from it. The track keeps its comp as parts (`comp`, take and ticks; `paint` cuts what lay there and
  joins neighbours of one take), and its clips are built from them (`compClips`): where two parts meet, each reaches
  half a crossfade over the edge and fades, 20 ms unless pro mode sets 0–200 ms (`takes.fade`, one undo step while
  dragging). Commands `takes.comp`, `takes.fade` (core); choosing a whole take ends the comp; a removed take's time goes
  to its neighbour, so no silence is left. Checked in Chrome with three tones as takes: two swipes gave five parts, the
  clips at the right places of their recordings with 20 ms fades; 80 ms in pro mode; desktop and 375 px. Not done:
  dragging an edge by hand (swipe again instead), a keyboard way to pick a part (a whole take can be chosen by button).
- 2026-12-13 – **Plan: ideas from Logic Pro** (asked for by the maintainer): only what the plan lacked, each with a
  simple and a pro face (role models, 7.6 table, 7.7, P6 tasks, phase table). Not taken twice: Live Loops, step
  sequencer, stem splitter, swipe comping and arrangement markers are already planned under other names.
- 2026-12-12 – **Takes, first part** (P6, plugin `takes` 1.0.0): a loop in the studio (🔁, four bars from the playhead;
  Shift + drag on the ruler chooses the bars); recording over it starts at the loop and makes a take a pass – all from
  one recording file, each a part of it (`passesOf`), into the armed track or a new one. A track's `takes`, the chosen
  one copied to its clips (`takes.add/choose/remove`, core). The plugin shows the takes as waveforms to listen to and
  choose. The waveform moved to the UI library (`TwWaveform`, `wavePath`) for both. Checked in Chrome with a generated
  tone changing every two seconds over a one-bar loop: takes of exactly 2 s with 220, 330 and 440 Hz, the last one
  playing; choosing another on the takes page put its part in the track.
- 2026-12-12 – **Automation, second part** (P6): lines for effect knobs (`insert:<slot>:<knob>`); an effect says what a
  knob moves by turning it through `knob()` (fx-basic) – `Effect.params(id)` – and leaves automated knobs alone in
  `set(params, automated)`, so that a line is never overwritten. Knobs without an audio parameter (the gate's, reverb
  size, drive, phaser centre and sweep) are `automatable: false`. Moves recorded in the mixer (**Record moves**):
  while the song plays, `automation.write` replaces what lay under a move with points, a new line keeps the value it
  had before; a pass is one undo step. Removing an effect removes its lines. Measured in Chrome: an amp's level drawn
  from 0 to −24 dB over 4 s fell 6 dB a second, a knob turned by hand left the line alone; a fader moved in four steps
  while playing wrote four points, a second pass replaced only what lay under it. Found by that check and fixed: each
  turn first cleared everything since the move began – only the steps between turns give way now.
- 2026-12-12 – **CI red, one test**: the glossary held 102 terms, not 103 – `pitch-trainer` registered “Cent” under the
  tuner's id (`cent`, so one replaced the other) and “Interval” a second time (`learn-interval`). Both taken out of
  `pitch-trainer`: 101 terms. Lesson for the wiki: look for a term before adding one.
- 2026-12-12 – **Automation, first part** (P6): a track's `automation` – lanes of volume (dB) or pan, points straight
  from one to the next (`project/automation.ts`); a lane with points wins over the fader's value. The player ramps the
  fader and pan nodes stretch by stretch: set where the song jumps (start, seek, loop), ramped to the line's value at
  each stretch's end so that nothing steps at window seams; volume followed every 50 ms, a straight line in dB being a
  curve in gain. The export does the same from 0. Drawn in the studio over the track's row (〰): press adds, drag
  moves, keys change and delete. Command `automation.set` (one undo step a drag).
- 2026-12-12 – **Hit the note, acceptance** written as browser tests (CI): `pitchTrainer.spec.ts` – a round of ten, eight
  sung 12 cents off (hits) and two 80 cents off (missed, "80 cents off"), then 8 of 10; and "any octave" sung an octave
  lower. The microphone is a voice the test controls (`test/fixtures/singer.ts`: `getUserMedia` gives an oscillator
  through a low-pass), since the notes asked for are random – Chrome's fake microphone plays one file. The same steps
  done by hand in the browser with the same voice: hits in 0.7–0.8 s, the miss after 10 s with "80 cents off".
- 2026-12-12 – **Hit the note** (plugin `pitch-trainer` 1.0.0, Stimmwerk, home tile): a note sounds (piano from
  `sounds`; the microphone is deaf meanwhile), sung or played it is judged by the tuner's pitch analysis – within ±50
  cents at the first level, ±30 after, held 0.6 s; missed after 10 s, with how far off. Levels: one note, any octave,
  intervals (second … octave, up and down), phrases of three in a major scale; ranges bass … soprano or an instrument.
  A round of ten counts its time and hits through the new `learnPath.practised()` (voice time for `learn-voice`).
- 2026-12-12 – **Effects, second part** (P6, `fx-basic`): chorus (two voices moving opposite ways), flanger, phaser (six
  allpass stages), distortion and an amp (both a soft clipping curve, 4× oversampled; the amp's valve slightly uneven,
  its speaker box made of filters – no impulse file). Audio tracks can be armed (🎙): the recording goes into them, and
  **Hear me** plays the microphone live through the track's channel (`player.monitor`) – the recording stays dry, so the
  amp can still be changed after. Measured in Chrome: every preset of the five renders finite and level-safe (peaks
  0.26–0.74 from a 0.4 sine), the chorus is wide (left ≠ right); hearing oneself through an amp: 0.54 on the meter, 0
  once off; a take went into the armed track.
- 2026-12-12 – **Effects, first part** (P6, plugin `fx-basic` 1.0.0): an effect register in the core (`src/effects/`,
  service `effects`, `paramsOf`); a channel is input → inserts → post → fader → pan, sends before the fader taken after
  the inserts; slots made, set, joined only when their order changes. EQ (three biquads), compressor (dynamics node and
  makeup), gate (worklet, `gateCore.ts`; the sound passes until it is loaded, an export waits for it), delay (feedback
  through a low-pass), reverb (convolver, impulse made in code from a fixed sequence – no file, no licence). Presets in
  plain words; in pro mode every knob in a dialog, a knob turned is one undo step. Commands `insert.add/set/remove`.
  An export lasts as long as the longest reverb or echo rings on (`EffectType.tail`). Measured: a click got its
  reverb tail, the gate took quiet noise down by 34 dB; the export of a reverb of 2.5 s was 2.51 s longer.
- 2026-12-12 – **Mixer** (P6, plugin `mixer` 1.0.0, studio's Mixer button): a strip for every track – meter with peak
  hold, fader (−∞ … +6 dB), pan, mute, solo, sends –, buses (new track kind `bus`), the master (`masterDb` in the
  project, so the export has it too). In the core: channels are input (mute/solo) → fader → pan → master, sends to buses
  before or after the fader, made anew only when the routing changes; `player.meters()`. Commands `send.add/set/remove`,
  `project.setMaster`. Undo: steps of one kind on one thing within 2 s are one (`merge` on a command) – a fader drag is
  one step. Only tracks send, only to buses: no feedback. Removing a bus removes the sends to it.
- 2026-12-12 – **Piano roll** (P6, plugin `piano-roll` 1.0.0): the notes of a clip on keys and time – drawn by a
  press, moved and lengthened by dragging (on the grid), velocity in a lane below, quantise and transpose (chosen
  notes, else all), keys for everything (arrows, `Shift` for octaves, `Del`, `Ctrl`+`A`, **Add note** instead of
  drawing). One new command, `noteClip.setNotes`, replaces a clip's notes: every tool is a calculation on them
  (`noteEdit.ts`). The grid moved to the core (`project/grid.ts`, plugin API) for both studio and piano roll; clip
  commands `move`, `copy`, `remove` take note clips too, and the studio chooses, moves and opens them.
- 2026-12-12 – **Planned at the maintainer's wish: a pitch trainer** ("Ton treffen") to practise hitting notes – see
  the task under "Next after P6".
- 2026-12-11 – **MIDI recording** (P6, `studio`): instrument tracks are added (`studio.addInstrumentTrack`, the synth
  first), armed with 🎹 and played live – screen keys or a MIDI keyboard – through their instrument (`player.hold`,
  `Instrument.hold`); the red button then records notes into the armed track, with count-in and click; starts snap to
  the studio's grid (new: quarter beats) when wished. A key's time is the audio clock less the output latency: what
  the player heard. `track.set` takes `instrumentId`. Checked in the browser with the screen keys and the test MIDI
  keyboard.
- 2026-12-11 – **Instruments, first part** (P6, plugin `instruments-basic` 1.0.0): an instrument register in the core
  (`src/instruments/`, service `instruments`); the player and the export play the notes of instrument tracks on their
  instrument (`player/notes.ts`), a MIDI program on the synth and General MIDI drums on the kit. The synth: oscillator,
  low-pass with its envelope, ADSR; the kit: tones and noise (a fixed sequence, so an export is the same each time –
  measured: the same up to 0.00003, the browser's rounding). New command `noteClip.add`; the studio shows note clips
  as a picture. Not yet there to the user: making an instrument track and putting notes in (next: MIDI recording).
- 2026-12-11 – **Audio files as tracks** (P6, `studio`): chosen (`useFileDialog`) or dropped on the song
  (`useDropZone`), decoded by the browser in an `OfflineAudioContext` at the song's rate – so they never need resampling
  –, stored like a recording, a track each from the position on; one undo step a file. A file the browser cannot read
  is told by name, the others still go in. Checked in Chrome with WAV (stereo, 44.1 kHz) and MP3 made by the browser
  test; M4A depends on the browser.
- 2026-12-11 – **Export audio, first part** (P6, plugin `export-audio` 1.0.0, studio's Export button): the open song
  as WAV in 16 bits (TPDF dither), 24 or 32 bits float, and a file for each track not muted. `player.render` (new
  service) plays the project into an `OfflineAudioContext` with the player's clips, fades and channels
  (`player/render.ts`, `shapeGain` shared). Measured in Chrome: the mix came out sample for sample as the clip; a
  muted track is left out of the mix but has its own file. Glossary: WAV, bit depth (90 terms).
- 2026-12-11 – **Arrange view, second part** (P6, `studio`): a chosen clip is trimmed at its edges (on the grid; its
  audio stays where it was in the song) and faded by the dots on top (freely); the fades show as a shade over the
  waveform. Keys: `Alt`/`Shift` + arrows for start/end, `I`/`O` for the fades. New command `clip.set` (start, offset,
  length, fades, volume), checked against the length of the audio. Checked in the browser by mouse and keys, desktop
  and 375 px.
- 2026-12-11 – **Arrange view, first part** (P6, `studio`): the tracks lie along the time, with SVG waveforms from the
  stored peaks, bar lines and the place in the song; clips are moved (mouse, touch once chosen, arrow keys; on the
  grid), split at the red line, copied, deleted. Commands `clip.move`, `.split`, `.copy`, `.remove`
  (`project/clipCommands.ts`). Found by its test and fixed: `track.remove` failed with more than one track –
  `filter` on a reactive array hands back Vue's proxies, which `structuredClone` (undo) refuses; now `splice`.
- 2026-12-10 – **Studio, simple mode** (P6, plugin `studio` 1.0.0, its placeholder is gone): the list of songs, a new
  recording, the red button, count-in, click, tempo (before the first track), mute, delete, undo. Each recording is a
  track of its own; the microphone runs since before the count-in, and the clip begins where the player heard the song
  begin (round trip measured, else what the browser says about its output). New in the core: `input.tap` (samples with
  their place on the audio clock), commands `clip.add`, `project.setTempo`. Leaving the page keeps a recording. Checked
  in Chrome with the app's own click as the microphone; `studio.spec.ts` (Chrome's beep) runs in CI. Open: volume per
  track (mixer), no real microphone, Safari or iPad tried.
- 2026-12-10 – **Project player** (P6, core, `src/player/`): the audio clips of the open project play along the song
  transport, with gain and fades, through a channel a track (volume, pan, mute, solo) that follows the project – undo
  and remote control included. Clips are scheduled in windows of 5 s, in whole frames; a source at another rate is
  resampled once and kept next to the original. Commands `song.play`, `.stop`, `.seek`. Measured in Chrome: 12 s came
  out bit for bit; that found and fixed one full-level sample at the start of each faded piece. Open: the song plays
  on past its last clip; sends and inserts (mixer, fx); Safari and iPad not measured.
- 2026-12-10 – **Timeline transport** (P6, core, `audio/songTransport.ts`): a song plays from anywhere, seeks, loops a
  range (kept in ticks, so it stays at its bars when the tempo changes) and counts in, also from mid-bar. Whoever
  sounds asks it for the `stretches` ahead, which already know the loop. The metronome clicks along (`inSong`) and
  always counts in; song and metronome stop each other (metronome-ui 1.0.4). `timelineOf` moved to `project/` and is
  part of the plugin API. Not wired to the open project's tempo yet – the project player does that (`setTimeline`).
- 2026-12-10 – **Audio store** (P6, core, `audio/store/`): recordings are written about once a second as 32-bit float
  WAV by one worker and read piece by piece, each with its waveform (`peaks.ts`). Nothing in the app records yet. A
  file nothing uses goes after 7 days, not at once: a crashed recording, or one running in another tab, is in no saved
  project. Reading is direct (no exclusive handle), so two tabs can play the same file. Checked in Chrome: 10 s stereo
  came back sample for sample; after a reload in mid-recording everything written was there. Not measured: Safari, iPad.
- 2026-12-10 – **Projects are kept** (P6, core): `projectSession` saves the open project a second after the last change
  (30 s at the latest, and when the app goes to the background), opens it again at the next start and saves it before
  another takes its place; a project nobody changed is not saved. One tab per project (`projectLock`, Web Locks): a
  second tab begins a new one instead of overwriting the first. New commands `project.list`, `.save` (Mod+S), `.open`,
  `.copy`, `.delete`; `.rename` takes an id. Checked in the browser with two tabs.
- 2026-12-10 – **ADR-007, the studio's audio** (P6): a song clock next to the metronome's transport; native nodes, no
  Tone.js; clips played in chunks of 5 s from OPFS; one chain per track built from the project, for playing and for
  offline export; recordings written while they run. Measured in Chrome before deciding: chunks equal the whole file
  bit for bit, but only from a start on a sample frame and at the context's sample rate – else every seam clicks –, so
  both are rules. An OPFS worker wrote 28 MB/s in small blocks (a mono track needs 0.2) and read 5 s in 3 ms. Not
  measured: Safari and an iPad.
- 2026-12-10 – **P6 planned**: 7.6 and the P6 row broken into 24 tasks in five blocks – foundation, one track from the
  red button to a file, more kinds of tracks, the mix, pro tools – so that something is usable after each. Found while
  planning: the open project is never saved (`projectRepo` has no caller), so autosave comes before any recording.
- 2026-12-10 – **P5 acceptance** written as browser tests (CI): `playAlongAccepted.spec.ts` – one MIDI song of our own
  (`test/fixtures/bandSong.ts`) on the guitar (generated plucks as the microphone), a MIDI keyboard and e-drums; four
  chords in levels 1, 3 and 5; "practise these bars" loops the worst bar and the next (by design) and judges only
  their notes – `playAlongSung.spec.ts`, the same song sung (Chrome takes one fake microphone per file), and
  `chordPath.spec.ts`, the first level of the chord path, after which the next opens. The same steps done by hand in
  the browser with the same simulated inputs: all as expected. Shared helpers: `midiKeyboard.ts`, `playAlongPage.ts`.
  Of P5 only the maintainer's chord recordings are open – with them, a real guitar is measured for the first time.
- 2026-12-10 – **Overview per instrument** (P5; the `progress` task is done): new data in the learner's progress –
  `skills` (per skill and day, how much was right; eight weeks kept) and `instruments` (seconds). `generateUnit` tags
  each exercise with its skill, and the unit player scores it: the endless training, skill paths and daily workout
  count through one place; written lessons count for the time only. `learn-path/overview.ts` works it out,
  `stats().instruments` offers it, `progress` shows a card each: minutes, accuracy by week, strongest and weakest skill
  (from five exercises, two skills), the paths. Time practised before has no instrument.
- 2026-12-10 – **Weekly challenge** (P5): a song of 32 notes from the curriculum's `challenge` (keys, range), seeded by
  the week's Monday (`learn-path/challenge.ts`), played in play-along – its points are the score. The score to beat is
  the best of the last week played on the instrument, 1500 before the first; kept in the learner's progress
  (`challenges`). `playAlong.open` got `onResult({ points, accuracy, fair })`: only fair runs count (first track, level
  5, full tempo, no wait mode, no loop) – in the wait mode every note is a hit. The difficulty is the player's choice.
  Checked in the browser: a fair run of 3650 kept, a wait mode run of 6800 refused.
- 2026-12-09 – **Daily workout** (P5; the `progress` task split in three): built in `learn-path` (`workout.ts`,
  `/learn-path/workout`), where generators, skill paths and weak items are; `progress` shows it through
  `learnPath.stats().workout`. Two warm-up exercises of a level passed (else the first), three to five of the next
  level of today's skill path – the paths take turns by day –, up to two weak notes the instrument has exercises for,
  a song of a level within reach. Seeded by the day: the same all day, but for the weak notes. An exercise may carry
  a `part`, shown above it. Guitar and piano only: drums and voice have no curriculum yet.
- 2026-12-09 – **Guitar chord path** (P5): content of `learn-path` (`learn-guitar/chordPath.ts`), ten units: holding, the
  strings, Em, Am, C, G, D, changes, strumming, Amazing Grace (traditional). New exercise types: `lesson` and
  `play-chords` (wait mode on the chord recognition; "Skip", so a buzzing chord does not block the path); `rhythm` may
  listen by `microphone` (onsets less the round trip; then only the count-in is clicked – the microphone would hear the
  clicks as taps). The assistant's chord box moved to the UI library (`TwChordDiagram`, `animated`: finger by finger) –
  the chord library is a package and may be missing. The song ends in play-along (`chordProject`): a strum a bar, the
  melody as the backing, in 3/4. Checked in the browser with a generated Em and generated strums as the microphone
  (right, missing and late ones); not with a real guitar. Right-handed shapes only (shortcut). E2E (CI): Em heard, the
  song by "Skip" into play-along.
- 2026-12-09 – **`learn-path` skill paths** (P5): a path is data – `paths` in the curriculum, steps of `{ skill, level,
  song? }` over the levels the training has – so exercises are generated, not written (`skillPaths.ts`). Guitar:
  melody, chords by ear, rhythm, technique, theory; piano: right hand, left hand (new skill `play-bass`), chords by
  ear, reading. `SkillStepView`: practice (8 exercises, a generated song where the step has one) or the check (10
  exercises, 3 for melodies; 90 % = `LEVEL_UP`, so it may be taken at once); passing marks the step done and opens the
  next. Listed with the written paths and in `progress`. Scoring fixed: a song counted only its first note, now the
  share of its notes – for the endless training too. Guitar chords to hold come with the chord path (next task).
  E2E: a check passed on the screen keys opens the next level (CI).
- 2026-12-09 – **`learn-path` units for drums and voice** (P5): two content plugins like the piano's – `learn-drums`
  (Taktwerk: five rhythm exercises with a task each – beats, eighths, kick on 1 and 3, snare on 2 and 4, a push – and
  a rock beat as the unit's `groove`, played along on drum lanes through `grooveProject`) and `learn-voice`
  (Stimmwerk: notes to sing, `anyOctave`, no screen keyboard, higher or lower, Hot Cross Buns – traditional – sung in
  wait mode and then in play-along on a voice track, GM 53, so `play-vocals` hears it). Glossary: eighth note, groove. The framework: `groove` on a
  unit, `prompt` on `rhythm`, `anyOctave` on `play-note`, `song` and the wait mode. Not tried with a real kit or
  voice; E2E: both units open with their first exercise (CI).
- 2026-12-09 – **Plugin portal cards** (0.4.1): all cards equally tall, "Copy address" inside the card. A button may not
  sit inside a link, so the library got `TwLinkCard`: a card (`div`) whose title link stretches over it (`after:` layer,
  `z-1` – above the dimmed text, which `opacity` lifts into a layer of its own), its `actions` slot above that
  (`z-10`); the title one line, the description three (`line-clamp-3`, room for three lines kept), the card fills its
  grid cell, the actions at the bottom; keyboard focus rings the whole card. Checked in the browser, desktop and 375 px.
- 2026-12-08 – **CI green again** (no release since v0.3.0: CI on main was red since 2026-12-06). Fixed: the
  play-along service listened to the microphone and MIDI with its own context – play-along never asked, so singing,
  other instruments and MIDI keys by service failed with "did not ask for the microphone"; the adapter plugin now
  passes its `ctx` (`playAlong.microphone(ctx, …)`, `playAlong.midi(ctx, …)`). Two races with a reload: the language
  is stored before it is shown, an uninstalled package leaves the database before its card goes. Tests: home tiles
  14/13 (the chord trainer's tile), toasts found by their text (the offline message may come first). The failing
  specs were run locally (green); `progress.spec.ts` timed out only on CI – watch the next run.
- 2026-12-08 – **`learn-path` on the engine**, first part (P5): the task split in three (song, drum and voice units,
  skill paths). A unit ending with a song offers "Play the song with a backing": `songProject` makes a project – the
  melody a quarter each on the lesson's instrument and a backing of I/IV/V a bar (the chord holding most of the bar,
  on a tie the one with its last note), in the key found in the notes (`keyOf`: most notes in the key, then most on
  its tonic triad – Ode to Joy's line ends on D) – and `playAlong.open({ id, title, project, wait, back })` shows it:
  play-along holds the song while the app runs, scores it from the project (no file), starts in the wait mode, "Back"
  leads to the unit. The unit's points stay with the unit; the run's score is the play-along's. E2E: acceptance 7.5b
  goes on into play-along (CI).
- 2026-12-08 – **Band mode** (P5): the play-along view holds a list of players (`PlayerSetup.vue`: track, input,
  source) on one song clock and one backing; each gets a run (`createRun` per player), a lane (`PlayerLane.vue`, the
  view by lane, its controls below) and a score; a song is over when every run is; the wait mode holds at the
  earliest note still open of any player; all played tracks are muted in the backing. Two inputs must not hear each
  other: an adapter says what it listens to (`input: 'microphone' | 'midi'`) and starts with `{ trace, source }` – a
  microphone channel (`acquire({ channel })`, the input already kept a bus per channel) or a MIDI device id (notes of
  other devices are dropped). Shortcut: inputs 1 and 2 offered (browsers give two on many systems). The duet is two
  voice tracks (UltraStar `P1`/`P2`) on inputs 1 and 2. Glossary: band mode. Not tried with two real instruments; E2E:
  a second player on the drums, a source each, two scores (CI).
- 2026-12-08 – **Adapter `play-other`** (P5): a built-in plugin for parts of one voice that are no keys, guitar, drums
  or singing – the GM families strings, ensemble, brass, reed, pipe, ethnic – by microphone (E1–C8, any octave on easy
  only) or MIDI. Plugins share code only through services, so the voice's listener moved to `play-along`
  (`pitchNotes.ts`, `createPitchNotes` with the instrument's range) with the MIDI adapter of `play-keys`: the service
  builds both (`playAlong.microphone(…)`, `playAlong.midi(…)`); `play-vocals`, `play-keys` and `play-other` only
  describe theirs. The sing view became `MelodyLane` ("Melody" for wind and strings, "Sing" for the voice); keys keep
  the falling notes. Not tried with a real instrument; E2E: a flute part offers both inputs and the line (CI).
- 2026-12-08 – **Adapter `play-vocals`** (P5): a built-in plugin (Stimmwerk, microphone). The engine judges events, so
  a sung note is one: it starts when the voice sets in or moves a ¾ semitone and holds two pitch frames (~90 ms);
  the same pitch after a breath or an onset is a new note; its time is the middle of the first window. Clarity 0.8
  and a gate of -50 dBFS (a generated sung vowel with vibrato: windows inside it above 0.8; `sungVowel` in the
  fixtures). Any octave on every difficulty. A track with lyrics or a GM voice sound (52–54) is the lane `voice`.
  Adapters may `trace` the pitch (`start(report, trace)`); the view "Sing" (`SingLane.vue`) draws the melody as bars
  from right to left, the traced pitch as dots in the melody's octave, the words below (line by line, sung part
  marked). Points for pitch and timing are the engine's. Glossary: pitch line. Duet split off: two microphones need
  the band mode. Not tried with a real voice; E2E with a fake microphone singing A's, wait mode (CI).
- 2026-12-08 – **Plugin `format-karaoke`** (P5): a package of its own (`plugins/format-karaoke/`) with readers of its
  own. The words live on the part they are sung to: `InstrumentTrack.lyrics` (`Lyric { tick, text, line? }`, optional,
  schema stays 1). LRC: line and word times (enhanced `<mm:ss.xx>`), lines sung again, `[ti:]`, `[ar:]`, `[offset:]` –
  a track "Lyrics" without notes. UltraStar: notes (pitch 0 = middle C), syllables, `-` line breaks, `#BPM` (a beat a
  sixteenth), `#GAP`, `#RELATIVE`, duets `P1`/`P2` as a track per singer; freestyle and rap are words without a note;
  UTF-8, else Windows-1252. `.kar` is MIDI, so `format-midi` reads it (1.1.0): lyric events, else the `.kar` text
  events (`@` headers, `/` and `\` line breaks), put on the part that starts a note on most syllables. `.txt` is the
  text tab's too: `SongFormat.recognizes(file)` lets a format claim a shared extension by its content (`formatFor` gets
  the data). Glossary: karaoke file. Own fixtures in `test/fixtures/karaoke/`. Shortcut: golden notes and the song's
  audio (`#MP3`) wait for `play-vocals`; no LRC writer yet.
- 2026-12-08 – **Drums by microphone** (P5): the onset detector adds the spectral centroid of the attack (over the whole
  spectrum – cymbals live far above the 5 kHz the flux looks at); the worklet posts it, `OnsetEvent.centroid`.
  `play-drums.microphone` reports every onset as a rough hit: below 800 Hz a kick, above 6 kHz a cymbal, between a
  snare – measured on generated hits through the real detector (kick ~500 Hz, tom ~2 kHz, snare ~4.5 kHz, hi-hat
  ~15 kHz; `drumHit` in the fixtures), shortcut until recordings of real kits. The matcher lets a rough hit count for
  the drums that sound alike (`ROUGH_DRUM`: tom → snare, hi-hat → cymbal) and, with `anyDrumOn: ['easy']`, any drum
  (only the timing – the master plan's answer to "drums by microphone inaccurate"). Glossary: spectral centroid. Not
  tried with a real kit; E2E with a fake microphone of kicks in wait mode (CI).
- 2026-12-08 – **Adapter `play-drums`** (P5), first part: a built-in plugin (Taktwerk, MIDI) with two adapters – e-drums
  by MIDI (the GM drum map, other percussion left out, output latency off) and drum pads (controls shown while running:
  a pad per drum, tapped or struck with space/F/J/K/L, `onKeyStroke`, the event's time). Play-along gets drum lanes
  (`DrumLanes.vue`, a lane per drum, labels on a surface of their own above passed hits) and names its drums and the
  GM map in its service (`drums`, `drumOf`) so no adapter copies it. Glossary: drum kit. Split off: the microphone
  (it needs the spectral centroid at the onset to tell kick, snare and cymbal apart). Tried: a MIDI drum file shows
  its 8 hits on the right lanes, pads count hits (and how late); 375 px. When the backing starts, song time jumps a
  little – seen while testing, not new. E2E playDrums.spec (CI).
- 2026-12-07 – **Chord trainer** (P5), the task done: a plugin package `plugins/chord-trainer/` (Riffwerk, microphone),
  installed from the portal, bundled in the other builds. Chord test (a random beginner chord – Em Am C G D E A Dm,
  never the same twice – counts when heard, with the time it took), a 60-second chord change challenge (every change
  between the two counts, `createChangeCounter`; the best per pair kept in the plugin's storage) and free play.
  Listens like the onboarding (chroma, the tracker that wants a chord a few analyses in a row; copied, plugins share
  no code). The chord library's diagrams when it is there (optional service). Glossary: chord change. Shortcut: major
  and minor triads only – what the chord analysis knows. Tried: the page, its three modes and diagrams, 375 px; not with
  a real guitar. E2E with a fake microphone playing E minor (CI).
- 2026-12-07 – **Arrangements: levels of the played part** (P5), the task done – in `play-along`
  (`engine/arrangement.ts`, `arrange(targets, level)`), not a plugin of its own: a level only changes what the engine
  judges, a plugin would have needed a service for one function. 1 one note a bar (the lowest of the bar's first
  target), 2 every target's highest note (the melody), 3 power chords (root and the fifth where the chord has it), 4
  chords of at most three notes, 5 as written; drum hits unchanged on every level (shortcut until play-drums); written
  frets dropped where the notes change. The level is a practice tool kept per song (`Practice.level`); a run of 90 %
  or more below level 5 offers "Go on with level n". Glossary: level of a part. Tried: a strummed guitar part shows
  2 / 5 / 7 / 9 / 14 notes on the highway for levels 1–5; 375 px. E2E in playAlong.spec (CI).
- 2026-12-07 – **Real-time feedback and the run's timing** (P5), the task done: `HitFeedback.vue` over every view
  (falling notes, highway, tab, score) shows the last note judged – dead on (perfect), "Hit · 23 ms early/late", wrong
  note, missed – as a status (polite to screen readers), always as tall as a badge so nothing jumps; the notes keep
  their colours per outcome. After a run `TimingChart.vue`: a histogram of the hits' offsets (`engine/timing.ts`, bins
  of 20 ms from −200 to +200 ms, outer bins catch the rest), the mean in words, one series in the theme's primary, a
  hover text per column, a sentence for screen readers – a div, not a figure (daisyUI centres figures in cards in a
  row). "Practise bar n slower" (`practiseBars`): loops the worst bar and the next, 25 % slower (never below 25 %).
  Glossary: timing. Tried on the screen keyboard: wrong and missed notes and hits show as they happen, the chart and
  the button after the run, the loop and 75 % set; at 375 px. E2E in playAlong.spec (CI).
- 2026-12-07 – **The AI assistant as a plugin package** (7.12): its dev-server proxy for local AI servers without CORS
  is the dev server's, not the plugin's – moved to `src/devServer/aiProxy.ts` (`/__ai_proxy` unchanged; vite.config
  loads it). The plugin moved to `plugins/ai-assistant/`; the bundled source still uses the proxy in development, a
  built package never does (`import.meta.env.DEV` is false there) and talks to the model directly, as the production
  app always did. The production build leaves it out; dev, tests and screenshots bundle it.
- 2026-12-07 – **Plugin releases and the portal of plugins to install** (7.12, step 4): `plugin-release.yml` (after
  green CI on main) releases every package whose version has no tag `<id>-v<version>` – the built folder as
  `<id>-<version>.zip` with its SHA-256, the notes from its changelog, never "latest" – and, with `PLUGIN_PAGE`, puts
  the newest release of each on Pages (`plugins/<id>/<version>/` and `latest/`), the catalog of these packages and
  `plugins/community.json` (checked: id, name, https address) and the portal around it; `plugin-pages.yml` is gone.
  The portal lists only plugins to install: "Copy address" on every card, the address on its page, and with
  `APP_URL` "Install in Tonwerk" → `/plugins?install=<address>`, where the app asks first. The production build drops
  the packages (`BUNDLE_PACKAGES`); dev server, E2E (`--mode development`, the installed-app tests `--mode
  acceptance`) and screenshots (`--mode screenshots`) bundle them; the example only in development. `bump` dates a
  package's section once its tag exists. Tried: production build without packages, the packages built and served by
  the portal, chord library installed through the `?install=` link, keys and chord sheets by address – diagrams, pages
  and styles work, removed again. The plugins page calls them "Installed plugin". README: the plugins to add.
- 2026-12-07 – **Extras as plugin packages** (7.12, step 3): chord sheets, setlists, ChordPro and text tabs, the chord
  library, keys and the fretboard moved to `plugins/<id>/` (code in `src/`, default export, `package.json` with
  their permissions) and build into installable folders (8 packages, 4–37 KB each, only the shared imports left).
  The app still ships them (`src/plugins/index.ts`, shortcut until the catalog offers their releases) – nothing
  changes for users yet. The AI assistant stays built in: its dev-server proxy (`vite.config.ts`) uses app code;
  it first has to move into the app. The catalog reads both folders; the translation, UI and boundary tests cover
  `plugins/` (the translation test also the portal); unit tests import the packages' files directly. Next (step
  4): releases per package, the catalog of packages and the portal's install link – then the app drops them.
- 2026-12-07 – **Plugin packages from outside, part 3: the build** (7.12, ADR-006): `scripts/build-plugins.mjs`
  (`npm run plugins:build [-- <id>]`, Vite's API, no node_modules per package) builds each `plugins/<id>/` into
  `dist/`: `plugin.js` as one ES module (pages inlined, `codeSplitting: false`) with the shared imports kept,
  `package.json` with the "tonwerk" field, icon, README, changelog. The example plugin moved to `plugins/example/` –
  the first package and the template; the development builds still load it as built-in, so the E2E tests that use
  it stay. Tried: built, served by the portal's dev server, installed into the production build: page, command,
  storage, toast and its German texts work. `bump` raises a package's package.json and manifest together; tests for
  both, the boundary test covers `plugins/`, CI builds the packages. Left: a Tailwind build per package (packages of
  others bring `style.css`), the releases and the catalog of packages (step 4).
- 2026-12-07 – **Portal cards with pictures**: every card shows its plugin's screenshot across the top (the top of
  it), or – for a plugin without a page of its own (formats, sounds) – its icon large; the icon also stands before
  the name (`TwCardButton`: slot `cover`, `iconSrc` next to the title). New screenshots and READMEs for keys, chord
  library, chord sheets, play-along (screen keyboard, a moment after the start), guitar and bass (note highway), keys
  for play-along, the AI assistant, the FAQ and piano lessons – 20 of 30 plugins now have a picture.
- 2026-12-06 – **Plugin packages from outside, part 2: the plugins page** (7.12): "Plugin from an address" – Check
  reads package.json and shows name, version (an update: old → new), address, permissions and the warning that a
  plugin from outside has all the rights of Tonwerk; Install runs `plugins.install`. Plugins from outside get a Remove
  button (`plugins.uninstall`). Tried with a hand-written package served by the portal's dev server: its page runs on
  the app's Vue, vue-i18n and UI library, comes back after a reload from IndexedDB, and Remove takes away card, route
  and files. E2E `pluginInstall.spec.ts` serves a package with `page.route` (runs in CI).
- 2026-12-06 – **Plugin packages from outside, part 1: the loader** (7.12, ADR-006): a package is a folder at an
  address (`package.json` with `tonwerk: { id, main, permissions }`, one ES module, maybe `style.css` and `icon.svg`).
  `readPackage` checks package.json before anything runs; installed packages are kept in the new table
  `pluginPackages` and start offline. Their imports of `vue`, `vue-i18n`, `vue-router`, `@/plugin-api` and
  `@/shared/ui` are pointed at shims of the app's own modules (`linkShared`, a global register) – an import map cannot
  be added once the page runs. The package's word holds: its id, version and permissions; never built-in; an update
  replaces the old version only once it loaded. Commands `plugins.install` and `plugins.uninstall`, not for programs
  or the AI assistant. Next: the plugins page (install from an address, remove), then the build of a package.
- 2026-12-06 – **Plugin icons** (7.12, first of the steps towards plugins from outside): every plugin has an
  `icon.svg` (one colour, 24 × 24, lines) in its manifest (`icon`); `TwIcon` draws it as a mask in the theme's colour
  – only the shape counts and nothing in the file runs, safe for plugins of others; without one the general plugin
  icon (`src/plugin-host/plugin-icon.svg`). Shown on the plugins page and in the portal (the catalog copies them).
  Vite inlines small SVGs as data addresses with `'` in them: the address goes into `url()` as a quoted CSS string.
  **Versions put right**: v0.3.0 was released on 2026-12-02 (CI → release), yet everything after it had gone into
  "0.3.0 – Unreleased". Now 0.3.0 is dated with what it held at its tag; play-along, setlists, keys, the portal, the
  bass and the icons are 0.4.0; every plugin released in 0.3.0 has a new version (the icon; chord sheets and the
  library minor for their newer features). Check `git tag` before writing changelog entries.
- 2026-12-06 – **Adapter for the bass** (P5), the task done – a second adapter of `play-guitar` (`play-guitar.bass`,
  lane `bass`), not a plugin of its own: plugins share code only through services, and the listener is the same. The
  listener takes `lowestNote` (the bass down to B0) and works without `recognizeChord` (notes only, no chroma
  listened to; an onset without a clear pitch is dropped). No larger analysis window: measured with generated plucks,
  YIN on the 4096-sample window finds B0 … D3 with a clarity of 0.99–1.0 already, and the listener hears eighths at
  120 BPM on the E string (`test/unit/playGuitar.test.ts`). E2E `playBass.spec.ts`: a fake microphone with low E
  plucks, four lanes, wait mode, 3 hits. The plugin is now "Guitar and bass for play-along". Not tried with a real
  bass – retune with recordings (a real low B has a weak fundamental).
- 2026-12-06 – **Plugin portal on GitHub Pages, first step** (7.12): `scripts/plugin-catalog.mjs` writes
  `plugins/index.json` from the built-in plugins – manifest read as text (id, version, package, permissions,
  dependencies), name and description in English and German from their messages, the screenshot from the README –
  and `test/unit/pluginCatalog.test.ts` checks it against the plugins the app loads. The portal (`portal/`) is a
  second Vite build in the same package (no packages of its own): the app's theme and `@/shared/ui`, a card per plugin
  by package with a search, a page per plugin, English and German, hash routes for a static site. Workflow
  `plugin-pages.yml` deploys it on pushes that touch plugins or the portal when `PLUGIN_PAGE` is `true`; it and the
  app's Pages job (`DEPLOY_PAGES`) share the one Pages site of the repository. Left: plugin packages, releases,
  community list, loading plugins from outside.
- 2026-12-06 – **Adapter `play-guitar`, part 3: tab scrolling from right to left** (P5), the task done: `TabScroll.vue`
  – one line per string, the highest on top as in a tab, names on the left, the hit line a fifth in (the notes just
  played stay in sight), each fret on its string with a sustain line. A view of its own, `tab`, offered for guitar
  and bass lanes only; a stored view the track cannot show falls back to the notes. The highway and the tab share
  `stringNotes` (string and fret per note) and `NOTE_LOOKS`. Checked at 1280 px and 375 px. Still open from the task's
  detail: tested with a real guitar; difficulty-dependent chord threshold (chords take the fixed 0.8 for now).
- 2026-12-05 – **Adapter `play-guitar`, part 2: note highway** (P5): `NoteHighway.vue` in play-along – one lane per
  string (lowest left, names at the hit line), a DOM road tilted back with CSS perspective (`rotateX(50deg)`, three
  times the box long), the notes standing up on it (counter-rotated, `preserve-3d`) with their fret, sustain tails,
  coloured by outcome; three.js not needed for this. Targets of tab tracks keep `frets` (string, fret as written);
  other tracks are placed by `placeOnStrings` (highest pitch onto the highest free string it fits: open position;
  shortcut: no hand position across notes). Tuning from the tab track, else the lane's standard (guitar-6, bass-4).
  The notes view shows the highway for guitar and bass lanes ("Note highway"), falling notes otherwise – no new view
  value. Glossary: note highway. Checked at 1280 px and 375 px. Seen: the piano E2E test that times a key press by
  rAF can fail under parallel load (passes alone 9/9). Not yet: "tab scrolls from right to left".
- 2026-12-05 – **Adapter `play-guitar`, part 1: detection** (P5): a plugin (Riffwerk) with the adapter "Guitar
  (microphone)" for guitar lanes. `createGuitarListener` makes every onset one event at its time: the first two pitch
  windows after it decide – a clear pitch (clarity ≥ 0.95) in the guitar's range is a note; else the first chroma
  window (a quarter of it may lie before the strum) names a major or minor chord. Measured with generated plucks: a
  single note's chroma looks like a major chord (0.84), so the pitch decides; a chord's pitch is unclear or a common
  undertone below the low E. Pitch and chroma frames now carry `time` (audio clock, end of window) and
  `analysis.windows` their sizes. Time = onset, minus the measured round trip (else the browser's output latency).
  On easy any octave counts (`anyOctaveOn`). The wait mode now counts a note reported late (the microphone, about
  130 ms) as played at the note it waits for. Shortcuts: notes ringing into each other read as a chord (one pitch at
  a time); standard tuning (a single low D in drop D is a chord). Unit tests through the real analyses offline (single
  notes E2–B4, Em/Am/C/G/D, eighths at 120 BPM, hiss); E2E with a WAV as Chrome's fake microphone (wait mode, three A
  strings hit). Not yet: tested with a real guitar; the highway and "tab scrolls" views. Glossary: pitch, chroma.
- 2026-12-05 – **Onset detection** (P5): `createOnsetDetector` in `src/analysis/onset.ts` – spectral flux of log
  magnitudes up to 5 kHz, each frame (1024) against the one a whole frame back (with overlapping frames an attack
  spreads its growth over small steps and a soft note drowns in the hiss), threshold `0.05 + 1.5 × mean` of the last
  16 frames, peak picking, 50 ms gap (a strum is one onset), a level gate. Hop 256 (about 5 ms); 0.02 ms per render
  quantum. Worklet `tonwerk-onset`, service `analysis.onsets` → `{ time (audio clock, s), strength }`. Unit tests
  with generated plucks (low/high, the same note again while it rings, sixteenths at 120 BPM with a soft one, a
  phone's hiss, a strum, nothing in noise/steady tone/swell/silence; within 6 ms); E2E through the real worklet
  (within 10 ms). In Chrome the input has no channels while nothing sounds and blocks get skipped: time from the
  block's `currentFrame`. Thresholds tuned on generated fixtures only – retune with own recordings.
- 2026-12-04 – **Practice tools, part 4: wait mode** (P5), the task done: a switch "Wait for each note", kept per
  song. `waitingClock` is the page clock held at the next target still open (`matcher.waitingFor()`) until it is
  played – then on from there, not from where the page clock got to; a note played while it waits is a hit with
  offset 0, nothing is missed. The backing stays silent in the wait mode (alphaTab could not follow a song that
  stops at every note), so count-in and metronome are off too; a backing that waits along is for later. Works with
  the loop and the tempo.
- 2026-12-04 – **Practice tools, part 3: count-in and metronome** (P5): two switches, kept per song; only with the
  backing (alphaTab's `countInVolume` / `metronomeVolume`, as in the tab player), off without it. alphaTab counts in
  one bar at the tempo where it starts and reports nothing meanwhile, so the backing starts that bar earlier
  (`backingClock(…, countInMs)`, the lead-in at least that long) and the notes keep falling while it counts. It does
  report "0" once as it starts: reports before the lead-in is over are ignored. In the browser the clock then waits
  about 0.5 s at the first note for alphaTab (a hidden pane, so measured coarsely). Not yet: wait mode.
- 2026-12-04 – **Practice tools, part 2: loop** (P5): a switch and the bars "from – to" (zero-based in `practice.loop`,
  kept per song with the tempo). A looped run starts its lead-in towards the first bar (`backingClock(lead, rate,
  from)`, `timeline.barStart`); the backing loops by itself (alphaTab's `playbackRange` + `isLooping`, from the
  score's master bars), the page clock is put back by the view. A pass ends when song time jumps back by more than
  half the loop: `run.finish()` ends what is still open, its summary shows ("n passes done"), a new run judges the
  next pass. alphaTab reports the song's start once before it reaches the loop – reports before `from` are ignored.
  Not yet: count-in, metronome, wait mode.
- 2026-12-03 – **Practice tools, part 1: tempo** (P5): `play-along` runs at 25–100 % (steps of 5 %), set under the
  difficulty and kept per song (`practice:<song id>` in the plugin's storage, `checkedPractice` cleans a stored value).
  The song clock (lead-in too) and the hit windows run at that rate; the backing gets alphaTab's `playbackSpeed`.
  Checked in alphaTab's source and the browser: `playerPositionChanged.currentTime` is playing time (song time /
  speed), so the backing reports `currentTime * speed`; at 50 % and 25 % the notes follow the backing without jumps.
  Next: loop a section, count-in, metronome, wait mode.
- 2026-12-03 – **Play-along view, part 3: score with cursor** (P5) – the view task is done. `ScoreSheet` is the box
  alphaTab renders into (the played track only, `renderTracks` when it changes; cursor on, `scrollElement` the box,
  same height as the falling notes so switching moves nothing). View switch falling notes / score, kept in the plugin's
  storage (`views.ts`); the score only with a backing. alphaTab's cursor moves only while the page is visible (rAF).
- 2026-12-03 – **Play-along view, part 2: backing** (P5): `backing.ts` plays the song with alphaTab's player (as the
  tab player: `readScore`, else `projectToScore`; `scoreIndexes` maps project tracks to score tracks) into a hidden
  sheet – the score view will show it. `backingClock`: 1.5 s lead-in on the page clock, held at 0 until alphaTab
  reports its position, then its reports interpolated with the page clock (reports within 40 ms ignored: no jitter);
  without a backing (load failed) the page clock as before. Tracks: the played one muted, every other heard or muted
  (`TrackRoles`). `play-along` now depends on `alphatab`; own `THIRD-PARTY-NOTICES.md`. Not checked: whether
  alphaTab's `currentTime` is song time at a slower tempo (comes with the practice tools).
- 2026-12-03 – **Play-along view, part 1** (P5): route `/play-along/:id`, opened from the library ("Play along",
  tab and note tracks; the tile now leads to the library). Pick a track (one with a lane an adapter plays), the input
  and the difficulty; falling notes (DOM: one layer moves, the bars line up with `pianoKeys` – now exported by
  `@/shared/ui`), the adapter's `controls` below with the same `from`/`to`, the result under the field (so nothing
  jumps). `session.ts`: `pageClock` (song clock on the page clock, rate, pause) and `createRun` (input → song time →
  matcher, `tick` ends what passed). No backing yet: next the SoundFont backing with played/heard/muted tracks, then
  the score with a cursor.
- 2026-12-03 – **play-keys** (P5, Tastenwerk): two adapters – `play-keys.midi` (`input.midi`, note-ons only, time −
  output latency) and `play-keys.screen` (no session; its `controls` – a screen keyboard – report presses with
  `performance.now()` − output latency). `PlayAdapter.controls` added for adapters that bring something to play on.
  Lanes piano, organ, synth; `permissions: ['midi']`, `dependsOn: ['play-along']`. Test end to end: a C major chord
  key by key over fake MIDI → one hit in the engine. Task done.
- 2026-12-03 – **Play-along engine** (P5): plugin `play-along` replaces its placeholder (tile still "coming" until
  the view). `engine/timeline.ts` (ticks → song ms by the tempo map, bars by the meter map), `engine/targets.ts`
  (per track: notes, chords = notes starting together, GM drums → kick/snare/hi-hat/tom/cymbal; tab: tuning + capo +
  fret, ties and dead notes left out; `laneOf`), `engine/match.ts` (`createMatcher`: nearest open target of the same
  kind in the window, wrong tries keep it open, `advance` ends passed ones as wrong/missed, chords as chords or note by
  note, windows × rate; `judgeRun` for whole runs), `engine/score.ts` (`summarize`: 100/50 points × streak 1–4,
  stars per section at 60/80/95 %, worst bars, offsets). Service `playAlong.registerAdapter` (withdrawn with the
  plugin). Task done.
- 2026-12-03 – **ADR-005 play-along** (P5): song time (ms as written) is the engine's only time; a `SongClock`
  (alphaTab's position, or the audio clock via `getOutputTimestamp`) maps page time to it; adapters report on the page
  clock with their delay taken off (MIDI/screen: output latency; microphone: measured round trip + half the analysis
  window); `play-along` offers `registerAdapter`, adapters are plugins; targets from the `Project`; matching (hit with
  offset, wrong, extra, miss; windows 200/120/70 ms in played time, a third = perfect) and the wait mode in the
  engine; results as data. Task done.
- 2026-12-03 – **P5 planned**: 7.5, 7.5b, 7.5c and the P5 row broken into 20 tasks – ADR, engine, `play-keys` first
  (exact input), view and practice tools, onset detection, `play-guitar`/`-bass`, feedback and "practise these bars",
  `arrangements`, `chord-trainer`, chord recordings (maintainer), `play-drums`, `format-karaoke`, `play-vocals`,
  `play-other`, band mode, `learn-path` on the engine, the guitar chord path, `progress`, acceptance. Already there to
  build on: pitch tracker, chroma chord guess, MIDI input, latency calibration, the learning game's wait mode.
- 2026-12-03 – **Ticked off what is built**: status headers P2, P3, P4, remote control + AI chat and procedural
  lessons marked ✅ with their dates (from the log), P1 ✅ for the code with the maintainer's two checks still open;
  plugin table: P2–P4 plugins, `remote-api`, `ai-assistant`, `avatar-guide` and the P2 part of `learn-path` and
  `progress` ✅. Still open: recordings and the iPad test (maintainer), Whisper speech input, desktop installers
  (P12), plugins as packages.
- 2026-12-03 – **P4 acceptance** (8): `test/e2e/chordSheets.acceptance.spec.ts` on the production build, offline,
  375 × 667 – a text tab (own song: tab block, verses, chorus) written to the clipboard and pasted with Ctrl/Cmd+V,
  added, opened; transposed +2 (G → A, F♯m appears, kept after a reload); autoscroll moves and a touch pauses it;
  stage mode, Page Down twice and Page Up turn the pages. Matches `(pwa|acceptance).spec.ts`, so it runs in
  `chrome-prod`. All P4 tasks done.
- 2026-12-03 – **Setlists, part 2** (P4): favourites, tags and search went to `library` (it owns the song data):
  `Song.favourite`, `Song.tags` (`cleanTags`: trimmed, once each, ≤ 12), `update` + commands `library.setFavourite`,
  `library.setTags`; `Song.text` = a chord sheet's lines and chords, kept on add, `readMissingTexts` once for older
  songs; `library.list` leaves it out. The search wants every word (title, artist, instruments, tags, lyrics); filters
  "only starred" and tag chips. Own note per song in `chord-sheets` as `SheetView.note` (≤ 1000, via `setView`),
  above the sheet, large on stage. Glossary +1 (tag). Task done.
- 2026-12-03 – **Setlists, part 1** (P4): plugin `setlists` (no package, `dependsOn: library`, home tile) – lists in
  plugin storage (`persisted`, `checkedLists`), commands create/rename/setSongs/remove/play/list, views `/setlists`
  and `/setlists/:id` (add chord sheets only, ↑/↓/✕, play from any song). Service `setlists` (`place`,
  `playAddress`): `chord-sheets` reads `?setlist=&at=` (caught when off) – a badge "list · song n of m", previous /
  next at the end; `useStage` takes `next`/`previous`: the pedal past the end goes on, before the start goes back.
  A new song starts at the top. Glossary +1.
- 2026-12-02 – **Stage mode** (P4): `?stage=1` on the sheet (a setlist can open a song in it) – text 2xl/3xl,
  headings in `em`, tools, song chords and key badge hidden. `useStage`: VueUse `useWakeLock` while on (released on
  leave and unmount), keydown on window – PageDown/↓/→/space forward, PageUp/↑/← back by 80 % of the screen,
  Escape leaves; fields, modifier keys and an open dialog keep their keys. A pedal key also pauses autoscroll. Not
  done: fullscreen (the element would scroll instead of the window, autoscroll would need it). Task done.
- 2026-12-02 – **Keys guide** (P4, `keys`): steps as data in `guide.ts` (id, `data-guide` target, `done(state)` on
  key, key signature and this visit's actions "G:scale", "G:chord:5", "finder"), texts in i18n. `KeysGuide.vue`: one
  task at a time, ticked off once done (stays ticked), Back / Show me / Next or Skip, progress bar, finish card, hide
  and start again; progress `persisted` (`checkedGuide` keeps it in range). All five keys tasks done.
- 2026-12-02 – **Key finder** (P4, `keys`): one octave of `TwPianoKeyboard`, taps toggle pitch classes (`pressed`,
  so `aria-pressed` says it), `keysWithNotes` → the keys with the fewest notes outside (≤ 6), each "major / relative
  minor" opens it; a note on the outside count when none holds all. Picked notes spelled as the best key writes them.
  E2E taps need pointerup too – the keyboard ignores a second pointerdown on a key still down. Task done.
- 2026-12-02 – **Circle of fifths** (P4, `keys`): `CircleOfFifths.vue` – SVG, 24 segments as buttons (role, tabindex,
  Enter/Space), geometry in `circle.ts` (`segmentPath`, `labelAt`, `romanAt`: the six chords of a key are its major
  ±1 outside and inside). Chosen filled, in-key tinted with the degree, ♯/♭ count round the edge. Glossary +1. Note:
  `select-none` trips the daisyUI class check (`select`) – left out. Task done.
- 2026-12-02 – **The key tool** (P4): plugin `keys` (no package, home tile, command `keys.open`), route
  `/keys/:key?` – the key lives in the address (more than seven ♯/♭ → C major). Mode and tonic, key signature, way to
  the relative key; the seven notes with degrees and on a piano, the chords per degree (Roman numerals, notes, ▶ with
  `sounds`, diagrams with `chordLibrary` – both caught when off). Note names from i18n: German H/B/Fis/Es, minor
  chords in lower case like the maintainer's sheet. Glossary +4 (key, degree, key signature, relative key). Task done.
- 2026-12-02 – **Keys in theory** (asked for by the maintainer, P4): `src/theory/keys.ts` – `parseKey`/`keyName`
  ("F#m"), `keyFor` (usual spelling: F♯ major, E♭ minor at the tie), `keyScale` (each letter once, accidentals as the
  smallest move from the letter), `keyChords` (Roman numerals, dim), `keySignature`, `relativeKey`, `CIRCLE_OF_FIFTHS`,
  `keysWithNotes` (fewest notes outside, then fewest ♯/♭). In the theory service. Task done.
- 2026-12-02 – **Autoscroll** (P4): `songSeconds` estimates the length (a line with chords = 2 bars of 4 beats at the
  song's tempo, else 100 BPM; lines without chords half), `useAutoscroll` scrolls the window with `useRafFn` and stops
  on pointerdown/wheel/keydown outside its button. View field `speed` (50 … 200 %, steps of 10) kept per song. Task done.
- 2026-12-02 – **Chord library, part 2** (P4): service `chordLibrary` (`shapes`: a component with `chord` and
  `limit`, bound to the chosen instrument and hand). `chord-sheets` uses it when it is there (no `dependsOn`, caught
  like the onboarding's hand): the song's chords as shown (transposed, capo, simplified) as one diagram each at the
  top, chords in the sheet are buttons → a dialog with three shapes and a link to `/chord-library/<chord>`. Task done.
- 2026-12-02 – **Chord library, part 1** (P4): `theory/voicings.ts` – `chordTones` (suffix → intervals: triad, 6, 7,
  maj7, 9/11/13, add, sus, dim7, m7b5, altered fifths and tensions; the fifth optional) and `voicings` (brute force per
  4-fret window: chord tones only, required tones, bass lowest except re-entrant tunings, which play all strings; mutes
  only on the bass side; ≤ 4 fingers, a barre on the lowest fret unless an open string lies under it; open strings
  only at the nut; cost: position, span, fingers, mutes, open strings not between fretted ones; easiest per position).
  Gives the classic shapes (x32010, 320003, x24432, 133211; ukulele 0003, 2000). Plugin `chord-library`: page
  `/chord-library/:chord?` (root and kind selects, guitar/ukulele/bass kept), SVG diagrams (`diagramOf`: x/o, rows from
  the start fret, barre; mirrored when the onboarding says left-handed), chord notes on `TwPianoKeyboard`. Next: a tap
  on a chord in a sheet opens its diagram; the song's chords at the top.
- 2026-12-01 – **Transpose, capo, simplify** (P4, `chord-sheets/chordView.ts`): a view per song (`transpose`, `capo`,
  `spelling`, `simplify`) in the plugin storage, changed only through `chord-sheets.setView`. Shapes shown =
  written + song capo + transpose − chosen capo. Spelling "auto" follows the key the shapes are in (flat keys F, B♭,
  E♭, A♭, D♭ and their relative minors), so Am +1 is B♭m, not A♯m. Easiest capo: 0 … 7, fewest chords that are no
  open shape (C D E G A, Am Dm Em, sus2/sus4 on D, E, A – by triad), lower capo on a tie; the button keeps its place
  (`invisible`) when it has nothing to suggest. Glossary: transpose, triad.
- 2026-12-01 – **Plugin `chord-sheets`** (P4) replaces its placeholder. Library openers now name the track kinds they
  show (`SongOpener.kinds`, `Song.kinds` kept on add; older songs get every opener), so a chord sheet gets "Chords" and
  no "Play". The sheet: lyrics cut into pieces, each with the chord that starts over it (`segments`), as wrapping
  columns – no fixed-width alignment, so it fits 375 px; tab lines that follow each other in one `<pre>` block
  (`blocks`); headings, comments. Simple mode: capo; pro mode: key too. The home tile opens the library.
- 2026-12-01 – **Format plugin `format-texttab`** (P4): own heuristics (`textTab.ts`). A line of only chords (checked
  with `theory.isChord`; bars, "N.C.", "x2" allowed between them) goes over the lyrics line below, chords keep their
  columns; `X|---` lines → tab; "[Chorus]", "Verse 1:", "Intro riff" → headings; "Capo 2" → `ChordTrack.capo`; a first
  line set apart is the title ("Song – Artist"). No chords and no tabs → refused. Writer: chords over lyrics, reads back
  the same. Library: "Paste text" dialog (a textarea, works without clipboard permission) adds the text as a `.txt` file
  through `library.add`; shown only when a format reads `.txt`. Tab characters count as one column (shortcut).
- 2026-12-01 – **Format plugin `format-chordpro`** (P4): own reader and writer (`chordPro.ts`, no library). `[C]` in
  the lyrics → chords anchored at character positions; `{title}`, `{artist}`/`{subtitle}`, `{key}` (→ `keyMap`, read
  with `theory.parseChord`), `{tempo}` (→ `tempoMap`), `{capo}` (→ new optional `ChordTrack.capo`); `start_of_*`
  sections and `{chorus}` → heading lines, `{sot}`…`{eot}` → tab lines, `{c:}` and its variants → comments, `#` lines
  and unknown directives skipped; short forms (`soc`, `sot` …). Text without directives and chords is refused
  (`format.broken`). The writer gives back what the reader reads (round trip tested). Hand-written fixture
  `test/fixtures/chordpro/lantern.cho` (own words). Glossary term "ChordPro". A chord song opens in the tab player
  with its title only, until the `chord-sheets` plugin shows it.
- 2026-12-01 – **P4 started: chord symbols** (7.4): P4 broken down into tasks (formats, sheet, tools, library, stage,
  setlists, acceptance). `src/theory/chordSymbols.ts` in the `theory` service: `parseChord` (root, suffix as written,
  slash bass, # b ♯ ♭ signs; "6/9" is no slash chord), `isChord` (for telling chord lines from lyrics – "Do", "Am I",
  "Chorus" are no chords; "o" for diminished left out for that reason), `chordSymbol`, `transposeChord` (the root's
  own spelling unless one is asked for), `triadOf`/`simplifyChord`. Own code instead of a chord library: a few dozen
  lines, no dependency.
- 2026-12-01 – **Flaky AI assistant e2e tests:** a real race in the set-up wizard – "Next" on the connection step
  waits for the connection test, and a second "Next" meanwhile went to the model step again instead of on (the test
  then waited for "Start" forever). "Next"/"Back" are now disabled while a step change is under way (`moving`). The
  Taktilo test went home with a reload right after "Start", which could come before the settings were saved; it now
  navigates within the app.
- 2026-12-01 – **Avatar guide wrapped up** (7.13): e2e test that Taktilo moves and stands still with reduced motion
  (two pictures of him a moment apart); search ranking (`helpSearch.test.ts`), guides (`guides.spec.ts`) and the
  glossary terms (avatar, FAQ) were already there. Screenshot `docs/screenshots/taktilo.png` (`npm run screenshots`,
  test "Taktilo in the corner …"); his README describes the corner, the context help, the AI questions and the voice;
  the root README lists Taktilo and the AI assistant (no longer under "Later"). Open in 7.13: speech input (Whisper).
  The older README pictures were taken before Taktilo; taken again they show him in the corner.
- 2026-12-01 – **Taktilo's voice** (7.13): opt-in in the settings (off by default). He reads his bubble aloud when it
  opens (hello, the error) with `speechSynthesis`, but only with a voice of this device (`localService`): Chrome's
  "Google" voices send the text to a server and are never used; without a local voice for the language the switch is
  off with a note (`avatar-guide/voice.ts`, `pickVoice`: exact language tag first, then the language, the default
  voice first; "en_GB" counts as "en-GB"). Lip sync from the voice's word boundaries: each word opens the mouth, which
  closes after it (`figure.word()`); voices without boundaries flap evenly. Quiet while Tonwerk plays or listens, and
  stops when the bubble closes. `TwToggle` got `disabled`. Whisper speech input is its own task (a model download).
- 2026-11-30 – **Taktilo with the AI assistant** (7.13): `ctx.help.search` gives plugins the help search without AI
  (`src/help/helpDocs.ts`, shared with the help dialog). The assistant sends every question with the four best help
  texts as an extra system message ("answer about Tonwerk from them, nothing beyond") and keeps them on the answer as
  `sources` (shown under it; FAQ and glossary open). New command `ai-assistant.ask` (enabled while set up and free).
  Taktilo's bubble shows a question field when that command can run and hands the question over; the answer, the
  preview, the confirm and the one undo step are the assistant's chat – no second chat. With something in the corner
  the page ends higher (`pb-52`/`sm:pb-36`), so its last controls scroll out from under it. Not done: Taktilo answering
  inside his own bubble.
- 2026-11-30 – **Context help** (7.13): Taktilo's bubble follows the open page (`ctx.ui.page()`: path and owning
  plugin): its tour or a guide that starts there ("Show me this page", `tours.forPage`) and up to three questions from
  the page plugin's FAQ (to `/faq#id`). Errors: `ctx.ui.onToast` sees every error toast (AppError texts included); he
  then takes the thinking pose and an aria-label says so, but never opens by himself; a click shows the last error of
  the past two minutes. Two errors on one page within that time = "failed attempts": the guide comes first. Logic in
  `avatar-guide/pageHelp.ts` (unit-tested). Failed attempts inside lessons (wrong notes) are not errors and stay out.
- 2026-11-30 – **Taktilo in the corner** (7.13): new extension point `ctx.ui.registerCornerItem` (`src/shell/
  cornerItems.ts`, bottom right on every page, above the dock on phones). Taktilo sits there; a click opens his speech
  bubble (hello while talking, then listening): ask a question (opens the help), meet him, switch him off (Escape and a
  click outside close it). Off switch in the settings; never chosen = on in simple mode, off in pro mode (the onboarding
  question from 7.13 is left out: the mode default covers it). The corner item is registered only while shown, so a
  switched-off Taktilo never loads three.js. He stands still (`paused`) while the transport plays or the microphone is
  open – new `MicrophoneInput.open`, also for plugins without the microphone permission.
- 2026-11-30 – **Mascot Taktilo** (7.13): an eighth note come alive – note head as body (tilted, eyes, cheeks, mouth),
  stem and swaying flag, stubby arms and feet; concept sheet `docs/design/mascot-concept.svg` (+ PNG). Name chosen
  by the maintainer from web-checked candidates (Werki, Klangi, Takti – a SoundCloud duo –, Taktino, Achti, Taktilo;
  no trademark register searched). Built in code (`avatar-guide/figure.ts`, three.js 0.187.0 MIT, `@types/three`)
  instead of a glTF/VRM file: no 3D tool needed, no foreign assets; toon shading with a back-face outline. Poses
  idle, listening, talking (mouth flaps), pointing, cheering, thinking, eased into each other; blinks. Plugin
  `avatar-guide` (1.0.0) with a page to meet him (help command), `TaktiloStage.vue` renders only while visible and
  stands still with reduced motion; three.js only in that page's chunk. NOTICE, credits, THIRD-PARTY-NOTICES.
- 2026-11-30 – **Guides (how-tos)** (7.13): a guide is a tour with a `title` and steps with a `route`;
  `ctx.help.registerGuide` registers it like a tour (withdrawn with the plugin). Without a tour-level route it never
  starts by itself. The coach-mark overlay opens a step's page first and waits for its element (`whenPresent`, moved to
  `tours.ts`), and measures it again a frame later – just after a page change the spotlight sat at the top left.
  The help dialog lists the guides; the help search has the kind "guide" (ties: after FAQ, before glossary) and
  starts it. First guides: add a song and play it, find a song's tempo, set a daily goal, set up the AI assistant
  (`data-tour` targets added). The metronome FAQ now says tap tempo is in pro mode. Wiki: help for plugins.
- 2026-11-30 – **Help search without AI** (7.13): a question field at the top of the help dialog (`HelpSearch.vue`).
  `src/help/helpSearch.ts` matches a question in plain words, not letters like the palette: stop words (English and
  German) out, words stemmed by common endings ("tuning", "tuner", "tune" → "tun"; "Stimmung" → "stimm"), a word
  counts 3 in a title and 1 in a text, the whole question found as it is 3 more; ties: FAQ, glossary, tour, command.
  The sources are read at each question (commands come and go with plugins). Cards with kind, title, text and one
  action: FAQ → `/faq#<id>`, glossary → its page (only while the plugin's page exists), tour → its page and start,
  command → run. A tour card is titled by its first step (tours have no name).
- 2026-11-30 – **FAQ** (7.13, first step of the guide): core registry `src/help/faq.ts` like the glossary's, offered
  as `ctx.help.registerFaq` / `ctx.help.faq()` (the host adds the plugin's id and name, for grouping). Plugin `faq`:
  page `/faq` grouped by plugin (Tonwerk's own first), search over question and answer (a search opens the matches),
  answers in `<details>`, anchor `#<id>` opens one; no home tile – the command `faq.open` has the category `help`, so
  the help dialog lists it. Five questions about Tonwerk itself, 1–3 per plugin with something to see (tuner,
  metronome, library, tab player, fretboard, learning, progress, onboarding, AI assistant, languages, glossary);
  the format plugins, alphaTab, sounds and remote control have none yet (nothing users ask about them, or developers
  only). Glossary term `faq`.
- 2026-11-30 – **Screenshot for the remote API** (7.10), as in the reference ("Export › PNG" of the view, an image
  over MCP – no DOM-to-image library): `tab-player.screenshot` draws alphaTab's SVG parts onto a canvas; the music
  symbols are text in the Bravura web font (class `at`), which an SVG drawn as an image cannot fetch, so the font is
  embedded as a data URL with the `.at` rule (font size read from the page). Black on white, at most 4096 px tall;
  parts alphaTab has not drawn yet stay white. `GET /api/screenshot` serves it inline; MCP answers with an image,
  other files only as a note; the AI assistant gets name, type and size instead of Base64. `toBase64` moved to
  `src/shared/base64.ts`, exported by the plugin API. e2e: PNG signature, width, MCP image; checked by eye.
- 2026-11-29 – **Remote API: player and file download** (7.10): `tab-player.state` (read-only) – the open player
  hands a reader to the plugin while it is mounted (song, ready, playing, bar from alphaTab's tick, seconds, speed,
  loop bars, count-in, metronome, tracks), `{ open: false }` otherwise; resource `GET /api/player`.
  `library.file` (read-only) returns a song's stored file as Base64 (chunked, so big files do not overflow the
  stack); the bridge serves `GET /api/library/<id>/file` as a real download (type, `Content-Disposition`), with the
  OpenAPI path. No format writes files yet, so "export" is the file as added; written exports come with the format
  writers (P8). Screenshot split off: it needs a new library. e2e: byte-equal download, player state while playing.
- 2026-11-29 – **Plan: 3D avatar guide** (asked for by the maintainer): new 7.13 and plugin row `avatar-guide` – an
  original 3D mascot (name only after a web search) that answers from glossary, a new FAQ registry and the help,
  shows how things work with coach marks, explains errors, and with the AI assistant answers in its own words
  (retrieval, sources, commands with confirm and undo); never interrupts uninvited; voice only on request and local;
  three.js + three-vrm on demand, reduced motion, renders only while visible. Status block "Later: 3D avatar guide".
- 2026-11-29 – **Model search** (7.10): `search/hfSearch.ts` – Hugging Face's public API (`filter=gguf`, sort,
  100 results, CORS allowed), official makers first (fixed list), parameters from name or GGUF metadata, active
  parameters of mixtures of experts, image/3D generators marked "not for chatting", gated repositories without
  download; a repository's files one per quantization (`hf.co/<repo>:<quant>`), split files and vision parts left
  out; a speed class from file size (and active share). Dialog "Find models" from the chat header: search (400 ms
  after typing), sort, quick searches, "small only (≤ 4B)", rows that open their files, download through the
  existing Ollama downloads, "Use" sets the model. Byte formatting shared (`format.ts`). On a phone a file's button
  moves to its own line (it was cut off). Glossary term `gguf`; "Online services" in the legal notice. Checked
  against the real Hugging Face and Ollama (an installed Qwen3-4B file showed "Use"); e2e with both pretended.
  Block 7.10 done except the extra remote API resources.
- 2026-11-29 – **Assistant tools** (7.10): the commands the remote API offers become tools (function calls, `_` for
  `.`); `chat.ts` sends them and reads the calls (Ollama: whole `tool_calls` with object arguments; OpenAI: pieces by
  `index`, arguments as JSON text) and sends results back (`tool_name` / `tool_call_id`). New `readOnly` in
  `CommandSpec` (`project.get`, `library.list`; also MCP `readOnlyHint`): such calls run at once, the others make
  the answer `waiting` with a preview (title, arguments) and Run/Decline; a new question declines. On yes they run
  inside the undoable `ai-assistant.apply` – nested transactions merge, so one undo step ("Changes by the AI
  assistant"); "Undo" in the chat only while a fingerprint (FNV-1a of the project JSON) still matches, so it never
  undoes someone else's step. At most 4 tool rounds per question; unknown tools fail back to the model. Checked with
  a real Ollama: qwen3:8b proposed "Set the metronome tempo, bpm 90", ran it on yes and said so (the first answer
  with 38 tool schemas took minutes on this CPU-only machine). A waiting answer keeps its writing time.
- 2026-11-29 – **AI chat** (7.10): `chat.ts` streams answers – Ollama's own `/api/chat` (context window 8192,
  `message.thinking` apart) or OpenAI-compatible server-sent events (`reasoning_content`); `<think>` in the text is
  split off as well. `conversation.ts`: system prompt (Tonwerk's music assistant, answer in the app's language via
  `Intl.DisplayNames`), the last 12 messages as context (failed answers left out), one answer at a time, Stop keeps
  what came. `history.ts`: chats in the plugin storage, saved at once when a message is added or ends and on
  open/delete, debounced only while streaming (an e2e reload within 400 ms lost them before), never before the stored
  chats are in; at most 80; grouped by day and searchable. Fetch helpers moved to `http.ts`. New `TwTextarea`.
  Checked with a real Ollama (qwen3:8b answered in German, thoughts folded); e2e with a pretend Ollama.
- 2026-11-29 – **AI assistant: providers and set-up wizard** (7.10): plugin `ai-assistant` (all builds) with the
  wizard of the reference rebuilt on Tw* parts – four steps (provider, connect, model, done) in a TwDialog with
  clickable steps; a draft that is saved only at the end (or applied from any step once set up). `providers.ts`:
  four OpenAI-compatible local servers, model list, Ollama quantizations (`/api/tags`), downloads through
  `/api/pull` (layers added up, speed, time left, silence notice for web filters) kept outside the wizard;
  failures as AppErrors (`ai-assistant.unreachable|notFound|failed|noModels`). Presets are chat models with tool
  calling (Qwen2.5 3B/7B/14B, Qwen3 8B, Llama 3.1 8B) for the coming assistant tools, each in several
  quantizations. Settings via `persisted` in the plugin storage. Dev proxy `/__ai_proxy` (servers without CORS,
  ndjson relabelled as SSE) behind the request guard, which moved to `src/shared/requestGuard.ts` (now used by two
  plugins). `TwInput` got `type="password"`. Glossary terms `aiModel`, `quantization`. Checked against a real
  Ollama (11 models found, installed preset picked by itself); e2e with a pretend Ollama.
- 2026-11-29 – **MCP server of the remote API** (7.10): `server/mcp.ts` answers JSON-RPC 2.0 (`initialize`, `ping`,
  `tools/list`, `tools/call`, empty resources/prompts) with one tool per command that programs may call – the name
  with `_` for `.`, since clients accept only `[A-Za-z0-9_-]`; the input schema is the command's `params`, a command
  without parameters gets none (clients send `{}`). Served by the bridge as `POST /mcp` (Streamable HTTP with plain
  JSON answers, no event stream, no sessions; batches up to 64; notifications 202) behind the same `checkRequest`.
  `server/mcpStdio.mjs` passes stdio clients through (TONWERK_URL, TONWERK_REMOTE_TOKEN). Panel card with the set-ups
  to copy (Claude Code, `.mcp.json` HTTP/stdio); MCP tool calls are logged with the caller `mcp`, its internal
  command lists are not. Glossary term `mcp`. Swagger UI without the scarf stub: `swagger-ui-dist` as a plain dev
  dependency, as in the reference.
- 2026-11-29 – **REST, OpenAPI and Swagger UI of the remote API** (7.10): `CommandSpec` got `description`,
  `params` (JSON Schema) and `remote` (false: not offered, e.g. `library.add`); `ctx.commands.list()` gives them to
  plugins. `server/openapi.ts` builds OpenAPI 3.1 from the commands of the open tab (one POST per command, tag = its
  plugin, plus `/health`, `/commands` and the resources `/project`, `/library` through the new commands
  `project.get` and `library.list`). Swagger UI from `swagger-ui-dist` (dev dependency; only its three files are
  served, light theme forced – it follows a dark system only halfway). Panel `/remote-api`: receiving or not ("use this tab"), docs links, curl example, activity log
  (newest first, 100). Bridge forgets a closed tab at once (socket `close`) – before, a navigated tab made every
  request wait 15 s. e2e: own Playwright project `chrome-remote` after `chrome-dev` and serial, since the bridge
  serves the tab that said hello last and other dev specs' tabs stole it; globalSetup visits each origin once.
  Player/export/screenshot resources split off as their own task.
- 2026-11-29 – **Bridge of the remote API** (7.10): plugin `remote-api` (development only) with
  `server/bridge.ts`, a Vite plugin (`apply: 'serve'`) that takes `GET /api/health`, `GET /api/commands` and
  `POST /api/commands/<id>` and hands them over the dev server's own WebSocket (custom events, no new package) to the
  tab that said hello last (on start, focus, becoming visible); the tab runs the command (`ctx.commands.execute`, so
  undo works) and answers; app errors keep their code (unknown 404, disabled 409, others 400), no tab 503, timeout
  504, body limit 1 MB, answers `no-store` + `nosniff`. Security in `server/security.ts` (unit-tested): loopback
  only, Host header must name this computer (Vite's own host check adds a second layer), browsers only from the
  app's origin, other computers only with `TONWERK_REMOTE_TOKEN`. New `ctx.commands.list()` in the plugin API. Checked
  by hand with curl (tempo 137 shown on the metronome page, 999 refused) and by `test/e2e/remote.spec.ts` against the
  dev server. Glossary terms (API, REST) come with the panel and Swagger UI.
  First real release (0.1.0 tagged by the workflow) showed three bugs in `scripts/bump.mjs`, now fixed and tested:
  CRLF line ends from `core.autocrlf` broke the table edits (now read as LF), padded table columns kept the 0.1.0
  row undated, and a plugin added after the tag (`remote-api`) was dated as part of 0.1.0 (now only plugins whose
  changelog exists at the tag). App now 0.2.0; 0.1.0 dated 2026-11-29 in all changelogs.
- 2026-11-29 – **CI format failure fixed** (reported by the maintainer: lint errors after a push). `format:check` failed
  in CI on Markdown in `src/` that the local check never saw: the scripts ended with `*.ts`, which bash expands but
  Windows passes to oxfmt as a pattern – narrowing the check to TypeScript. The lint and format scripts now take the
  folders `src test scripts` and nothing else (as in the reference shape; `test/unit/tooling.test.ts`
  forbids globs there), lint-staged formats code plus Markdown, JSON and CSS in those folders, a pre-push hook runs
  lint and the format check, and all 30 files are formatted.
- 2026-11-29 – **Procedural lessons done**: adapting and the endless training. Generators take a focus item ("C4",
  "interval-7", "chord-minor", "progression-…") when the level has it; `generateUnit` puts the player's weakest
  items on every third exercise (2, 5, 8 – about a third), retries keep the focus. `nextLevel`: ≥ 90 % first tries
  right up, < 60 % back, within the skill; `finishTraining` credits points and streak, raises the unit count, marks
  nothing done (endless). The unit player (`UnitPlayer.vue`) moved out of `UnitView` and reports the score;
  `TrainingView` (`/learn-path/training/<curriculum>/<skill>`) makes one unit per round (seed from the skill and the
  units played; frozen while played, as answers change the weak items), shows the level, the score and the move,
  and "Next unit". The learning page lists the training of piano and guitar first (on phones the skill name gets its
  own line). Glossary +5 (interval, scale, seventh chord, chord progression, sight-reading; 52). Tests: adapting
  (levels, credit, focus incl. items a level cannot give), e2e of a full training unit; the property tests of the
  generators and melodies cover the last task. Still open from earlier: key signatures and flats on the staff before
  the advanced reading levels are relied on.
- 2026-11-29 – **Plan: remote control and an AI chat** (asked for by the maintainer): 7.10 now spells out the plugins
  `remote-api` (REST from the command registry, OpenAPI 3.1 and Swagger UI, MCP over Streamable HTTP plus stdio,
  activity log, binding security rules) and `ai-assistant` (local OpenAI-compatible models – Ollama, LM Studio –,
  set-up wizard, Hugging Face model search, chat with history, Tonwerk commands as tools with preview and one undo
  step); status block "Next: remote control and an AI chat". Glossary terms (API, REST, MCP, Swagger) come with the UI.
- 2026-11-29 – **Melody generator** (procedural lessons, step 3): `learn-path/melody.ts` – own melodies from rules, no
  third-party material: major key and range, start on 1/3/5 near the middle, moves weighted toward steps (step 6 :
  third 2 : fourth 1 : fifth 1), a leap bigger than a third followed by a step back, the last body move a step, the
  end on the tonic by step (from the far side when the melody is more than a step away). It keeps within three steps
  of a tonic, so the end is always in reach – the property test found two edge cases on the way (a range with one
  tonic at its edge, a key with seven notes in a narrow range) before that rule. Sight-reading now has its generator:
  a `song` of four notes a bar. Tests: 12 keys × 3 ranges × 4 lengths × 25 seeds (once with 100: 14 400 melodies) –
  in key and range, start on 1/3/5, end on the tonic by step, leaps resolved, more than 60 % steps; determinism.
- 2026-11-29 – **Seeded generators** (procedural lessons, step 2): `learn-path/random.ts` (mulberry32: `next`, `int`,
  `pick`, `sample`), `generators.ts` – one generator per skill kind, for the exercise types that exist: read notes →
  `recognise-note` (keys as answers where a sharp has no letter), play notes → `play-note` (guitar: string and fret
  in reach, guitar clef), higher/lower, intervals, chords (inversions), progressions (Roman numerals in a random
  key) → `listen` with at most four answers, rhythm → one bar of the level's note values (no syncopation: values of a
  beat or more start on a beat), scales → `song` up and down. `generateUnit` makes eight exercises for one level and
  one seed (id `gen-<skill>-<level>-<seed>`, no exercise twice in a row). The theory service comes in as a parameter
  (plugins import no `@/theory`). Texts for the questions, 12 intervals and 8 chord qualities. Tests: every level of
  both curricula over 60 seeds (range, one right answer, rhythms fill the bar, scales end on the tonic), determinism;
  a deliberately inverted answer was caught. Shortcuts: sight-reading waits for the melody generator; the staff
  draws no key signatures and spells black keys as sharps (noted in `generators.ts`, before advanced reading goes live).
  Unit tests now allow 15 s each (`vitest.config.ts`): with all files at once, two file-scanning tests ran over 5 s.
- 2026-11-28 – **Curriculum as data** (procedural lessons, step 1): `learn-path/curriculum.ts` – a curriculum per
  instrument with skills of nine kinds (read notes, play notes, hear direction, intervals, chords, progressions,
  rhythm, scales, sight-reading), each with levels tagged beginner / intermediate / advanced that hold what a
  generator needs (range and clef, keys, frets, intervals, chord qualities, note values …; notes named as they
  sound). `learnPath.registerCurriculum`; `learn-piano/curriculum.json` (10 skills) and `learn-guitar/curriculum.json`
  (8 skills) after the stages listed below. `test/unit/curriculum.test.ts` checks them (notes exist, ranges climb,
  frets reach the range, known qualities and note values, texts exist – it caught a deliberately wrong fret range).
  Versions: nothing released yet, so learn-path, learn-piano and learn-guitar stay 1.0.0 (entries added). Nothing
  visible yet – the skill titles join the glossary check when units show them.
- 2026-11-28 – **Plugin versions, changelogs and a release after every push** (asked for by the maintainer: plugins
  get their own numbers, the structure as in the reference shape, a new version whenever main is green after a push,
  and nothing ever committed automatically). Built-in plugins moved to `src/plugins/builtin/<id>/` (all paths in code,
  tests, docs, CLAUDE.md, wiki), `plugins/` for later plugin packages with a README of their shape. Every plugin is
  1.0.0 with its own `CHANGELOG.md`; the root changelog has the version table and the plugin table. `npm run bump --
  <name>=<level>` raises app and plugin versions in the working tree – versions add up from the newest tag until the
  next release, and after a release the next run dates the released headings (`scripts/bump.mjs`, tested on a small
  git repository of its own); `test/unit/versions.test.ts` keeps package.json, manifests and changelogs in step. The
  release workflow now runs after green CI on main (`workflow_run`, on the checked commit) and releases every version
  without a tag. CLAUDE.md step 3: bump and changelog entries in every change. Note: with 0.1.0 untagged, the first
  green push to main releases 0.1.0.
- 2026-11-28 – **CHANGELOG and release workflow** (7.12): `CHANGELOG.md` (Keep a Changelog, everything so far under
  "Unreleased"); `.github/workflows/release.yml` on every push to `main`: releases only when the version in
  `package.json` has a dated changelog section and no tag yet – so nothing is released until the maintainer dates
  one. Jobs: version → prepare (notes from the changelog, all checks, web build as zip in a draft release) → pages
  (only with the repository variable `DEPLOY_PAGES` = `true`: build under `/<repository>/`, `404.html` for links
  into the app) → publish (creates the tag). Pages actions pinned and checked through the API (upload-pages-artifact
  v5.0.0, deploy-pages v5.0.1). The base path is configurable (`BASE_PATH` in `vite.config.ts`; manifest start URL,
  scope and file handler follow); checked under `/tonwerk/` in the browser: router, service worker scope, library,
  player with Bravura and SONiVOX from `/tonwerk/…`, no console errors. Version and notes logic checked locally on a
  copy of the changelog. Not checked: a real run on GitHub, Pages itself (needs the setting and a dated release).
- 2026-11-28 – **CI workflow** (7.12): `.github/workflows/ci.yml` on every push and pull request – job `checks` (lint,
  format, types, unit tests, wiki, build) and job `browser` (Playwright in the runner's Google Chrome, report and
  traces as an artifact on failure). Node 22; actions pinned to commit SHAs checked through the GitHub API (checkout
  v7.0.1, setup-node v7.1.0, upload-artifact v7.0.2). Playwright on CI: one retry (reported as flaky), 10 s expect
  timeout, HTML report. Checked locally the way CI runs it (`CI=1`, 2 workers like the runner, the generated
  `public/font` and `public/soundfont` removed first – the builds bring them back): all green. Waiting for the sheet
  in the player tests now allows 15 s everywhere. CI badge in the README. Not checked: a real run on GitHub (needs
  the push).
- 2026-11-28 – **P3 accepted** (7.3), and **formats and the notation editor completed in the plan** (asked for by
  the maintainer: chapter 6 now also lists GP3–5/GPX export, LilyPond, MEI, MNX, TablEdit, Band-in-a-Box, Finale,
  Sibelius/Dorico, OMR from PDF/photos, plus two rules – files downloaded from tab sites open like any file, Tonwerk
  never fetches from those sites; closed formats by reverse engineering for interoperability, never by breaking
  encryption; 7.8 adds LilyPond export and MusicXML/MEI as text). Acceptance: `test/e2e/acceptance.spec.ts` on the
  production build with the network off – Guitar Pro 5, 6 (GPX) and 7, MusicXML and MIDI open and play, a track is
  hidden, a one-bar loop comes round. The GP5 and GPX fixtures are our own: `scripts/make-format-fixtures.mjs` now
  writes GPX (alphaTab's GPIF XML in an uncompressed BCFS container) and GP5 5.00 (a small binary writer for notes,
  rests, dots and dead notes), both read back by alphaTab in the unit tests. On the way: chord notes are sorted by
  string in the converter (GP5 lists them from the top); the acceptance waits for the active service worker instead
  of the short "offline" message, and the PWA test gives the 4.5 MB cache 20 s on a busy machine.
- 2026-11-28 – **MIDI songs in the player** and **builds and releases in the plan** (7.12, asked for by the
  maintainer: GitHub Actions for CI and releases, desktop installers in P12, a plugin portal on GitHub Pages once there
  are enough plugins – status block "Next after P3"). MIDI: alphaTab reads no MIDI, so the player now falls back to
  `alphaTab.projectToScore` (the project from `formats.read`): notes snap to sixteenths (`quantize.ts`: bars cut where
  notes start or end, whole down to sixteenth with dots, ties inside and across bars, rests), drums on channel 10
  without a key, bass clef below an average of A3, guitars in the treble clef with an 8 below, key and tempo from the
  maps. The way back that ADR-004 left for editing now exists for the player only. Shortcut: no triplets, no
  second voice – swung or very fast parts look stiffer than they sound.
- 2026-11-28 – **PWA basics** and **platform plan** (7.11, asked for by the maintainer: one codebase in the browser,
  as PWA, as desktop app and as native app – the apps follow in P12 with Tauri 2). `vite-plugin-pwa` 2.0.0
  (approved download; workbox-window in the app, MIT): manifest with icons (`scripts/build-app-icons.mjs` renders
  them from the logo with Playwright – no image library) and file handlers for song files (Chrome/Edge: opened files
  land in the library through `launchQueue`); precache 4.5 MB – app, woff2 fonts, samples, SONiVOX `.sf3` (not the
  1.8 MB Bravura SVG font); `src/pwa/` registers the worker in production builds only, says "works offline" once,
  and shows an update banner (`app.update`). E2E project `chrome-prod` on the production build: manifest, icons,
  offline start and SoundFont. Update banner checked by hand (changed `sw.js`, reload → banner → reload → new
  worker). Not done: Web Share Target (needs a POST route in the worker; Android only – iOS Safari has neither, the
  native app in P12 will). `npm audit`: 7 moderate in build tools only (glob/minimatch), none in the app.
- 2026-11-28 – **Screenshots and user pages**: `npm run screenshots` (`playwright.screenshots.config.ts`,
  `test/screenshots/`) takes the pictures from the production build into `docs/screenshots/`; README brought up to
  date with them, and a `README.md` for users in each plugin that shows something (tuner, metronome, library, tab
  player, fretboard, learn path, progress, glossary, getting started, languages). Found on the way: the main
  navigation wrapped in pro mode at 1280 px (now `shrink-0 whitespace-nowrap`), and alphaTab's cursor layer
  (z-index 1000) lay over the player's panels (`isolate` on the sheet). Glossary +8 terms (PWA, notation, staff,
  loop, count-in, solo, sharp, fretboard); the glossary grows with each feature from now on.
- 2026-11-28 – **Plugin `fretboard`** (Riffwerk): the notes sounding now on a neck under the player, in the song's
  tuning, named (German H); open strings beside the nut; at least 12 frets, more when the song goes higher; mirrored
  for left-handed players. New extension point `tabPlayer.registerPanel` (panels stay in view at the bottom; each gets
  `now`: tuning, fret range, notes from alphaTab's `activeBeatsChanged` for the first shown stringed track) – the
  player knows no panel. New service `onboarding.hand()`; without the onboarding plugin the neck is right-handed.
  Not checked in the browser: the left-handed neck (unit test only).
- 2026-11-28 – **Line and note names** (`tab-player`, asked for by the maintainer): the name of every line at the start
  of each system – notation from the clef (treble, bass, alto, tenor; none on drums), tab from the tuning – and,
  switchable in pro mode, the note of each fret number small and light beside it. Laid over the sheet at alphaTab's
  bounds lookup (`includeNoteBounds`), not read from the drawing; alphaTab's own inline tuning is English only
  ("B" for German "H"), so both come from `sheetLabels.ts` with the letters in i18n. Room before the staff from
  `accoladeBarPaddingRight`. Both switches kept with `persisted`; line names on by default.
- 2026-11-28 – **Practice tools** (`tab-player`, pro mode): tempo 25–150 % (`playbackSpeed`, alphaTab changes the
  MIDI tempo, never the pitch), loop by dragging across bars (alphaTab's selection, mouse) or by tapping the first and
  the last bar (touch: dragging scrolls there) – both end in `playbackRange` + `isLooping`; "+5 % each pass" up to
  100 % (a pass = the position jumps from the loop's second half back to its first), count-in and click through
  alphaTab's volumes. Session settings, not stored. Logic in `practice.ts` (unit tests), wiring in `usePractice.ts`.
  Known limit: seeking back by tapping during a ramped loop counts as a pass.
- 2026-11-27 – **Track list** (`tab-player`, pro mode): name, instrument family (`gmFamily` moved from the library to
  `src/project/gm.ts`, shared through the plugin API), hide, mute, solo, volume per track. Kept per song under
  `tracks:<song id>` by the command `tab-player.setTrack` (track mixer); the view mirrors it to alphaTab
  (`renderTracks` only when the shown tracks change, `changeTrackMute/Solo/Volume`). The last visible track cannot
  be hidden (`tab-player.lastTrack`). Tab of a mix with a track without strings lets alphaTab pick per track.
  Fixture `test/fixtures/alphatex/band.atex` (two tracks). Not done: deleting a song leaves its track settings behind
  (a few bytes; the library does not know the player).
- 2026-11-27 – **Plugin `tab-player`**: replaces its placeholder; registers a library opener ("Play" → `/tab-player/:id`),
  no tile of its own (the library is the way in). Reads the original file with the new `alphaTab.readScore` and renders
  it with `AlphaTabApi` (alphaTab loads with the page): SONiVOX `.sf3` (smaller than `.sf2`), cursor styled with the
  theme colour, alphaTab's own title hidden (the page header has it), a tap on a beat moves the cursor. Simple mode:
  tab, page layout, the big play button; pro: tab/notes/both and page/endless, kept with `persisted`. Tracks without
  strings (flute, drums) show notation instead of an empty tab. MIDI shows "cannot show yet" – new task above.
  `THIRD-PARTY-NOTICES.md` in the plugin folder; not copied anywhere, as built-in plugins have no build of their own.
  Home tiles 10 → 9.
- 2026-11-27 – **Plugin `library`**: songs in the plugin storage (IndexedDB) – the list under `songs`, each original
  file under `file:<id>` (the player renders the original, ADR-004). Adding reads the file once through `formats`,
  so broken files are refused before storing; title, artist and instrument families (from GM programs, `GM_DRUMS`)
  come from it. File picker (`useFileDialog`) and drop anywhere on the page (`useDropZone`, overlay outside the
  flow); search; delete with a confirm dialog. Opening goes through `library.registerOpener` – the library does not
  know the player; without an opener it says the tab player is coming. Limit 20 MB per file. Home tile "Songs".
- 2026-11-27 – **Format plugin `format-midi`** with its own reader (`readMidi.ts`, no library): Standard MIDI File
  type 0/1, running status, note-on with velocity 0 as note-off, ticks scaled to 960 PPQ; one instrument track per
  channel of each MIDI track, tempo/meter/key changes (meter by bar). Drums: new `GM_DRUMS` (`instrumentId:
  'gm-drums'`) in the plugin API – channel 10 here, percussion staves in the alphaTab converter. Shortcut: no
  controllers, pitch bend or later program changes. Refuses type 2 and SMPTE timing. Fixture `riff.mid` exported by
  alphaTab. Note: alphaTab treats a track named "Drums" as percussion.
- 2026-11-27 – **Format plugins** `format-guitarpro`, `format-musicxml`, `format-alphatex`: each registers its format
  and its glossary term and reads through `alphaTab.readProject`; switch one off and its files are no longer offered.
  Fixtures: one riff in alphaTex, exported to GP7 by a script, and a hand-written MusicXML melody. Notes: alphaTab
  has no MIDI importer (own reader is the next task); its MusicXML reader turns spaces into no-break spaces (the
  converter normalises texts) and only takes the MIDI program when the part also has a `<score-instrument>`.
- 2026-11-27 – **Model converter** (plugin `alphatab`, service `alphaTab.readProject`): alphaTab loads on first
  use; alphaTex by file name, everything else by alphaTab's detection. Stringed staves → tab tracks (tuning and
  strings turned to our order: 0 = lowest; techniques incl. bends in semitones), others → instrument tracks with
  notes in ticks (both 960 PPQ). Tempo, meter and key changes, volume in dB, pan. Shortcut: first staff, first voice
  for tabs. No way back yet (ADR-004 amended): the player shows the original file. Note: alphaTex 1.9 needs bar
  metadata in parentheses (`	s (3 4)`); the piano test uses MusicXML.
- 2026-11-27 – **Service `formats`** (core, `src/formats/`): plugins register formats (id, name, extensions, MIME
  types, `read` → `Project`, optional `write`), withdrawn with the plugin; `formatFor` by extension, else MIME type;
  `accept()` for file pickers; `read(file)` checks every result with `migrateProject`, so a format plugin cannot pass
  broken data on – errors `format.unknown`, `format.broken`. `newProject`/`newTrack` let readers build a song without
  app code. No UI yet: the library and the player use it.
- 2026-11-27 – **Planned: procedural lessons** – endless, adaptive lessons from rules, added as their own task list
  after P3 (maintainer's wish); P3 goes on first.
- 2026-11-27 – **alphaTab installed:** `@coderline/alphatab` 1.9.0 and `@coderline/alphatab-vite` 1.9.0 (exact versions,
  approved by the maintainer). The Vite plugin bundles worker and worklet and copies Bravura and the SONiVOX
  SoundFont to `public/font` and `public/soundfont` (generated, git-ignored). Measured: the alphaTab core is 1.2 MB
  minified / ~310 KB gzip (only on the player's page, once a plugin imports it – the app bundle is unchanged now);
  static files in the build: SoundFont 2.3 MB (sf2 and sf3, one is used), font 3.6 MB (all formats, browsers load
  woff2) – fetched on demand; the PWA task precaches only what is used. npm audit: 5 moderate findings come from
  `js-beautify` (dev dependency, via `@vue/test-utils`), not from alphaTab. NOTICE and credits updated.
- 2026-11-26 – **Hear it first, stop listening, right and wrong:** every listen button is a switch now ("Stop listening",
  microphone off) – chord step, level test, play-note and song. Wherever a note or chord is to be played there is
  "🔊 Listen": E minor strummed on the guitar (all six strings), ukulele or piano; play-note and the song's next note on
  the piano, in the guitar lessons on the guitar (`instrument` in the data). While a reference sounds the microphone
  ignores what it hears (MIDI and screen keys do not), so it never counts as played. A tap on the staff plays the
  note head (a larger invisible hit area, keyboard-reachable), with a hint under the now larger staff; a chosen letter
  plays its note. Answers: the right one turns green, wrong ones red – buttons, letters and keys
  (`TwButton` variant `error`, `TwPianoKeyboard` `right`/`wrong`); answered buttons keep their colour instead of being
  disabled (grey). `TwInfoTip` is teleported to `body` at a fixed place, so a card's `overflow: hidden` no longer cuts
  it off (the metronome's BPM). Glossary: fret, open string, fingering, clef, ledger line, level, recording, SoundFont,
  ADR; learning path, wait mode, streak, points (36 terms). Screen keyboard: thin black lines between the white keys,
  the key to play blue instead of brown.
- 2026-11-26 – **ADR-004 alphaTab:** compared with VexFlow, OpenSheetMusicDisplay and an own renderer; alphaTab 1.9.0
  (MPL-2.0, unmodified dependency) renders, imports and plays, `@coderline/alphatab-vite` 1.9.0 bundles worker,
  worklet, Bravura and the SONiVOX SoundFont (Apache-2.0); FluidR3 GM (~140 MB) only as a later optional download.
  Loaded lazily by plugins; our `Project` model stays independent. Install pending the maintainer's approval.
- 2026-11-26 – **P3 planned:** 7.3 and the P3 row broken into eleven tasks (ADR alphaTab + SoundFont, `formats`
  service, model converter, four format plugins with self-made fixtures, `library`, `tab-player`, track list,
  practice tools, `fretboard`, PWA basics, acceptance offline). Open question for the maintainer: GP3–5 and GPX test
  files have to be made in a program that writes them (alphaTab only exports GP7).
- 2026-11-26 – **Fingers for the first chord:** the chord box shows each finger's number in its dot, "o" above strings
  played open and "×" above strings not played; the screen keyboard can carry finger numbers on keys (`fingers`).
  A legend with a drawn hand (fretting hand mirrored, thumb right) lists which number is which finger and lights
  the ones of this chord: guitar 1 index … 4 little finger, thumb "T"/"D"; piano 1 thumb … 5 little finger. Screen
  readers hear the grip as a sentence. E minor: guitar 2 on A, 3 on D; ukulele 3-2-1; piano E-G-B with 1-3-5.
- 2026-11-26 – **P2 acceptance:** 7.2 – `onboardingGuitar.spec.ts` starts at `/` with no stored state; the assistant
  opens by itself and leads, with nothing typed in, through tuning to a recognised E minor (an E minor recording as the
  microphone). 7.5b – `lessons.spec.ts` plays piano unit 1 to the end twice: on the screen keyboard, and on a MIDI
  keyboard (Web MIDI simulated before the app loads; real note-on/off bytes), Ode to Joy without a mistake. Found on
  the way: every exercise wanted its own click to listen to MIDI – once connected, exercises now listen by
  themselves, "recognise on the keys" included. Still with the maintainer: own recordings for the pitch tests and the
  iPad check (see P1).
- 2026-11-26 – **Instrument sounds in one place:** the tuner's guitar, ukulele, bass and banjo recordings moved with
  their correction table into the `sounds` plugin (`sampleSets.ts`), next to the piano; one fetch script
  (`fetch-sound-samples.mjs`), the measurement test is now `soundSamples.spec.ts`. `sounds.play` takes a concert pitch
  and can skip its plain-tone fallback; it says whether a recording played. The tuner plays its reference strings
  through it and plucks its own sound for instruments without recordings or when `sounds` is off. Levelling
  (`levelGain`) moved to `src/shared/loudness.ts` and the plugin API. Listening exercises take an `instrument`; the
  guitar lessons sound like a guitar now.
- 2026-11-26 – **Real piano sound:** plugin `sounds` (for everyone) with the service `sounds.play(instrument, notes)`
  and `preload`: recordings (FluidR3_GM piano, CC BY 3.0, 21 notes C2–C7 in minor thirds, 474 KB, fetched by
  `scripts/fetch-sound-samples.mjs`) played at any pitch from the nearest one; a plain tone if one cannot load.
  The lessons use it: listening exercises, and the screen keyboard now sounds when tapped (recognise, play, song);
  the recordings are preloaded as an exercise opens. Without the plugin the old triangle tone plays. Next: move the
  tuner's guitar, bass, ukulele and banjo recordings into `sounds`, so guitar lessons sound like a guitar.
- 2026-11-26 – **Plugin `progress`:** "My progress" with a home tile: the daily practice goal (5/10/15/20 min,
  default 10, `progress.setGoal`), today against it, the last 7 days as a bar chart (one series, goal as a dashed
  line, values on hover, a table for screen readers), streak, points and every learning path ("1 of 3 units").
  learn-path now counts practice time (10 s steps while a unit is open and visible) and offers `learnPath.stats()`;
  progress only reads it. Not yet: weekly challenges, practice time from metronome/tuner, reminders.
- 2026-11-26 – **First units:** content plugins `learn-piano` (Tastenwerk) and `learn-guitar` (Riffwerk), each a
  learning path as data (`path.json`) registered with `learnPath`. Piano unit 1 "The notes C to G": recognise on the
  keys and by name, play, higher or lower, then "Ode to Joy" (Beethoven, public domain; first phrase, C4–G4) in the
  new exercise type `song` with wait mode (`WaitMode`: moves on only with the right note; each note's first try
  counts). Guitar unit 1: the six open strings and E, F, G on the high E string, with a string hint, in the new
  clef `guitar` (treble with 8 – written an octave above the sound), microphone only. A data test checks types,
  notes and texts of both paths. The screen keyboard is ivory and ebony in both themes now (dark mode showed it
  inverted). Not yet: a MIDI run in the tests (acceptance task).
- 2026-11-26 – **E2E stabilised:** random timeouts (a different test each run, all green alone) came from load: the
  machine ran at 90–97 % CPU during runs (virus scanner, other apps) and eight browsers shared one dev-server process.
  Now most tests run against a development build served as static files (`dist-e2e/`, example plugin included –
  it ships whenever `MODE !== 'production'`), the three specs that import app modules in the page on the dev server,
  4 workers, 60 s per test. Three full runs green in a row.
- 2026-11-26 – **Exercise types:** built into `learn-path` (packages only bring data): `recognise-note` (a note on
  the treble or bass staff, `NoteStaff` + `staff.ts`; answer by letter – B is "H" in German – or on the keys),
  `play-note` (screen keyboard, MIDI keyboard, or the microphone through the pitch worklet; a note counts once it
  holds 3 estimates, `SteadyNotes`), `listen` (plays notes or chords one after the other, then a `choice`: higher or
  lower, intervals, major or minor are all data), `rhythm` (a bar counted in, then tap the pattern; judged on the
  audio clock minus the output latency, ±120 ms, `judgeTaps`). Shared: `useAttempt`, `ExerciseFeedback` (pinned to
  the bottom, so "Next" never moves), `withContext` to give built-in types their services. learn-path asks for
  `audio-input` and `midi`. The demo path gained a unit with every type. Not tested end to end: a rhythm tapped in
  time (the judging is unit-tested), the microphone path of `play-note` (unit-tested `SteadyNotes`).
- 2026-11-26 – **learn-path framework:** plugin `learn-path` (replaces its placeholder) with the service `learnPath`:
  packages register paths of units of exercises as data and exercise types as components; a plugin's registrations
  go when it is switched off (`ctx.services.provide` now takes `forPlugin`, like core services). Pages: the path
  overview (points, daily streak, units done / next / locked in order) and the unit player ("Exercise 2 of 5",
  `TwProgress`, a result with the points). Progress is pure functions (`progress.ts`): 10 points per exercise, the
  streak by local calendar day, right/wrong per item and the weakest first for repetition. Built-in exercise type
  `choice`; the dev example plugin brings a small demo path. Not yet: real exercise types, content, hearts, reminders.
- 2026-11-26 – **Onboarding opens by itself:** the very first start goes straight into the assistant; once left with
  "Later" (or finished) it never pushes itself again. No home tile any more (and no tile progress bar): the help,
  the header badge (from `xl`, the header has no room below) and a new settings section ("Getting started · Step 3
  of 8 · Go on" / "✓ Done · Start again", also on phones) lead back. `ctx.ui.navigate` waits for the router, so a
  plugin can navigate from `activate`. E2E: a global setup stores a returning user (assistant left), every test
  starts from it; first-start tests use an empty state.
- 2026-11-26 – **Onboarding, part 3 (complete):** step "tune" embeds the tuner's small panel through the new
  service `tuner` (`panel` component, `instrument` prop, `all-tuned` event; the onboarding does not know the tuner
  plugin, and says so when Riffwerk is off). Step "chord": E minor as a chord box (guitar, ukulele) or marked keys
  (piano, also playable on the screen keyboard), the microphone plus chord analysis; success fires confetti (Web
  Animations, none with reduced motion). Tune only for string instruments, chord only for chord instruments.
  `persisted` refs gained `loaded`; the tuner's guidance moved to `tunerGuidance.ts` (page and panel). Step area
  31rem at every width, so "Next" stays put in all eight steps.
- 2026-11-25 – **Onboarding: leave and resume:** the step reached is stored; "Later" (instead of "Skip") goes home
  and the assistant opens there again. Until it is finished the first home tile says "Go on with getting started ·
  Step 3 of 6" with a bar along its bottom edge, and a header badge (desktop) shows the same and resumes on a click.
  Finishing shows a toast and removes both; the help starts it again from the first step. Core: generic
  `HomeTile.progress` (0 … 1) drawn by `TwCardButton`.
- 2026-11-25 – **Onboarding, part 2:** steps "connect" (three ways in: built-in microphone, USB interface, iPad
  adapter; the microphone opens from a click, a level bar that rises at once and falls back gently, "sound is coming
  in" above −40 dBFS) and "latency" (the settings' click test through `input.measureLatency`, result or reason
  inline, skippable). Both only when an instrument was chosen – steps carry `when(answers)`. The plugin asks for
  `audio-input`. Step area 31rem on phones, 25rem wider, so "Next" stays put in all six steps. Open: tune, first
  success (E minor).
- 2026-11-25 – **Tuner: tuned strings turn green:** a string counts as tuned after 500 ms within ±5 cents (the
  needle's green stays ±3); dropouts up to 250 ms as the string rings out no longer start the hold over; the reference
  tone does. A tuned string shows green with ✓ at once, even while it is still the one being played.
- 2026-11-25 – **Metronome pendulum + modes:** SVG pendulum that passes the middle on each click (angle from
  `transport.position` on the audio clock, once per frame; the weight slides with the tempo), numbered beat lights.
  Simple mode: tempo, pendulum, lights, start/stop (4 beats a bar). Pro mode adds beats per bar, tap tempo and
  "click sound" off for a silent, visual-only metronome (kept in plugin storage). First controller unit test.
- 2026-11-25 – **Glossary:** jargon in the UI so far explained – glossary plugin: package, mode, major/minor,
  semitone, octave, beat, bar, MIDI, audio interface; metronome: tap tempo; tuner: strobe, tuning peg (23 terms).
- 2026-11-25 – **Onboarding, part 1:** plugin `onboarding` with welcome (goals), experience → mode, instrument →
  packages (chosen ones on, other instrument packages off; nothing chosen = nothing switched), playing hand for
  guitars, done. No redirect on the first start: a "Start here" tile stays first on the home page until finished;
  `onboarding.start` (category `help`) shows in the help dialog. Header and step area keep their size, so the buttons
  never move. `persisted` moved to `src/shared/` and exported from the plugin API; `TwCheckCard`; unused core setting
  `onboardingDone` removed. Open: connect + level test, latency, tune, first success (E minor).
- 2026-11-23 – **MIDI + on-screen keyboard:** `input.midi` (Web MIDI: notes of every input in one stream, devices
  plugged in later included, note-on with velocity 0 counts as off; manifest permission `midi`, errors
  `input.midiUnsupported/Denied/NotPermitted`). Library control `TwPianoKeyboard`: every key a button (touch, mouse,
  Space/Enter), `note-on/off` once per press, `pressed` and `marked` keys, note names; geometry in `pianoKeys.ts`.
  First component test with @vue/test-utils.
- 2026-11-23 – **Chord recognition:** chroma (FFT magnitudes 70–2000 Hz folded onto 12 pitch classes, Hann window,
  8192 samples, ~12 per second) in a worklet; the best of the 24 major/minor triads by cosine similarity, at least
  0.8 (noise stays ≈ 0.55); `ChordTracker` counts a chord after 3 wins in a row. Triads and names live in `theory/`.
  Pitch and chroma share one class for "one worklet per source, many listeners" (`SharedWorklet`). Tests: generated
  strums (Em, C, G, D, Am, E vs Em) and the real worklet with oscillators (Em, E, C).
- 2026-11-23 – **Latency calibration:** 8 clicks 0.6 s apart through the speaker, the raw microphone recorded by a
  worklet that stamps each block with its audio frame; each click found by normalised cross-correlation (the earliest
  lag close to the best, each window ends before the next click), median of the clear matches; fewer than half heard
  → `input.latencyNotHeard`. Service `input.latency.measure()/ms()`, value in the settings, command
  `input.measureLatency`, section on the settings page. Browser test: an 80 ms loopback measures 79–84 ms.
- 2026-11-23 – **Tours and help:** core `tours/` (service `tours`): a tour is data (steps with a `data-tour`
  target, i18n title and text, optional page); it starts by itself on the page's first visit, "seen" is kept in
  the settings; coach marks light the target and dim the rest without blocking the page, Escape/Skip ends them.
  "?" (Shift+?) or the new header button opens the help: the page's tour and all keyboard shortcuts. Service views
  now get the plugin's tracker (`forPlugin(manifest, track)`), so a plugin's tours vanish with it. First tour: the tuner.
- 2026-11-23 – **P2 started:** tasks broken down in the status. **Plugin `metronome-ui`:** page and home tile,
  start/stop, tempo 30–250 BPM (buttons, slider, tap tempo from the last taps), beats per bar 2/3/4/6, a light per
  beat lit at the beat's audio time, commands `metronome-ui.open/toggle/setTempo`; tempo and beats kept. New
  library control `TwRange` (TwInput of type range).
- 2026-11-23 – **Reference tones do not move the meter:** the microphone hears the speaker too, so measuring
  pauses while a tapped reference sounds (its length + 0.3 s room tail); the smoothing is reset, the display says
  "Reference tone – measuring paused". Echo cancellation stays off (it bends pitch), subtracting the known tone is
  not reliable with room and speaker.
- 2026-11-23 – **Palette for everyone, louder tones:** the "Commands" button (Ctrl+K) shows in simple mode too
  (only undo/redo stays pro). Reference tones are levelled to the same average loudness (recordings were mixed at
  about −18 dBFS; now about +10 dB), peaks stay below −3 dBFS with a limiter as a safety net.
- 2026-11-22 – **Headstocks, round 2 + no jumping:** the bass has all keys in a row (layout `inline`) with
  big open-gear clover keys on a long natural maple head; guitars a dark veneer with binding and tulip machines,
  violin family a scroll with rosewood pegs, ukulele/banjo/mandolin pearl buttons; shadows, gloss, grain,
  fingerboard with frets, string gauges by pitch, a retainer where the treble strings run. Photos were not used:
  angled, often branded, and the pegs would sit differently in each. The tuner reserves room for its detail line
  and shows messages in one fixed slot below the start button, so nothing moves when a note comes (browser test).
- 2026-11-22 – **Recorded strings + octave fix:** guitar, ukulele, bass and banjo play recorded strings
  (FluidR3_GM SoundFont via midi-js-soundfonts, CC BY 3.0, 42 MP3s ≈ 0.6 MB, loaded on first tap, fetched by
  `scripts/fetch-tuner-samples.mjs`); the recordings are 0.1–6 cents off, a measured table corrects the playback
  rate (browser test: every sample ±1 cent). `pizzicato_strings` was dropped – an ensemble, its pitch wanders by
  15–40 cents. Violin family, mandolin, cavaquinho and balalaika stay computed (paired strings shimmer). Measuring
  the samples showed a real octave error: with an almost missing fundamental (low strings through a small
  microphone) YIN took half the period – now an octave check compares the interpolated dips.
- 2026-11-22 – **Tuner, round 4:** tapped strings sound like the instrument (Karplus–Strong pluck with an
  allpass for the exact pitch, a voice per instrument: decay, brightness, pick position, body resonances; bowed
  instruments pizzicato) – computed instead of samples: exact for every tuning and concert pitch, no licences,
  no download. Options behind a gear (dialog); always visible are instrument and tuning; simple mode: auto mode
  only, view options only, no own tuning. The headstock view replaces the gauge: a meter bar on top, the active
  string and key ring in the zone colour; drawn headstocks per family (guitar, bass, ukulele/cavaquinho, violin
  family with scroll and pegs, mandolin, banjo, balalaika) in wood and metal – generic shapes, no brand outlines.
- 2026-11-22 – **P1 code complete:** tuner pro mode chooses input device and channel (restarts while
  listening), own tuning per instrument (`custom:<instrument>`, a note per string within an octave of the
  standard), strobe view (three bands, drift ∝ cents, `useRafFn`); `persisted()` keeps the tuner choices.
  `npm run dev:lan` serves https (`@vitejs/plugin-basic-ssl`, dev only) for the iPad test. Recording harness:
  WAVs named `<what>_<note>_<cents>.wav` in `test/fixtures/recordings/` are checked to ±1 cent. Left for the
  maintainer: the recordings themselves and the iPad test.
- 2026-11-22 – **Tuner, round 3 + input:** strings held in tune for 0.6 s turn green with ✓, the display gets a
  green ring, "All strings are in tune" when done; the middle of the scale names the target string (a neutral
  mark while silent), cents only in pro mode; headstock view (pegs per instrument – flat headstock, violin scroll,
  banjo peghead – a peg tap plays the string). `input/`: services can give each plugin its own view
  (`provideService(…, { forPlugin })`), so only plugins with `audio-input` open the microphone; channel choice
  (mix or input n of a USB interface) with stable buses, `devicechange`, fallback when a device is unplugged.
- 2026-11-21 – **Class maps + scale labels:** the `Tw*` components pick classes from maps per prop instead of
  ternaries (`TwMenu` now has `direction`); the tuner's "Show scale" switch hides only the labels, the gauge
  stays. Open P1 items listed in the status.
- 2026-11-21 – **Tuner, round 2 + translations:** 14 instruments (theory `INSTRUMENTS`, `tuningsOf`;
  instrument first, tuning only where there is a choice), Hz under the note, labelled needle, arrow with
  "tune up/down", running line (last ~2.7 s, like Yousician), needle and line switchable (`TwToggle`, new in the
  UI library). The detector now reaches 30 Hz (window 4096; bass B0 and E1 work, before they did not).
  Translations live next to each `en.json` and each part registers its own; the `languages` plugin only picks
  the language, nothing lists the plugins; the translations test finds the files by pattern.
- 2026-11-21 – **Plugin `tuner`** (Riffwerk, replaces its placeholder): auto mode (nearest string, plain note when
  far from every string), "Choose string" with a reference tone, 10 tunings, concert pitch 415–466 Hz (pro mode),
  needle green within ±3 cents, words in simple mode ("Tune up"), cents and Hz in pro mode; choices in the
  plugin storage, microphone closes when the page is left. The `settings` service gives plugins the UI mode
  (ADR-003, no API change). E2E: Chrome plays a generated 110 Hz WAV as the microphone → "A2 – In tune!".
  Not done: strobe view (optional), custom tunings.
- 2026-11-21 – **analysis/**: service `analysis`. YIN pitch detection in an audio worklet (window 3072, hop
  2048 ≈ 23 estimates/s, 50–2000 Hz; since round 2 of the tuner window 4096 and 30–2000 Hz); the difference function runs
  through an FFT (0.48 ms instead of 8.2 ms per estimate – a render quantum has 2.7 ms). `PitchTracker` smooths:
  median of 5, noise gate, clarity filter, octave correction that accepts a persistent octave change.
  Generated fixtures: max 0.59 cent (sine) and 0.75 cent (plucked string, weak fundamental); in Chrome's real
  worklet an oscillator at 82.41/110/329.63 Hz came out within 0.03 cent. Listeners of one source share a worklet.
- 2026-11-21 – **input/**: service `input` with `AudioInput` (device list, permission state, one shared raw
  stream with filters off, users counted – the microphone closes with the last one; a stable bus node, so a
  device switch keeps everyone connected; browser errors become `input.*` error codes) and a level meter
  (RMS, peak, dBFS, clipping). Open: enforce the manifest permission `audio-input`, react to plugged devices.
- 2026-11-21 – **audio/**: service `audio` with `AudioEngine` (one context, created on first use, resume on
  the first gesture and in click handlers, master gain with fade), `Transport` (tempo 20–400 BPM, start/stop,
  position, beats scheduled 100 ms ahead on the audio clock) and `Metronome` (accented click). Commands and a
  metronome panel come with `metronome-ui` (P2).
- 2026-11-21 – **theory/**: `src/theory/notes.ts` (MIDI ↔ frequency with concert pitch, cents, names,
  parsing, nearest note) and `src/theory/tunings.ts` (guitar standard/drop D/half step down/DADGAD/open G/D/E,
  bass 4/5, ukulele; nearest string). Pure functions. Services register themselves (ADR-003):
  `ctx.services.get('theory')`; the plugin API knows no service, providers extend `ServiceMap` by declaration merging.
- 2026-11-21 – **P1 started: packages.** Manifest field `package` (`src/plugin-host/packages.ts`: riffwerk,
  taktwerk, tastenwerk, notenwerk, codewerk, studiowerk, stimmwerk); the plugins page groups by package
  ("For everyone" first) and switches a package as a whole (command `plugins.setPackageEnabled`, which
  switches each plugin, so the saved list of switched-off plugins stays the only state). New way of
  working (chapter 11): reasoning first, small steps, a commit proposal after each step.
- 2026-11-21 – **Logo in one SVG file:** `scripts/build-logo.mjs` writes only `src/shell/logo.svg`; it is the
  favicon and the header logo (inlined, theme colours via CSS variables with the amber tile as fallback).
  `src/shell/logoShape.ts` and `public/icon.svg` are gone.
- 2026-11-20 – **UI library + Storybook:** every clickable builds on `TwButton` (`variant="bare"` for card, menu row,
  text link); home tiles with a route are real links; `TwRadio` builds on `TwInput`. Storybook 10
  (`npm run storybook`) shows every `Tw*` component with its variants in both themes; a guard test
  requires a story per component. Storybook is a dev dependency only, nothing of it ships.
- 2026-11-20 – **Licences and credits:** `LICENSE` (Apache-2.0) and `NOTICE` (bundled fonts/outlines, runtime libraries), credits and legal notice in `docs/wiki/credits-and-legal.md` (all role models, open source and proprietary, with the trademark note). ATTRIBUTION.md and the generated THIRD-PARTY-NOTICES.md were dropped again; plugins that bundle libraries get a hand-written THIRD-PARTY-NOTICES.md.
- 2026-11-20 – **Ardour as role model:** pro DAW features added to 7.6 (ideas only, Ardour is GPL-2):
  playlists/takes and comping, range editing, routing matrix with sidechain, VCAs, monitor section,
  snapshots, tempo ramps, audio tools (stretch, pitch, transient slicing), EBU R128 loudness export,
  deep MIDI, clip launcher, WAM plugin hosting, editable shortcuts, video timeline later. New plugins
  `takes`, `audio-tools`, `routing`, `snapshots` (P6), `clip-launcher` (P7), `wam-host` (P8).
- 2026-11-20 – **Yousician as role model:** new section 7.5c (guided learning): skill paths in `learn-path`,
  real-time feedback per note and "practise these bars" in `play-along`, new plugins `progress` (daily
  workout, goals, weekly challenges, progress overview) and `arrangements` (song levels 1–5). P2 gets the
  first skill paths, daily goal and overview; P5 the rest.
- 2026-11-20 – **README and CONTRIBUTING:** the README is for users (logo, what Tonwerk does, how to use it, data, credits); setup, structure, rules, plugins, tests and the pre-commit hook moved to the new CONTRIBUTING.md.
- 2026-11-20 – **Logo:** treble clef (Bravura glyph, OFL) in front of a smaller "Tw"; a note head at the lower end of the T sits on the bottom staff line (E); the w has none (2026-11-20). One script (scripts/build-logo.mjs) generates src/shell/logoShape.ts and public/icon.svg.
- 2026-11-19 – **Package by feature:** `src/` is organised by feature instead of by layer. The layer
  folders `core/`, `components/`, `composables/`, `views/`, `utils/`, `ui/` and `i18n/` are gone; each
  feature (`app`, `shell`, `home`, `commands`, `palette`, `project`, `settings`, `plugin-host`, `toast`,
  `glossary`) has its view, components, logic, store, commands and repository in one folder. The mixed
  files were split by feature: `appCommands.ts` (→ commands of palette, home, settings, plugin host),
  `ui/registry.ts` (→ home tiles, toasts, glossary, settings sections, header items), `storage/db.ts`
  (→ table definitions in `shared/storage/db.ts`, repositories in their features), `app.ts` (→
  `app/startApp.ts` + `app/services.ts`). Generic code is in `src/shared/`. `test/unit/boundaries.test.ts`
  checks the new rules (shared imports no feature, no layer folders, no barrels in features).
- 2026-11-19 – **Language dropdown in the header:** new extension point `ctx.ui.registerHeaderItem`
  (shown from `lg` up) and `TwSelect` (native dropdown, scales to more languages). The language picker
  sits in the header on desktop and in the settings on every width.
- 2026-11-19 – **Learning game moved to P2:** `learn-path` first version (keyboard/piano + guitar, own wait
  mode) is now part of P2; P5 extends it (drums, voice, play-along engine). Tile "Learn an instrument" names
  the instruments and shows phase 2.
- 2026-11-19 – **Languages, logo, cursor:** core plugin `languages` pulled forward from P12: German +
  English, language picker in the settings (new `ctx.ui.registerSettingsSection`, `ctx.i18n.locale/setLocale`),
  remembers the choice, follows the browser language on first start, English again when switched off;
  `test/unit/translations.test.ts` checks the German keys. New logo: "Tw" in Fredoka as a vector path
  in front of a five-line music staff on an amber tile, generated by `scripts/build-logo.mjs` (header +
  favicon). Tile texts instrument-neutral ("Learn an instrument" / "Instrument lernen", "Instrument stimmen", "Mitspielen"). Every clickable element
  shows the hand cursor (base rule in `src/app/styles.css`).
- 2026-11-15 – **Plugins and docs:** the `welcome` plugin was split up. Every home tile is now its own
  core plugin: `glossary` (terms, page `/glossary` with search, tile) and placeholder plugins in
  `src/plugins/builtin/planned/` with the final ids (`tuner`, `learn-path`, `tab-player`, `chord-sheets`,
  `play-along`, `studio`). The plugins page labels core and community plugins. New logo: a "T" whose
  bar is a note beam and whose stem ends in a note head (header + `public/icon.svg`). All Markdown files
  are now English. Before that on the same day: `TwCardButton` takes its content as props, VueUse
  wherever it fits, `@/plugin-api` as the only app import for plugins, barrel files only at public
  boundaries, guard tests for the UI library and import boundaries.
- 2026-11-14 – **UI rework + rules:** the name stays **Tonwerk** (English candidates searched: Tonewright,
  Tunelark, Chordloft, Tonefold taken; Notelark, Soundkiln, Clefhaus, Musiklark free; Tonwerk chosen
  because of the -werk family). UI switched to **daisyUI 5** + own `Tw*` components (`src/shared/ui/`), shell
  split into small components (`src/components/<area>/`, composables, utils). Plugins have their own
  page `/plugins` and menu entry, phone navigation as a dock. New commands `app.setMode`, `app.setTheme`,
  `app.plugins`, `plugins.setEnabled` (the UI changes state only through commands). Skip link, native
  `<dialog>` for the palette. **LLM wiki** `docs/llm-wiki/` + skill `llm-wiki` + `npm run wiki:lint`.
  Web dev skills installed and reviewed (vuejs-ai, vercel-labs, addyosmani).
- 2026-11-14 – **English first:** the UI is English only. The German texts from P0 are drafts in
  `src/plugins/builtin/languages/locales/` for the future `languages` plugin (not registered). Language picker
  removed from the settings. Plan extended with play-along for all instruments incl. karaoke (7.5)
  and the learning game `learn-path` (7.5b), both P5.
- 2026-11-14 – **Plan extended:** notation editor visual + as text (TonScript, ABC, alphaTex, LilyPond
  import) in P9, package Codewerk (live coding, script API `tw`) + REST/MCP bridge in P10, AI assistant
  in P11, platform now P12.
- 2026-11-14 – **Renamed:** the program is now called **Tonwerk** (music for all instruments).
  "Riffwerk" is the guitar package; the -werk family is in chapter 1. Folder is now `tonwerk/`.
- 2026-11-14 – **P0 done.** Core + shell + plugins. Notes for later:
  - Placeholder tiles for planned areas come from `src/plugins/builtin/planned/`. When a feature plugin ships,
    delete its entry there and add the plugin folder with the same id.
  - New core services (audio, input, analysis …) become groups in `PluginContext`
    (`src/plugin-host/context.ts`); types plugins need are exported from `src/plugin-api.ts`.
  - Undo = snapshot of the project JSON (ADR-001). For large projects, switch to patches if needed.
  - Header: on phones < 420 px only the icon instead of the word mark; theme button from `sm` up
    (otherwise overflow in pro mode).
  - Dev preview: `.claude/launch.json` in the parent folder (`npm --prefix tonwerk run dev`).
- 2026-11-14 – Master plan created. Reference repository `storytold/soundcraft` analysed (Rust/egui,
  MIT/Apache-2.0, command architecture, DSP plugins, YIN pitch detection).
