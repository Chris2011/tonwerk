# Changelog – LilyPond files

The plugin `format-lilypond`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.6.0] – Unreleased

### Added

- Colours and suggestions while you type LilyPond: commands, keys, times, tunings and drums, with what they mean.

## [1.5.0] – 2026-12-30

### Added

- **Notes and tabs as LilyPond text**, typed with the sheet beside it: short, with a help, and with mistakes in plain words at
  their line.
- A file of rests only opens as an empty song; rests at the end keep their bars.

## [1.4.0] – 2026-12-30

### Added

- Several verses: each further `Lyrics` or `\addlyrics` of a voice, opened and saved with its number.

## [1.3.0] – 2026-12-30

### Added

- **Both hands of a piano**: the staves of a `PianoStaff` are opened as one part, and saved so.

## [1.2.0] – 2026-12-30

### Added

- Tabs keep their second voice, opened and saved.

### Fixed

- Triplets in tabs were opened as plain notes, too long for their bar.

## [1.1.0] – 2026-12-29

### Added

- Writes dynamics.

### Fixed

- Saved songs keep triplets: bars with them were written too long.
- A dynamic counts for the note it stands behind, not only for the next.

## [1.0.1] – 2026-12-27

### Fixed

- `\relative` without a first pitch counts from middle c in files made for LilyPond before 2.18: they sounded an octave too
  low.
- An octave mark after a space (`a ,`) belongs to the note before it.

## [1.0.0] – 2026-12-25

### Added

- Opens LilyPond scores (`.ly`) with a reader of its own for the part of the language songs are written in: variables and
  simple music functions, `\relative`, `\fixed` and `\transpose`, Dutch, English, German and Romance (do re mi) note names,
  chords, rests, ties, tuplets and unfolded repeats; staves, voices, drums, tabs with their tuning, chord names and words; key, meter,
  tempo, pickup, dynamics, names and MIDI instruments.
- A score pasted as text (**Paste text** in the song library) or saved as `.txt` opens as LilyPond when it is one.
- Saves songs as LilyPond 2.24, in pro mode: a staff per track, tabs as `TabStaff`, drums, chord names and words – ready to
  make a page and a MIDI file.
- Reads what older and hand-made scores write, tried on the 1,781 one-file pieces of the Mutopia Project (all but 37 open):
  long names of blocks, music handed to functions, instruments that sound an octave lower, and of a page to print and a
  score to hear the one to hear.
- What the reader does not know – a note name, a language – it says with its line, instead of guessing.
- Glossary: LilyPond.
