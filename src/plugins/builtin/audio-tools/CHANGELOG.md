# Changelog – Audio tools

The plugin `audio-tools`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.2.1] – 2027-01-02 · Tonwerk 0.45.1

### Fixed

- Tempo from a recording: one that begins right with its first note is counted from that note, not from the next sound.

## [1.2.0] – 2026-12-27 · Tonwerk 0.14.0

### Added

- Takes steady noise out of a sound, for the sound editor.

## [1.1.0] – 2026-12-27 · Tonwerk 0.13.0

### Added

- The tools also work in the sound editor, on any part of a recording; new there: pauses shortened.

## [1.0.0] – 2026-12-25 · Tonwerk 0.5.0

### Added

- For a clip in the studio: louder to the top (normalise), backwards, the quiet parts cut out; in pro mode with the
  target level and the silence threshold to choose. Each one step to undo.
- Slower or faster without going higher, higher or lower without going faster – a step at a time in simple mode, any
  amount from 50 to 200 % and ±12 semitones in pro mode.
- **On the beat**: a recording cut at every attack, each note moved to the nearest beat – in pro mode with the grid and
  which attacks count.
- **Tempo follows this take**: play without a click, and the song takes your tempo – the beats of the recording heard,
  its first beat put on a bar, each bar at the tempo you played it; the take keeps its speed, other recordings follow.
  In pro mode with which attacks count.
- **In tune**: the sung notes of a clip moved to the right pitch, the voice keeping its colour – in simple mode as far
  as a slider says; in pro mode note by note, a semitone higher or lower, longer or shorter, and its drift and
  vibrato straightened.
- The glossary explains “Normalise”, “Smart tempo” and “Pitch correction”.
