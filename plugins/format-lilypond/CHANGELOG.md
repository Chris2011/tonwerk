# Changelog – LilyPond files

The plugin `format-lilypond`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.0.0] – Unreleased

### Added

- Opens LilyPond scores (`.ly`) with a reader of its own for the part of the language songs are written in: variables and
  simple music functions, `\relative`, `\fixed` and `\transpose`, Dutch, English and German note names, chords, rests,
  ties, tuplets and unfolded repeats; staves, voices, drums, tabs with their tuning, chord names and words; key, meter,
  tempo, pickup, dynamics, names and MIDI instruments.
- A score pasted as text (**Paste text** in the song library) or saved as `.txt` opens as LilyPond when it is one.
- Saves songs as LilyPond 2.24, in pro mode: a staff per track, tabs as `TabStaff`, drums, chord names and words – ready to
  make a page and a MIDI file.
- What the reader does not know – a note name, a language – it says with its line, instead of guessing.
- Glossary: LilyPond.
