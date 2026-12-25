# Changelog – Song library

The plugin `library`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.4.0] – 2026-12-25 · Tonwerk 0.5.0

### Added

- The home page offers the song you opened last.
- Songs to start with, while the library has none of your own: Ode to Joy (piano), Amazing Grace (guitar), First Riff
  (guitar, bass and drums) and, with the chord sheet plugins, Auld Lang Syne (chords and lyrics). One tap adds a song
  and opens it. Public domain or written for Tonwerk, all set by us.
- **Save as …** on every song: a copy in another format is downloaded, the song in the library stays. Simple mode
  names the program ("For Guitar Pro", "As MIDI, for any music program"), pro mode lists every format a plugin writes.
  Command `library.saveAs` (the file as Base64, for the remote API).
- **Open in the studio** on every song with notes or tabs: a copy as tracks to change, the same one the next time (command
  `library.openInStudio`).
- Plugins can offer places to get songs from (`registerSource` of the service), one button each: **Free songs** is the first.
  They may name the song they add (`title` and `artist` of `library.add`).

### Changed

- One tile for songs on the home page, whatever plays them.
- The list of file formats waits behind "Which files?" in simple mode.

## [1.3.0] – 2026-12-08 · Tonwerk 0.4.0

### Added

- A star for favourite songs and own tags ("gig", "to learn"), with filters for both; a tap on a tag shows every
  song with it. Commands `library.setFavourite` and `library.setTags`. Glossary: tag.
- The search finds the lyrics of chord sheets too (kept when a song is added, read once for older songs) and tags;
  every word must be found.

### Changed

- An icon of its own, on the plugins page and in the plugin portal.

## [1.2.0] – 2026-12-02 · Tonwerk 0.3.0

### Added

- Openers name the kinds of tracks they show (`kinds`); a song gets a button only from the players that can show it.
  The library keeps each song's track kinds when it is added (older songs keep every button).
- "Paste text": a chord sheet pasted as text (chords over lyrics, ASCII tabs) goes into the library – when the text
  tab plugin is on.
- A guide in the help: “Add a song and play it”.
- Answers in the FAQ (which files open, where to get songs).
- The command `library.file` – a song's stored file (Base64 with name and type), for the remote API's download.
- `library.list` and `library.file` are marked as only reading, so programs and the AI assistant run them without
  asking.

## [1.1.0] – 2026-11-29 · Tonwerk 0.2.0

### Added

- The command `library.list` – the songs of the library (title, artist, instruments, file name), for the remote
  API (`GET /api/library`). Its other commands describe their parameters for it; adding a file is not offered
  remotely.

## [1.0.0] – 2026-11-29 · Tonwerk 0.1.0

### Added

- Keeps your song files (Guitar Pro, MusicXML, MIDI …) in the browser, with search; open them from here.
- Add songs with the file picker or by dropping them on the page; files the installed app was opened with land here.
- Search by title, artist, file name or instrument; delete after asking.
- Players open songs through `library.registerOpener`.
