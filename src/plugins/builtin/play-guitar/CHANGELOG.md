# Changelog – Guitar for play-along

The plugin `play-guitar` (Riffwerk). Its version goes up only when the plugin itself changes: new features raise the
minor version, fixes and translations the patch version.

## [1.0.0] – Unreleased

### Added

- Play along on the guitar by microphone or an audio interface: every onset is a note (its pitch; on easy any octave
  counts) or, when no single pitch is clear, a chord (major and minor, from the chroma). Its time is the onset, with
  the measured latency taken off – or what the browser reports without a measurement. Notes that ring into each
  other read as a chord for now.
