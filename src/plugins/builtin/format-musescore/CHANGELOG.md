# Changelog – MuseScore files

The plugin `format-musescore`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.0.0] – Unreleased

### Added

- Opens MuseScore scores – `.mscz` and `.mscx` of MuseScore 4 – with a reader of its own: every part as a
  track (all its staves together), parts with strings as tabs with their frets, drums as the General MIDI kit; chord
  symbols, lyrics with their syllables, tied notes as one, dynamics and accents as velocity, staccato as a shorter
  note; tempo, meter and key. Each part sounds with its MIDI program, the nearest sound here.
- Glossary: MuseScore.
