# Changelog – Audacity projects

The plugin `format-audacity`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.1.1] – 2026-12-28 · Tonwerk 0.16.1

### Fixed

- A project of several tracks is mixed at its own sample rate. At another one each clip began up to half a sample off, so
  that high sounds on several tracks added up differently.
- A panned stereo track sounds as in Audacity: the far side is quieter, nothing moves over to the other.

## [1.1.0] – 2026-12-28 · Tonwerk 0.16.0

### Added

- Opens the older projects of Audacity 1.2 to 2.4: an `.aup` file and the `_data` folder with its sound, dropped together,
  chosen as a folder, or packed as a ZIP. Of several projects in there one is picked.
- Sound that is missing, or lies in a file elsewhere on the original computer, is silent, which is said.

## [1.0.1] – 2026-12-27 · Tonwerk 0.15.1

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
