# Changelog – ABC tunes

The plugin `format-abc`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.0.0] – Unreleased

### Added

- Opens ABC notation (`.abc`, standard 2.1) with a reader of its own – the first tune of a file: title, composer,
  meter, unit length, tempo, key and mode; every voice (`V:`) as a track, with its MIDI program, drums on channel
  10; notes with accidentals and octaves, lengths, rests, chords, ties, broken rhythm, tuplets, chord symbols and
  lyrics (`w:`); meter, tempo and key changes in the music.
- A tune pasted as text (**Paste text** in the song library) or saved as `.txt` opens as ABC when it is one.
- Saves songs as ABC: a voice for each track, chord symbols, lyrics, ties; in pro mode (**Save as …**).
- Glossary: ABC notation.
