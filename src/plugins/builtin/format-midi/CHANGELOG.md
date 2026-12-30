# Changelog – MIDI files

The plugin `format-midi`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.2.2] – 2026-12-30 · Tonwerk 0.24.0

### Fixed

- Umlauts and other letters in words and names are read right where the file has them in UTF-8.

## [1.2.1] – 2026-12-30 · Tonwerk 0.23.1

### Fixed

- Channels of one track with the same instrument are one part: Guitar Pro and Tonwerk bend notes on a channel of their own.

## [1.2.0] – 2026-12-25 · Tonwerk 0.5.0

### Added

- Saves songs as MIDI (type 1, `.mid`) – simple mode offers it as "As MIDI, for any music program". Notes are
  written on a sixteenth grid.

## [1.1.0] – 2026-12-08 · Tonwerk 0.4.0

### Added

- Reads the words of MIDI karaoke files (.kar) and of MIDI files with lyrics: each syllable at its time, with its
  lines, on the melody they are sung to; the song's title from the karaoke header.

### Changed

- An icon of its own, on the plugins page and in the plugin portal.

## [1.0.0] – 2026-11-29 · Tonwerk 0.1.0

### Added

- Opens MIDI files (.mid): the notes of every instrument, tempo, time signature and key.
