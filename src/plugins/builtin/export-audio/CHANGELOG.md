# Changelog – Export audio

The plugin `export-audio`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.1.0] – 2026-12-27 · Tonwerk 0.12.0

### Added

- Writes the files of the new sound editor.

## [1.0.0] – 2026-12-25 · Tonwerk 0.5.0

### Added

- 32 bits and the loudness for broadcast are offered in pro mode only.
- No file of its own for a track in a muted folder.
- Your song as a WAV file: the mix, and a file for each track if you like – in 16 bits (for CDs and most uses),
  24 bits or 32 bits (for more mixing elsewhere). It sounds exactly as in the studio.
- **Loudness**: the song brought to a loudness – Streaming (−14 LUFS), Podcast (−16) or Broadcast (−23) – with its
  peaks kept under −1 dBTP; afterwards how loud it is, in pro mode with its loudness range and true peak (EBU R128).
  Track files are turned by as much as the mix.
- **MP3**, and in pro mode **OGG** (Vorbis) and **Opus** where the browser can make it: small files, in the qualities
  Small, Good and Best (128, 192 or 320 kbit/s; Opus 96, 128 or 192).
- **FLAC** as well as WAV: the same sound in less space, nothing lost (16 or 24 bits).
- Only a part of the song: one with a name, the loop, or in pro mode from bar to bar – exactly as long as it is, so a
  loop stays one.
- The glossary explains “WAV”, “FLAC”, “MP3”, “OGG”, “Opus”, “Bit depth”, “LUFS” and “True peak”.
