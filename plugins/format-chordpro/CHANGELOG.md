# Changelog – ChordPro files

The plugin `format-chordpro`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.0.1] – Unreleased

### Changed

- An icon of its own, on the plugins page and in the plugin portal.
- A plugin package of its own (`plugins/format-chordpro/`, ADR-006): `npm run plugins:build` makes it an installable folder. Installed from
  the plugin portal – the app no longer ships it.

## [1.0.0] – 2026-12-02 · Tonwerk 0.3.0

### Added

- Opens ChordPro chord sheets (.cho, .chopro, .chordpro, .crd, .pro) with a reader of its own: lyrics with their chords,
  verse, chorus and bridge as headings, tab blocks, comments; title, artist, key, capo and tempo.
- Saves a song's chord sheet as ChordPro again.
