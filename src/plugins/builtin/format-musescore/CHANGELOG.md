# Changelog – MuseScore files

The plugin `format-musescore`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.4.0] – 2026-12-30 · Tonwerk 0.28.0

### Added

- Several verses, opened and saved.

## [1.3.0] – 2026-12-30 · Tonwerk 0.25.0

### Added

- Tabs keep their second voice, opened and saved.

### Fixed

- Triplets in tabs were opened as plain notes, too long for their bar.

## [1.2.0] – 2026-12-30 · Tonwerk 0.22.0

### Added

- A piano is saved on two staves, and opened songs remember which hand plays a note.

## [1.1.0] – 2026-12-29 · Tonwerk 0.20.0

### Added

- Saved songs keep their dynamics.

### Fixed

- Saved songs keep triplets: bars with them were written too long.

## [1.0.0] – 2026-12-25 · Tonwerk 0.5.0

### Added

- Opens MuseScore scores – `.mscz` and `.mscx` of MuseScore 4 – with a reader of its own: every part as a
  track (all its staves together), parts with strings as tabs with their frets, drums as the General MIDI kit; chord
  symbols, lyrics with their syllables, tied notes as one, dynamics and accents as velocity, staccato,
  slurs and pizzicato as the way a note is played; tempo, meter and key. Each part sounds with its MIDI program, the nearest sound here.
- Saves songs for MuseScore (`.mscz`, own writer): every track a part with MuseScore's nearest instrument – so
  MuseScore plays it with its own sound again, MuseSounds where installed –, tabs with strings and frets, drums as a
  drum set; notes, rests, ties, chord symbols, lyrics, staccato, slurs, pizzicato, tempo, meter and key. Simple mode offers it as "For
  MuseScore".
- Glossary: MuseScore.
