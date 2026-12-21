# Changelog – Song files (alphaTab)

The plugin `alphatab`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.1.0] – Unreleased

### Added

- Writes songs as Guitar Pro 7, alphaTex and MIDI for the format plugins (`writeProject`); tab tracks go into the score
  with their tuning, capo, strings, frets, chords and techniques, not only instrument tracks.
- Writes MusicXML (own writer, `writeMusicXml`); lyrics and the song's chords go into the score too.
- Writes Guitar Pro 5 (own writer, `writeGp5`, version 5.10) and GPX (`writeGpx`: alphaTab's GPIF score in an
  uncompressed BCFS container).

## [1.0.1] – 2026-12-08 · Tonwerk 0.4.0

### Changed

- An icon of its own, on the plugins page and in the plugin portal.

## [1.0.0] – 2026-11-29 · Tonwerk 0.1.0

### Added

- Reads Guitar Pro, MusicXML, Capella and alphaTex files for the tab player and the format plugins.
