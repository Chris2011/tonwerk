# Changelog – Tab player

The plugin `tab-player`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.2.3] – 2026-12-30 · Tonwerk 0.25.0

### Changed

- A second voice is drawn in a darker grey, easier to read.

## [1.2.2] – 2026-12-30 · Tonwerk 0.24.0

### Fixed

- Songs without a sheet of their own, like MIDI and ABC files, show their words with hyphens between the syllables.

## [1.2.1] – 2026-12-30 · Tonwerk 0.22.0

### Fixed

- Songs without a sheet of their own, like MIDI files, show a piano played with two hands on two staves.

## [1.2.0] – 2026-12-25 · Tonwerk 0.5.0

### Added

- **Print**, or save as a PDF: what is shown – tab, notes or both, the tracks not hidden – as pages, no row cut in two.

### Fixed

- Going from one song straight to another shows the notes of the new one, not only its title.
- A song opens at the top of its page, with the play button in sight; the sheet follows the music only once it plays.
- A song with drums and no tab (from MIDI or MuseScore) no longer draws the drums on the fretboard, which showed
  nothing and filled the console with errors.

## [1.1.1] – 2026-12-08 · Tonwerk 0.4.0

### Changed

- An icon of its own, on the plugins page and in the plugin portal.

## [1.1.0] – 2026-12-02 · Tonwerk 0.3.0

### Added

- Offered in the library only for songs with tab or notes – not for a bare chord sheet.
- Answers in the FAQ (practising slowly, no sound).
- The command `tab-player.state` – what the player is doing (song, playing, bar and second, speed, loop, count-in,
  metronome, tracks), for the remote API (`GET /api/player`) and the AI assistant.
- The command `tab-player.screenshot` – a PNG of the sheet as it looks (with the music font), for the remote API
  (`GET /api/screenshot`) and MCP clients, which see it as an image.

## [1.0.1] – 2026-11-29 · Tonwerk 0.2.0

### Changed

- `tab-player.setTrack` describes its parameters (JSON Schema), so the remote API lists them in its OpenAPI description.

## [1.0.0] – 2026-11-29 · Tonwerk 0.1.0

### Added

- Shows a song from your library as tab or notation and plays it; tap a bar to jump there.
- Simple mode: tab and a big Play button; pro mode: tab, notes or both, page or endless layout.
- Practice: tempo 25–150 % without changing the pitch, loop bars (drag, or tap the first and the last bar), +5 % each
  pass, count-in and click.
- Tracks: hide, mute, solo and volume per track, kept for each song.
- Names of every line (notation and tab strings) and, if you like, of every note on the tab.
- MIDI songs as notation (notes on a sixteenth grid).
- Panels under the sheet for other plugins (`tabPlayer.registerPanel`), e.g. the fretboard.
