# Changelog – Chords & lyrics

The plugin `chord-sheets`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.2.0] – Unreleased

### Added

- **Print**, or save as a PDF: the sheet as you see it, transposed and with its capo, the shapes and your note.

### Changed

- Chords in your language: German shows Hm, not Bm – B flat stays B♭, so that nobody mixes them up.
- No tile of its own on the home page: it opened the song library, which has a tile.

## [1.1.0] – 2026-12-08

### Added

- Stage mode (`?stage=1`): large text, the tools out of the way, the screen kept on (Wake Lock); a foot pedal – or
  Page Down, the arrow keys and space – turns pages forward and back, Escape leaves it.
- An own note per song ("Capo 2 · count in four bars"), written above the sheet and shown large on stage; kept
  with the song's view (`note` in `chord-sheets.setView`).
- Played from a setlist: where the song stands in it, the previous and the next song at the end; the pedal goes on
  to the next song past the end and back to the previous one before the start.

### Changed

- An icon of its own, on the plugins page and in the plugin portal.
- A plugin package of its own (`plugins/chord-sheets/`, ADR-006): `npm run plugins:build` makes it an installable folder. Installed from
  the plugin portal – the app no longer ships it.

## [1.0.0] – 2026-12-02 · Tonwerk 0.3.0

### Added

- Opens songs with a chord track (ChordPro, text tabs) from the song library as a chord sheet: headings, lyrics with
  each chord over the syllable it starts on (they wrap on small screens), comments, tab blocks in a fixed-width font.
- Transpose up and down, the capo (with the suggestion "easiest shapes": the capo with the most open chords) and
  "simple chords" (plain triads); pro mode adds ♯ or ♭ for black keys and shows the key. Kept per song, changed through
  the command `chord-sheets.setView` (also for the remote API and the AI assistant).
- Glossary: transpose, triad.
- With the chord library on: the song's chords as diagrams at the top, and a tap on a chord shows its shapes, with a
  way on to all of them in the library.
- Autoscroll: the sheet scrolls by itself at a speed estimated from the song's tempo and length; slower or faster in
  steps of 10 %, kept per song (`speed` in `chord-sheets.setView`). A touch, the mouse wheel or a key pauses it.
