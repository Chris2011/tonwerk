# Changelog – SoundFonts

The plugin `soundfonts`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.1.0] – 2026-12-29 · Tonwerk 0.17.0

### Added

- **Free instruments**: 54 recorded instruments from Versilian Studios, Karoryfer Samples and others, given away under CC0 or
  the Unlicense. Fetched from GitHub one at a time when you ask for it (5 to 84 MB, with progress; can be stopped), then kept
  on this device. Pro mode adds short, plucked and tremolo playing, and names who recorded them.
- Commands `soundfonts.free` (opens the page) and `soundfonts.getFree` (fetches one).

### Fixed

- ▶ lets you hear drum kits that have their drums on other keys than usual; they were silent.
- A steel drum is an instrument, not a drum kit.

## [1.0.0] – 2026-12-25 · Tonwerk 0.5.0

### Added

- The sounds of SoundFonts (`.sf2`, `.sf3`) as instruments of the studio: over a hundred that come with Tonwerk, and
  those of your own files. Listen first, search by name; pro mode shows bank, program and range.
- Parts of imported songs that had no sound of their own – violin, flute, trumpet … – play on the fitting sound of the font
  that comes with Tonwerk, not on the synthesizer.
- **SFZ instruments**: a `.zip` or a folder with `.sfz` files and their samples – with loops, velocity layers, samples that take
  turns, velocity curves, one-shots and drums that cut each other off.
- The glossary explains “SoundFont” and “SFZ”.
- Bound notes begin without a new stroke; plucked notes of bowed strings sound with the font's pizzicato strings.
