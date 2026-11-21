<p align="center">
  <img src="src/shell/logo.svg" alt="Tonwerk logo: a treble clef and the letters Tw on a music staff" width="128" height="128">
</p>

<h1 align="center">Tonwerk</h1>

<p align="center">
  <b>One music program for everything, right in your browser.</b><br>
  Tune, learn, play along, write notes and record – guitar, bass, drums, piano, voice and more.
</p>

---

Tonwerk is made for people who have never played an instrument, and it grows with you: a **simple
mode** with big buttons and no jargon, and a **pro mode** with every detail. It runs in the browser
and keeps your data on your own device.

> **Status:** early development. The foundation is done; the first music features (starting with the
> tuner) are being built now. Tiles marked "Coming soon" show what is on the way.

## What you can do

**Available today**

- **Start page with tiles** for everything Tonwerk will do, so you always know where to go.
- **Simple and pro mode** – switch at the top right at any time.
- **Glossary** – every music word explained in plain language. Tap a word with a dotted underline
  anywhere in Tonwerk, or open the glossary tile.
- **Languages** – English and German; pick yours at the top right (desktop) or in the settings.
- **Light and dark** appearance, or follow your device.
- **Plugins** – almost everything in Tonwerk is a plugin you can switch on and off on the Plugins page.
- **Command list** – press <kbd>Ctrl</kbd>+<kbd>K</kbd> and type what you want to do.

**Coming next**

| | Feature |
|---|---|
| 🎚️ | **Tune your instrument** – play a note, Tonwerk tells you whether it is in tune |
| 🎓 | **Learn an instrument** – short, playful lessons for guitar, keyboard, drums and voice, then play a real song yourself |
| 📖 | **Play a song** – open tabs and sheet music, hide tracks, practise slower, loop the hard parts |
| 🎼 | **Chords & lyrics** – chord sheets with autoscroll, transposing and chord diagrams |
| 🎮 | **Play along** – play with your real guitar, keyboard, drums or voice and score points; karaoke included |
| 🎛️ | **Make music** – record, build beats, mix and export |

Later: offline use and installing it on your iPad, a notation editor (visual and as text), live coding,
an AI assistant that runs on your own computer, a desktop app and more. The full plan is in [MASTERPLAN.md](MASTERPLAN.md).

## Try it

Tonwerk is not online yet. To try the current version on your computer you need
[Node.js](https://nodejs.org/) (version 20.19 or newer):

```bash
npm install
npm run dev
```

Then open <http://localhost:5173> in your browser.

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
