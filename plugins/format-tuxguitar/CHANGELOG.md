# Changelog – TuxGuitar files

The plugin `format-tuxguitar`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.0.1] – Unreleased

### Fixed

- Triplets in tabs were opened as plain notes, too long for their bar.

## [1.0.0] – 2026-12-25

### Added

- Opens TuxGuitar songs (`.tg`) with readers of its own – the ZIP of TuxGuitar 2 and the binary files of TuxGuitar
  1.0, 1.1, 1.2, 1.3 and 1.5: title and artist, tempo and meter per measure, the key, the capo; guitars and basses as
  tabs with strings, frets, ties and techniques (hammer-on, slide, bend, vibrato, palm mute, let ring, natural
  harmonic, dead note), drums as a drum kit, every other track as notes.
- A 1.x file with what Tonwerk does not read yet (chords, texts, a second voice, repeats, lyrics, grace notes, trills,
  tremolo) says so: TuxGuitar 2 opens it and saves it anew.
- Glossary: TuxGuitar.
