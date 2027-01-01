# Changelog – Scripts

The plugin `scripting`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.1.0] – 2026-12-31 · Tonwerk 0.35.0

### Added

- **Music ideas**: chords, a tune, chords note by note, a beat or a scale to practise, made up at the push of a button. Hear it with
  the song, take another one, keep it or take it back. No code needed; in pro mode more settings, and the script behind it.
- For scripts: `tw.key`, `tw.scale`, `tw.chordOf`, `tw.chords`, `tw.writeChords` and `tw.pick`.

### Fixed

- **Back to my script** is still there after the page was left.

## [1.0.0] – 2026-12-31 · Tonwerk 0.34.0

### Added

- **Scripts** in JavaScript that write into the open song and change it: tracks, notes, patterns, tempo, and every command of
  Tonwerk that changes the song (`tw`). Four examples, colours, suggestions behind `tw.`
- One run is **one step to undo**. A script with a mistake changes nothing; the mistake is told by its line.
- Scripts run **closed off**: no network, nothing of what Tonwerk keeps, five seconds at most.
- `scripting.run` for programs outside and the assistant.
