# Changelog – Karaoke files

The plugin `format-karaoke`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.0.0] – Unreleased

### Added

- Opens LRC lyrics (`.lrc`): lines with their times (several times for a line sung again), words with their own times
  (`<mm:ss.xx>`), title, artist and `[offset:]`.
- Opens UltraStar songs (`.txt`): the melody with a syllable on each note, line breaks, tempo and start, relative
  beats, and duets – a track per singer. A `.txt` that is no UltraStar song still opens as a text tab.
- The glossary explains "Karaoke file".
