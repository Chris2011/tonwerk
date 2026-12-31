# Changelog – Scripts

The plugin `scripting`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.0.0] – Unreleased

### Added

- **Scripts** in JavaScript that write into the open song and change it: tracks, notes, patterns, tempo, and every command of
  Tonwerk that changes the song (`tw`). Four examples, colours, suggestions behind `tw.`
- One run is **one step to undo**. A script with a mistake changes nothing; the mistake is told by its line.
- Scripts run **closed off**: no network, nothing of what Tonwerk keeps, five seconds at most.
- `scripting.run` for programs outside and the assistant.
