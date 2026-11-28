# Changelog

All notable changes to Tonwerk, for users. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and the versions [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

**Releasing** (see [CONTRIBUTING.md](CONTRIBUTING.md#releases)): set the version in `package.json`, turn
"Unreleased" into `## [<version>] – <YYYY-MM-DD>`, push to `main`. GitHub Actions then builds and publishes the
release and puts the web app online.

## [Unreleased]

### Added

- **Tuner** for 14 string instruments with common tunings, a headstock view, reference tones and, in pro mode, own
  tunings, concert pitch, a strobe view and the input of an audio interface.
- **Metronome** with tap tempo and a light for each beat.
- **Learn an instrument:** short lessons for guitar and piano with points and a daily streak; **My progress** with a
  daily goal.
- **Getting started:** an assistant on the first start that sets Tonwerk up for you and your instrument.
- **Song library:** Guitar Pro (3–7, GPX), MusicXML, alphaTex and MIDI files kept in the browser, with search.
- **Tab player:** tab, notation or both, played with a cursor; tempo 25–150 %, loops, count-in, click; hide, mute
  and solo tracks; names of every line and, if you like, of every note; MIDI songs as notation.
- **Fretboard** under the player with the notes sounding now, mirrored for left-handed players.
- **Install Tonwerk as an app** (Chrome, Edge, iPad): works without internet and asks before it updates.
- **Glossary** of every music word, **simple and pro mode**, **English and German**, light and dark, plugins you can
  switch on and off, a command list (<kbd>Ctrl</kbd>+<kbd>K</kbd>) and guided tours.
