# Changelog – ABC tunes

The plugin `format-abc`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.7.0] – Unreleased

### Added

- Colours and suggestions while you type ABC: the lines at the top, keys, times, lengths, tempo and dynamics, with what they mean.

## [1.6.0] – 2026-12-30

### Added

- Several verses: each further `w:` line below the same music, opened and saved.

## [1.5.0] – 2026-12-30

### Added

- **Both hands of a piano**: two voices in a brace (`%%score {1 2}`) are opened as one part, and saved so.

### Fixed

- After a change of meter, a second voice was told its bars were too long or too short.

## [1.4.0] – 2026-12-30

### Added

- A second voice within a bar (`&`) is read, and written for tabs that have one.

## [1.3.1] – 2026-12-30

### Changed

- The help below a text says how words are written (`w:`).

## [1.3.0] – 2026-12-30

### Added

- Staccato (`.C`) and slurs (`(C D E)`), read and written.

## [1.2.0] – 2026-12-30

### Added

- ABC can be written by hand in the notation editor; what is wrong is told at its line.

### Changed

- Saved tunes count in quarters or eighths where every note allows it, and notes of one beat stand together.

### Fixed

- A held note is written with its length before the tie, as ABC wants it; it came back too short.

## [1.1.0] – 2026-12-29

### Added

- Reads the dynamics `!ppp!` to `!fff!`, and writes them.

### Fixed

- Saved songs keep triplets: bars with them were written too long.

## [1.0.0] – 2026-12-25

### Added

- Opens ABC notation (`.abc`, standard 2.1) with a reader of its own – the first tune of a file: title, composer,
  meter, unit length, tempo, key and mode; every voice (`V:`) as a track, with its MIDI program, drums on channel
  10; notes with accidentals and octaves, lengths, rests, chords, ties, broken rhythm, tuplets, chord symbols and
  lyrics (`w:`); meter, tempo and key changes in the music.
- A tune pasted as text (**Paste text** in the song library) or saved as `.txt` opens as ABC when it is one.
- Saves songs as ABC: a voice for each track, chord symbols, lyrics, ties; in pro mode (**Save as …**).
- Glossary: ABC notation.
