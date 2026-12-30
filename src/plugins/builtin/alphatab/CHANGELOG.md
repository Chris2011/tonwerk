# Changelog – Song files (alphaTab)

The plugin `alphatab`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.9.0] – 2026-12-30 · Tonwerk 0.30.0

### Added

- Guitar Pro 7 and 8: "let ring throughout" of a track is read; its notes ring on and say so in the tab.

## [1.8.0] – 2026-12-30 · Tonwerk 0.28.0

### Added

- **Several verses** (`verse` of a `Lyric`) are opened and saved in Guitar Pro 6 to 8, MusicXML and alphaTex, and stand in
  straight rows on the sheet. MIDI files get the first.

## [1.7.0] – 2026-12-30 · Tonwerk 0.25.0

### Added

- Tabs keep their second voice when they are opened, and in Guitar Pro (5 to 8), MusicXML and alphaTex.

### Changed

- `wholeBar` is part of the plugin API.

## [1.6.0] – 2026-12-30 · Tonwerk 0.24.0

### Added

- `projectToSheet`: a score to be shown, with a hyphen behind each syllable whose word goes on.
- MIDI files have the words of the first part that has some.

### Fixed

- Words saved as Guitar Pro or alphaTex fell apart into syllables.
- Words of notes played a little early stood under the note before.

## [1.5.1] – 2026-12-30 · Tonwerk 0.23.1

### Changed

- Bars of a tab that are empty or not full are filled with rests (`wholeBar`).

### Fixed

- `projectToScore` failed on a tab with an empty bar after a note, or shorter than the song: nothing could be saved.
- MIDI files get the key signatures of the song.

## [1.5.0] – 2026-12-30 · Tonwerk 0.23.0

### Added

- `checkTex(text)`: what is wrong with an alphaTex text, line by line.

## [1.4.0] – 2026-12-30 · Tonwerk 0.22.0

### Added

- Two hands on two staves (`projectToScore(project, hands)`), saved so as Guitar Pro 6 to 8, MusicXML and alphaTex.

### Fixed

- The left hand of a piano is no longer lost when a Guitar Pro, MusicXML or alphaTex file is opened as a song.
- A piano from a Guitar Pro file opens as notes, not as a tab.

## [1.3.1] – 2026-12-29 · Tonwerk 0.21.0

### Fixed

- Drums are written up to the next hit or the end of the beat, instead of as sixteenths with rests or with ties.

## [1.3.0] – 2026-12-29 · Tonwerk 0.20.0

### Added

- Sheet music made from notes shows triplets – three eighths or three quarters – and how loud a part is played.

### Fixed

- Songs saved as MusicXML or Guitar Pro 5 keep triplets and dynamics: bars with triplets were written too long.

## [1.2.2] – 2026-12-29 · Tonwerk 0.19.0

### Fixed

- A bass is written in the bass clef an octave above its sound, as usual, instead of far below the lines.

## [1.2.1] – 2026-12-29 · Tonwerk 0.18.0

### Fixed

- Triplets of a tab are written: saved files and the sheet show them as triplets.

## [1.2.0] – 2026-12-26 · Tonwerk 0.10.0

### Added

- The words and chords of a score are read into the song – from MusicXML, Guitar Pro and capella files – so singing along,
  the studio's chord row and the band have them.

### Fixed

- MusicXML: a chord keeps its bass note (`C/G`), and a word sung over several notes stays one word. Packed files (`.mxl`)
  get the same care as plain ones.

## [1.1.2] – 2026-12-26 · Tonwerk 0.8.0

### Fixed

- MusicXML of Sibelius: a second row of chords and footnotes, unreadable above the staff, are left out, and `C743` is
  C7sus4.

## [1.1.1] – 2026-12-25 · Tonwerk 0.6.0

### Fixed

- A MusicXML score names its composer after "Music by", not who arranged or typed it.

## [1.1.0] – 2026-12-25 · Tonwerk 0.5.0

### Added

- Tabs keep their triplets and other tuplets in the song, and a pick-up bar is a short bar of its own.
- Writes songs as Guitar Pro 7, alphaTex and MIDI for the format plugins (`writeProject`); tab tracks go into the score
  with their tuning, capo, strings, frets, chords and techniques, not only instrument tracks.
- Writes MusicXML (own writer, `writeMusicXml`); lyrics and the song's chords go into the score too.
- Notes tied over in Guitar Pro and MusicXML files (piano, drums …) come in as one note, not a new stroke.
- Writes Guitar Pro 5 (own writer, `writeGp5`, version 5.10) and GPX (`writeGpx`: alphaTab's GPIF score in an
  uncompressed BCFS container). A note tied over stays on its string in GP5, as Guitar Pro links ties by string.
- Notes keep how they are played: accents as velocity, staccato, slurs and hammer-ons as legato, “pizz.” until “arco” as
  pizzicato. MusicXML is written with staccato, slurs, “pizz.” and “arco”.
- A song of a collection in a MusicXML file has its own title, not that of the collection.

## [1.0.1] – 2026-12-08 · Tonwerk 0.4.0

### Changed

- An icon of its own, on the plugins page and in the plugin portal.

## [1.0.0] – 2026-11-29 · Tonwerk 0.1.0

### Added

- Reads Guitar Pro, MusicXML, Capella and alphaTex files for the tab player and the format plugins.
