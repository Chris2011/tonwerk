# Changelog – Audacity projects

The plugin `format-audacity`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.0.1] – Unreleased

### Fixed

- A stereo track with a volume curve came as two tracks, the right one without the curve.
- An effect that is switched off in Audacity is no longer said to be left out.

## [1.0.0] – 2026-12-27 · Tonwerk 0.15.0

### Added

- Opens projects of Audacity 3 (`.aup3`) and 4 (`.aup4`) with a reader of its own: tracks, stereo pairs, clips with
  their trims, volume, pan, mute, solo, envelopes, stretched and shifted clips, tempo, meter, and labels as markers.
- One track opens in the sound editor, several in the studio. Effects, note tracks and the time track are left out,
  which is said.
- Glossary: Audacity. Help: how to open a project.
