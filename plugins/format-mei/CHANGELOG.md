# Changelog – MEI files

The plugin `format-mei`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.0.0] – Unreleased

### Added

- Opens MEI scores (`.mei`, common Western notation) with a reader of its own: every staff as a track with its name and
  MIDI instrument, drums by their clef; notes, chords, rests, dots, tuplets, ties, accidentals and transposing staves;
  words with their syllables, chord symbols, tempo; meter and key with their changes.
- Saves songs as MEI 5, in pro mode; MuseScore opens them.
- Glossary: MEI.
