# Changelog – Chord library

The plugin `chord-library`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.0.2] – Unreleased

### Changed

- Chords in your language: German shows Hm, not Bm – B flat stays B♭, so that nobody mixes them up.
- Simple mode offers the seven kinds most songs need; all 17 in pro mode.

## [1.0.1] – 2026-12-08

### Changed

- An icon of its own, on the plugins page and in the plugin portal.
- A plugin package of its own (`plugins/chord-library/`, ADR-006): `npm run plugins:build` makes it an installable folder. Installed from
  the plugin portal – the app no longer ships it.

## [1.0.0] – 2026-12-02 · Tonwerk 0.3.0

### Added

- Look up any chord – pick a root and a kind of chord, or open `/chord-library/Am7` – and see its shapes as chord
  diagrams, the easiest first: generated for guitar, ukulele and bass (no chord tables), with barres and the fret
  they start at; mirrored for left-handed players. Its notes on a piano below.
- Glossary: chord diagram.
- The service `chordLibrary` for other plugins: a chord's easiest shapes as diagrams on the chosen instrument (the
  chord sheet shows them).
