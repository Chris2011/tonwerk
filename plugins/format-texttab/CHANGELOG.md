# Changelog – Text tabs

The plugin `format-texttab`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.0.1] – Unreleased

### Changed

- An icon of its own, on the plugins page and in the plugin portal.
- A plugin package of its own (`plugins/format-texttab/`, ADR-006): `npm run plugins:build` makes it an installable folder. Installed from
  the plugin portal – the app no longer ships it.

## [1.0.0] – 2026-12-02 · Tonwerk 0.3.0

### Added

- Opens chord sheets written as plain text (.txt): lines of chords over the lyrics they belong to, ASCII tabs
  (`e|--3--|`), section headings ("[Chorus]", "Verse 1:"), "Capo 2", and the title ("Song – Artist") in the first line.
- Saves a song's chord sheet as such a text again.
