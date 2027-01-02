# Changelog – Split a song

The plugin `stem-split`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.0.1] – 2027-01-02 · Tonwerk 0.45.1

### Fixed

- The tempo of a song with nothing else in it follows the recording, so that notes written from one of the new tracks fit the bars.
- A track of several instruments is only called “Music without vocals” when it holds all of them but the vocals.
- The page says that low notes of guitars and keys often end up on the bass track.

## [1.0.0] – 2027-01-02 · Tonwerk 0.45.0

### Added

- **Split a song:** choose an audio file or a recording and get vocals, drums, bass and the other instruments on tracks of their own,
  or for karaoke the vocals and the music. The recording is muted and stays as it is.
- The model for it (79 MB) is loaded once, after a press of the button, and can be deleted again. The song stays on the computer.
- From a track that was made straight to its notes, with **Notes from a recording**.
- Pro mode: which instruments get a track, and whether the others stay together on one more.
