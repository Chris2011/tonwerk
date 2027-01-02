<p align="center">
  <img src="src/shell/logo.svg" alt="Tonwerk logo: a treble clef and the letters Tw on a music staff" width="128" height="128">
</p>

<h1 align="center">Tonwerk</h1>

<p align="center">
  <a href="https://github.com/Chris2011/tonwerk/actions/workflows/ci.yml"><img src="https://github.com/Chris2011/tonwerk/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
</p>

<p align="center">
  <b>One music program for everything, right in your browser.</b><br>
  Tune, learn, play along, write notes and record – guitar, bass, drums, piano, voice and more.
</p>

---

Tonwerk is made for people who have never played an instrument, and it grows with you: a **simple
mode** with big buttons and no jargon, and a **pro mode** with every detail. It runs in the browser
and keeps your data on your own device.

> **Status:** early development. Tuner, metronome, lessons, your song library, the tab player, playing along and the
> studio work today.

<p align="center">
  <img src="docs/screenshots/home.png" alt="Tonwerk's start page: a tile for each thing you can do" width="720">
</p>

## What you can do

**Available today** – each with its own page and pictures:

- **[Tuner](src/plugins/builtin/tuner/README.md)** for 14 string instruments – guitar with 6, 7 or 12 strings, bass with 4 or
  5, ukulele, violin, viola, cello, cavaquinho, mandolin, balalaika and banjo. Play a string: you see the note and a
  needle, it says "tune up" or "tune down", and turns green when it is right. Tap a string to hear how it should
  sound. Pro mode adds your own tuning, the concert pitch, a strobe view and the input of an audio interface.
- **[Metronome](src/plugins/builtin/metronome-ui/README.md)** – a steady click in any tempo, with tap tempo and a light for
  each beat.
- **[Song library](src/plugins/builtin/library/README.md)** – drop in Guitar Pro, MusicXML, MuseScore, alphaTex and MIDI files; find them
  by title, artist or instrument.
- **[Tab player](src/plugins/builtin/tab-player/README.md)** – tab, notation or both, played with a cursor that follows the
  music. Slow it down, loop the hard bars, hide or mute tracks, and read the name of every line and note.
- **[Play along](src/plugins/builtin/play-along/README.md)** – play a song from the library on a MIDI keyboard, the
  screen keyboard, your guitar or bass, and see note by note whether you hit it.
- **[Studio](src/plugins/builtin/studio/README.md)** – record your own songs, track by track. Begin with a
  **[template](src/plugins/builtin/templates/README.md)**, tap a **[beat](src/plugins/builtin/beat-maker/README.md)**, add
  **[loops](src/plugins/builtin/loops/README.md)**, or choose a few chords and let a
  **[band](src/plugins/builtin/session-players/README.md)** play along, get
  **[a tune for your words, chords for your tune, or an easier song](src/plugins/builtin/songwriting/README.md)**, or
  **[the notes of a recording](src/plugins/builtin/transcribe/README.md)**,
  **[split a song](src/plugins/builtin/stem-split/README.md)** into vocals, drums, bass and the rest, and
  **[jam](src/plugins/builtin/clip-launcher/README.md)** with the parts of your song. Then the
  **[mixer](src/plugins/builtin/mixer/README.md)** with effects, **[mastering](src/plugins/builtin/mastering/README.md)** in one
  step, and the **[export](src/plugins/builtin/export-audio/README.md)** as WAV, FLAC, MP3, OGG or Opus.
- **[Tabs and notes](src/plugins/builtin/notation-editor/README.md)** – write a tab on a fretboard, or notes on a staff with piano keys or a MIDI keyboard; hear them,
  save them for Guitar Pro, MuseScore and others. Or type them as text: `c4 d e f`.
- **[Music from text](src/plugins/builtin/live-coding/README.md)**: type `drums: kick hihat snare hihat` and hear it at once,
  change it while it plays, and make a song of it.
- **[Music ideas](src/plugins/builtin/scripting/README.md)** – let Tonwerk make up chords, a tune, a beat or a scale to practise, until
  you like it. For those who like to program: **scripts** in JavaScript that write and change your song.
- **[Remote control](src/plugins/builtin/remote-api/README.md)** – let programs and AI agents on your computer use Tonwerk, each
  only after your yes. Comes as a small package for Node.js.
- **[Sound editor](src/plugins/builtin/sound-editor/README.md)** – open or record one sound, cut out what is too much,
  take the noise out, fade it, make it louder, and save it as MP3 or WAV or take it on into the studio.
- **[Learn an instrument](src/plugins/builtin/learn-path/README.md)** – short, playful lessons for guitar and piano with points
  and a daily streak; **[My progress](src/plugins/builtin/progress/README.md)** shows your daily goal and how far you got.
- **[Getting started](src/plugins/builtin/onboarding/README.md)** – a short assistant on the first start sets Tonwerk up for
  you and your instrument.
- **[Glossary](src/plugins/builtin/glossary/README.md)** – every music word explained in plain language. Tap a word with a
  dotted underline anywhere in Tonwerk, or open the glossary tile.
