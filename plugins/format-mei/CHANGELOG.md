# Changelog – MEI files

The plugin `format-mei`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.4.0] – Unreleased

### Added

- Several verses, opened and saved.

## [1.3.0] – 2026-12-30

### Added

- **Both hands of a piano**: two staves in a brace are opened as one part, and saved so.

## [1.2.0] – 2026-12-30

### Added

- The second voice of a tab is saved, as a layer of its own.

## [1.1.0] – 2026-12-29

### Added

- Reads dynamics (`dynam`, ppp to fff), and writes them.

### Fixed

- Saved songs keep triplets: bars with them were written too long.

## [1.0.0] – 2026-12-25

### Added

- Opens MEI scores (`.mei`, common Western notation) with a reader of its own: every staff as a track with its name and
  MIDI instrument, drums by their clef; notes, chords, rests, dots, tuplets, ties, accidentals and transposing staves;
  words with their syllables, chord symbols, tempo; meter and key with their changes.
- Saves songs as MEI 5, in pro mode; MuseScore opens them.
- Glossary: MEI.