- **Install it and use it offline** – in Chrome or Edge choose "Install Tonwerk", on the iPad "Add to Home Screen":
  Tonwerk gets its own icon and window and keeps working without internet. A new version asks before it loads.
- **Simple and pro mode** – switch at the top right at any time.
- **[Languages](src/plugins/builtin/languages/README.md)** – English and German.
- **Light and dark** appearance, or follow your device.
- **Plugins** – almost everything in Tonwerk is a plugin you can switch on and off on the Plugins page
  (in simple mode: Settings › Plugins), one by one or a whole instrument package (Riffwerk for guitar, bass and ukulele …) at once.
- **More from the [plugin portal](https://chris2011.github.io/tonwerk/)** – copy a plugin's address and paste it on
  the Plugins page: **[Chords & lyrics](plugins/chord-sheets/README.md)** with **[setlists](plugins/setlists/README.md)**,
  ChordPro and text tabs, the **[chord library](plugins/chord-library/README.md)**, the
  **[chord trainer](plugins/chord-trainer/README.md)**, **[keys](plugins/keys/README.md)**,
  the **[fretboard](plugins/fretboard/README.md)** under the tab player and the
  **[AI assistant](plugins/ai-assistant/README.md)** with your own local model. Tonwerk keeps them, so they work offline
  too.
- **Command list** – press <kbd>Ctrl</kbd>+<kbd>K</kbd> and type what you want to do.
- **Help and tours** – <kbd>?</kbd> or the ? button tells you what the open page is for, shows its tour again and answers
  its questions, with all keyboard shortcuts and the **[FAQ](src/plugins/builtin/faq/README.md)**: short answers to what people often ask.
  Or type a question there – the help answers from the FAQ, the glossary, the tours and the commands.
- **[Taktilo](src/plugins/builtin/avatar-guide/README.md)**, your guide – an eighth note come alive, in 3D, in the
  corner of every page. Click him for help with the page you are on or with what just went wrong; he never
  interrupts you. He can read his answers aloud and, with the AI assistant, take any question.
- **AI assistant** – chat with an AI model that runs on your own computer (Ollama, LM Studio …): no account, nothing
  goes to the internet. It answers from Tonwerk's help and can change things in Tonwerk after you say yes.

<p align="center">
  <img src="docs/screenshots/tab-player.png" alt="The tab player with notation, tab, the track list and the fretboard" width="720">
</p>

<p align="center">
  <img src="docs/screenshots/studio.png" alt="A song in the studio: its parts and chords in rows, the tracks of the band below" width="720">
</p>

Later: scripts that write music, speech input for Taktilo, apps
for Windows, macOS, Linux, iPad and Android, and more. The full plan is in [MASTERPLAN.md](MASTERPLAN.md).

## Try it

Tonwerk will run at <https://chris2011.github.io/tonwerk/> from its first release on – open it there and install it
as an app. To try the current version on your computer you need
[Node.js](https://nodejs.org/) (version 20.19 or newer):

```bash
npm install
npm run dev
```

Then open <http://localhost:5173> in your browser.

### Desktop app

Tonwerk also comes as a program for your computer, with a window of its own and everything inside, so it works without internet from
the start. Download it from the [newest release](https://github.com/Chris2011/tonwerk/releases/latest):

- **Windows:** `Tonwerk_…-setup.exe`. It needs no administrator.
- **macOS** (13.3 or newer): `Tonwerk_…_universal.dmg`
- **Linux:** `Tonwerk_….AppImage` or `.deb`

The installers are not signed yet. Windows says "Windows protected your PC": **More info**, then **Run anyway**. macOS refuses the first
start: **System Settings › Privacy & Security › Open Anyway**. Only do this with a file from the address above.

The desktop app and the browser keep their songs apart. To take songs along, save them as files and open them in the other one.

## Your data

Everything stays in your browser on your device: settings, projects and plugin data. Tonwerk needs no
account and sends nothing to a server. Later features that use the microphone or MIDI will always ask
first and are never required.

## Inspired by

These programs showed what good music software can be:

- **Making music:** SoundCraft, Ardour, Cakewalk, BandLab, LMMS
- **Notation and tabs:** MuseScore Studio, TuxGuitar, Guitar Pro, LilyPond, Songsterr, Ultimate Guitar, Tabs for iPad
- **Learning and playing along:** Yousician, GuitarTuna, Duolingo, Guitar Hero, SingStar, UltraStar Deluxe
- **Programming music:** Sonic Pi, Strudel, TidalCycles

Tonwerk is an independent project and not affiliated with any of them.
See [Credits and legal notice](docs/wiki/credits-and-legal.md).

## Contributing

Want to help build Tonwerk? Setup, project structure and rules are in [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

Tonwerk is licensed under the **Apache License 2.0** – see [LICENSE](LICENSE) and [NOTICE](NOTICE).
Bundled fonts keep their own licence (SIL Open Font License 1.1), as listed in [NOTICE](NOTICE) and under
[Credits](docs/wiki/credits-and-legal.md#credits).
