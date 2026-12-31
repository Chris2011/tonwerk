# Changelog

All notable changes to Tonwerk, for users – newest first. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the versions [Semantic Versioning](https://semver.org/).
Until 1.0 every minor version may bring larger changes.

The built-in plugins (`src/plugins/builtin/<id>/`) and the plugin packages (`plugins/<id>/`) have their own version
numbers. A plugin's version only goes up when the plugin itself changes – new features raise the minor version, fixes
and translations the patch version. The new version is given in brackets at the entry, e.g. _(Tab player 1.1.0)_;
every plugin has its own changelog with the details (linked in the table below).

**Releasing** (see [CONTRIBUTING.md](CONTRIBUTING.md#releases)): every change raises the versions of the app and of
the plugins it touches (`npm run bump`); after a push to `main` and green checks, GitHub Actions publishes the
version and puts the web app online.

| Version                      | Date | In one sentence                                                                        |
| ---------------------------- | ---- | -------------------------------------------------------------------------------------- |
| [0.35.0](#0350--unreleased) | – | Music ideas at the push of a button: chords, a tune, a beat |
| [0.34.0](#0340--2026-12-31) | 2026-12-31 | Scripts: a few lines of JavaScript that write and change your song |
| [0.33.0](#0330--2026-12-31) | 2026-12-31 | Colours and suggestions while you type music as text |
| [0.32.0](#0320--2026-12-30) | 2026-12-30 | Play patterns from text together with your song |
| [0.31.0](#0310--2026-12-30) | 2026-12-30 | Music from text: type a beat, hear it, change it while it plays |
| [0.30.0](#0300--2026-12-30) | 2026-12-30 | Write music as c4 d e f: TonScript, for notes, tabs, drums and words |
| [0.29.0](#0290--2026-12-30) | 2026-12-30 | Write notes and tabs as LilyPond, with the sheet beside it |
| [0.28.0](#0280--2026-12-30) | 2026-12-30 | Several verses under the notes, kept in every file with words |
| [0.27.0](#0270--2026-12-30) | 2026-12-30 | Both hands of a piano in ABC, LilyPond and MEI |
| [0.26.0](#0260--2026-12-30) | 2026-12-30 | Triplets of sixteenths on the staff |
| [0.25.0](#0250--2026-12-30) | 2026-12-30 | A bass below the melody: tabs with two voices |
| [0.24.0](#0240--2026-12-30) | 2026-12-30 | Words under the notes, typed in one field |
| [0.23.1](#0231--2026-12-30) | 2026-12-30 | Every tab can be saved, also with bars left empty |
| [0.23.0](#0230--2026-12-30) | 2026-12-30 | Write notes as text, in ABC or alphaTex, with the sheet beside it |
| [0.22.0](#0220--2026-12-30) | 2026-12-30 | A piano on two staves, one for each hand; no left hand gets lost |
| [0.21.0](#0210--2026-12-29) | 2026-12-29 | Drums on a staff: tapped, typed or played, one on top of the other |
| [0.20.0](#0200--2026-12-29) | 2026-12-29 | Triplets and dynamics on the staff, kept in every file you save |
| [0.19.0](#0190--2026-12-29) | 2026-12-29 | Write notes on a staff: tapped, on piano keys or with a MIDI keyboard |
| [0.18.0](#0180--2026-12-29) | 2026-12-29 | A tab editor: write for guitar, bass and ukulele on a fretboard |
| [0.17.0](#0170--2026-12-29) | 2026-12-29 | 54 recorded instruments to fetch, free for every song |
| [0.16.1](#0161--2026-12-28) | 2026-12-28 | Audacity projects sound in the studio as Audacity exports them |
| [0.16.0](#0160--2026-12-28) | 2026-12-28 | Older Audacity projects open, with their folder or from a ZIP |
| [0.15.1](#0151--2026-12-27) | 2026-12-27 | Stereo tracks of Audacity stay whole |
| [0.15.0](#0150--2026-12-27) | 2026-12-27 | Projects of Audacity 3 and 4 open |
| [0.14.0](#0140--2026-12-27) | 2026-12-27 | The sound editor takes hiss and hum out |
| [0.13.0](#0130--2026-12-27) | 2026-12-27 | The sound editor fades, tunes and hands on to the studio |
| [0.12.0](#0120--2026-12-27) | 2026-12-27 | A sound editor: open or record, cut, save |
| [0.11.0](#0110--2026-12-27) | 2026-12-27 | 318 more free pieces: organ, choir, voice, violin, flute, koto |
| [0.10.0](#0100--2026-12-26) | 2026-12-26 | Scores made with capella open; words and chords of scores come along |
| [0.9.0](#090--2026-12-26) | 2026-12-26 | Songs made with SoundCraft open |
| [0.8.0](#080--2026-12-26) | 2026-12-26 | 213 well-known songs with chords and words |
| [0.7.0](#070--2026-12-26) | 2026-12-26 | AIFF, WMA and the sound of videos open in the studio |
| [0.6.0](#060--2026-12-25) | 2026-12-25 | 180 string quartets among the free songs |
| [0.5.0](#050--2026-12-25) | 2026-12-25 | A studio: record, beats, loops, a band, mixer, mastering – and lessons for drums and voice |
| [0.4.1](#041--2026-12-09) | 2026-12-09 | Plugin portal: cards of one size, the button inside |
| [0.4.0](#040--2026-12-08) | 2026-12-08 | Play along on keys, guitar and bass, setlists, keys, and a plugin portal with icons |
| [0.3.0](#030--2026-12-02) | 2026-12-02 | Chat with your local AI model, which can also act in Tonwerk, and a model search |
| [0.2.0](#020--2026-11-29) | 2026-11-29 | Remote control through REST and MCP, and an AI assistant with your own local model |
| [0.1.0](#010--2026-11-29)    | 2026-11-29 | Tuner, metronome, lessons, a song library and a tab player – installable and offline |

Plugin versions per app version (**bold** = new version, plain = unchanged, – = not there yet):

| Plugin | 0.1.0 | 0.2.0 | 0.3.0 | 0.4.0 | 0.4.1 | 0.5.0 | 0.6.0 | 0.7.0 | 0.8.0 | 0.9.0 | 0.10.0 | 0.11.0 | 0.12.0 | 0.13.0 | 0.14.0 | 0.15.0 | 0.15.1 | 0.16.0 | 0.16.1 | 0.17.0 | 0.18.0 | 0.19.0 | 0.20.0 | 0.21.0 | 0.22.0 | 0.23.0 | 0.23.1 | 0.24.0 | 0.25.0 | 0.26.0 | 0.27.0 | 0.28.0 | 0.29.0 | 0.30.0 | 0.31.0 | 0.32.0 | 0.33.0 | 0.34.0 | 0.35.0 |
| ----------------------------------------------------------------------------------- | --------- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [Song files (alphaTab)](src/plugins/builtin/alphatab/CHANGELOG.md) (`alphatab`) | **1.0.0** | 1.0.0 | 1.0.0 | **1.0.1** | 1.0.1 | **1.1.0** | **1.1.1** | 1.1.1 | **1.1.2** | 1.1.2 | **1.2.0** | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | **1.2.1** | **1.2.2** | **1.3.0** | **1.3.1** | **1.4.0** | **1.5.0** | **1.5.1** | **1.6.0** | **1.7.0** | 1.7.0 | 1.7.0 | **1.8.0** | 1.8.0 | **1.9.0** | 1.9.0 | 1.9.0 | 1.9.0 | 1.9.0 | 1.9.0 |
| [alphaTex files](src/plugins/builtin/format-alphatex/CHANGELOG.md) (`format-alphatex`) | **1.0.0** | 1.0.0 | 1.0.0 | **1.0.1** | 1.0.1 | **1.1.0** | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | **1.2.0** | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 |
| [TonScript](src/plugins/builtin/format-tonscript/CHANGELOG.md) (`format-tonscript`) | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | **1.1.0** | 1.1.0 | 1.1.0 |
| [Guitar Pro files](src/plugins/builtin/format-guitarpro/CHANGELOG.md) (`format-guitarpro`) | **1.0.0** | 1.0.0 | 1.0.0 | **1.0.1** | 1.0.1 | **1.1.0** | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 |
| [MIDI files](src/plugins/builtin/format-midi/CHANGELOG.md) (`format-midi`) | **1.0.0** | 1.0.0 | 1.0.0 | **1.1.0** | 1.1.0 | **1.2.0** | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | **1.2.1** | **1.2.2** | 1.2.2 | 1.2.2 | 1.2.2 | 1.2.2 | 1.2.2 | 1.2.2 | 1.2.2 | 1.2.2 | 1.2.2 | 1.2.2 | 1.2.2 |
| [ChordPro files](plugins/format-chordpro/CHANGELOG.md) (`format-chordpro`) | – | – | **1.0.0** | **1.0.1** | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 |
| [Text tabs](plugins/format-texttab/CHANGELOG.md) (`format-texttab`) | – | – | **1.0.0** | **1.0.1** | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 |
| [Karaoke files](plugins/format-karaoke/CHANGELOG.md) (`format-karaoke`) | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 |
| [ABC tunes](plugins/format-abc/CHANGELOG.md) (`format-abc`) | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | **1.1.0** | 1.1.0 | 1.1.0 | **1.2.0** | **1.3.0** | **1.3.1** | **1.4.0** | 1.4.0 | **1.5.0** | **1.6.0** | 1.6.0 | 1.6.0 | 1.6.0 | 1.6.0 | 1.6.0 | 1.6.0 | 1.6.0 |
| [TuxGuitar files](plugins/format-tuxguitar/CHANGELOG.md) (`format-tuxguitar`) | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | **1.0.1** | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 |
| [Power Tab files](plugins/format-powertab/CHANGELOG.md) (`format-powertab`) | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 |
| [LilyPond files](plugins/format-lilypond/CHANGELOG.md) (`format-lilypond`) | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | **1.0.1** | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | **1.1.0** | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | **1.2.0** | 1.2.0 | **1.3.0** | **1.4.0** | **1.5.0** | 1.5.0 | 1.5.0 | 1.5.0 | 1.5.0 | 1.5.0 | 1.5.0 |
| [MEI files](plugins/format-mei/CHANGELOG.md) (`format-mei`) | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | **1.1.0** | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | **1.2.0** | 1.2.0 | **1.3.0** | **1.4.0** | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 |
| [LMMS projects](plugins/format-lmms/CHANGELOG.md) (`format-lmms`) | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 |
| [SoundCraft sessions](plugins/format-soundcraft/CHANGELOG.md) (`format-soundcraft`) | – | – | – | – | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 |
| [Capella files](plugins/format-capella/CHANGELOG.md) (`format-capella`) | – | – | – | – | – | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 |
| [Chords & lyrics](plugins/chord-sheets/CHANGELOG.md) (`chord-sheets`) | – | – | **1.0.0** | **1.1.0** | 1.1.0 | **1.2.0** | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 |
| [Chord library](plugins/chord-library/CHANGELOG.md) (`chord-library`) | – | – | **1.0.0** | **1.0.1** | 1.0.1 | **1.0.2** | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 |
| [Keys](plugins/keys/CHANGELOG.md) (`keys`) | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 |
| [Chord trainer](plugins/chord-trainer/CHANGELOG.md) (`chord-trainer`) | – | – | – | **1.0.0** | 1.0.0 | **1.0.1** | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 |
| [Setlists](plugins/setlists/CHANGELOG.md) (`setlists`) | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 |
| [Play along](src/plugins/builtin/play-along/CHANGELOG.md) (`play-along`) | – | – | – | **1.0.0** | 1.0.0 | **1.1.0** | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | **1.1.1** | 1.1.1 | 1.1.1 | **1.1.2** | 1.1.2 | 1.1.2 | 1.1.2 | 1.1.2 | 1.1.2 | 1.1.2 | 1.1.2 |
| [Keys for play-along](src/plugins/builtin/play-keys/CHANGELOG.md) (`play-keys`) | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 |
| [Guitar and bass for play-along](src/plugins/builtin/play-guitar/CHANGELOG.md) (`play-guitar`) | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 |
| [Drums for play-along](src/plugins/builtin/play-drums/CHANGELOG.md) (`play-drums`) | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 |
| [Singing for play-along](src/plugins/builtin/play-vocals/CHANGELOG.md) (`play-vocals`) | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 |
| [Other instruments for play-along](src/plugins/builtin/play-other/CHANGELOG.md) (`play-other`) | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 |
| [MusicXML files](src/plugins/builtin/format-musicxml/CHANGELOG.md) (`format-musicxml`) | **1.0.0** | 1.0.0 | 1.0.0 | **1.0.1** | 1.0.1 | **1.1.0** | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 |
| [MuseScore files](src/plugins/builtin/format-musescore/CHANGELOG.md) (`format-musescore`) | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | **1.1.0** | 1.1.0 | **1.2.0** | 1.2.0 | 1.2.0 | 1.2.0 | **1.3.0** | 1.3.0 | 1.3.0 | **1.4.0** | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 |
| [Fretboard](plugins/fretboard/CHANGELOG.md) (`fretboard`) | **1.0.0** | 1.0.0 | **1.0.1** | **1.0.2** | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 |
| [Glossary](src/plugins/builtin/glossary/CHANGELOG.md) (`glossary`) | **1.0.0** | 1.0.0 | **1.0.1** | **1.0.2** | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 |
| [FAQ](src/plugins/builtin/faq/CHANGELOG.md) (`faq`) | – | – | **1.0.0** | **1.0.1** | 1.0.1 | **1.0.2** | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 | 1.0.2 |
| [Taktilo](src/plugins/builtin/avatar-guide/CHANGELOG.md) (`avatar-guide`) | – | – | **1.0.0** | **1.0.1** | 1.0.1 | **1.1.0** | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 |
| [Languages](src/plugins/builtin/languages/CHANGELOG.md) (`languages`) | **1.0.0** | **1.0.1** | **1.0.2** | **1.0.3** | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 |
| [Guitar lessons](src/plugins/builtin/learn-guitar/CHANGELOG.md) (`learn-guitar`) | **1.0.0** | 1.0.0 | 1.0.0 | **1.0.1** | 1.0.1 | **1.1.0** | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 |
| [Learn an instrument](src/plugins/builtin/learn-path/CHANGELOG.md) (`learn-path`) | **1.0.0** | 1.0.0 | **1.0.1** | **1.1.0** | 1.1.0 | **1.2.0** | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 |
| [Piano lessons](src/plugins/builtin/learn-piano/CHANGELOG.md) (`learn-piano`) | **1.0.0** | 1.0.0 | 1.0.0 | **1.0.1** | 1.0.1 | **1.1.0** | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 |
| [Drum lessons](src/plugins/builtin/learn-drums/CHANGELOG.md) (`learn-drums`) | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 |
| [Singing lessons](src/plugins/builtin/learn-voice/CHANGELOG.md) (`learn-voice`) | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 |
| [Song library](src/plugins/builtin/library/CHANGELOG.md) (`library`) | **1.0.0** | **1.1.0** | **1.2.0** | **1.3.0** | 1.3.0 | **1.4.0** | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 | 1.4.0 |
| [Free songs](src/plugins/builtin/source-openscore/CHANGELOG.md) (`source-openscore`) | – | – | – | – | – | **1.0.0** | **1.1.0** | 1.1.0 | **1.2.0** | 1.2.0 | 1.2.0 | **1.3.0** | 1.3.0 | 1.3.0 | 1.3.0 | 1.3.0 | 1.3.0 | 1.3.0 | 1.3.0 | 1.3.0 | 1.3.0 | 1.3.0 | 1.3.0 | 1.3.0 | 1.3.0 | 1.3.0 | 1.3.0 | 1.3.0 | 1.3.0 | 1.3.0 | 1.3.0 | 1.3.0 | 1.3.0 | 1.3.0 | 1.3.0 | 1.3.0 | 1.3.0 | 1.3.0 | 1.3.0 |
| [Free classical pieces](plugins/source-mutopia/CHANGELOG.md) (`source-mutopia`) | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | **1.1.0** | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 |
| [Free well-known songs](plugins/source-songbook/CHANGELOG.md) (`source-songbook`) | – | – | – | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 |
| [Metronome](src/plugins/builtin/metronome-ui/CHANGELOG.md) (`metronome-ui`) | **1.0.0** | **1.0.1** | **1.0.2** | **1.0.3** | 1.0.3 | **1.0.4** | 1.0.4 | 1.0.4 | 1.0.4 | 1.0.4 | 1.0.4 | 1.0.4 | 1.0.4 | 1.0.4 | 1.0.4 | 1.0.4 | 1.0.4 | 1.0.4 | 1.0.4 | 1.0.4 | 1.0.4 | 1.0.4 | 1.0.4 | 1.0.4 | 1.0.4 | 1.0.4 | 1.0.4 | 1.0.4 | 1.0.4 | 1.0.4 | 1.0.4 | 1.0.4 | 1.0.4 | 1.0.4 | 1.0.4 | 1.0.4 | 1.0.4 | 1.0.4 | 1.0.4 |
| [Studio](src/plugins/builtin/studio/CHANGELOG.md) (`studio`) | – | – | – | – | – | **1.0.0** | 1.0.0 | **1.1.0** | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | **1.2.0** | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | **1.3.0** | **1.3.1** | 1.3.1 | **1.3.2** | 1.3.2 | 1.3.2 | 1.3.2 | 1.3.2 | 1.3.2 | 1.3.2 | 1.3.2 | 1.3.2 | 1.3.2 | 1.3.2 | 1.3.2 | 1.3.2 | 1.3.2 | 1.3.2 | 1.3.2 |
| [Export audio](src/plugins/builtin/export-audio/CHANGELOG.md) (`export-audio`) | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | **1.1.0** | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 |
| [Sound editor](src/plugins/builtin/sound-editor/CHANGELOG.md) (`sound-editor`) | – | – | – | – | – | – | – | – | – | – | – | – | **1.0.0** | **1.1.0** | **1.2.0** | **1.3.0** | 1.3.0 | **1.3.1** | 1.3.1 | 1.3.1 | 1.3.1 | 1.3.1 | 1.3.1 | 1.3.1 | 1.3.1 | 1.3.1 | 1.3.1 | 1.3.1 | 1.3.1 | 1.3.1 | 1.3.1 | 1.3.1 | 1.3.1 | 1.3.1 | 1.3.1 | 1.3.1 | 1.3.1 | 1.3.1 | 1.3.1 |
| [More audio files](src/plugins/builtin/format-ffmpeg/CHANGELOG.md) (`format-ffmpeg`) | – | – | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 |
| [Audacity projects](src/plugins/builtin/format-audacity/CHANGELOG.md) (`format-audacity`) | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | **1.0.0** | **1.0.1** | **1.1.0** | **1.1.1** | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 |
| [Instruments](src/plugins/builtin/instruments-basic/CHANGELOG.md) (`instruments-basic`) | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 |
| [SoundFonts](src/plugins/builtin/soundfonts/CHANGELOG.md) (`soundfonts`) | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | **1.1.0** | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 |
| [Sounds and effects of others](plugins/wam-host/CHANGELOG.md) (`wam-host`) | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 |
| [Tabs and notes](src/plugins/builtin/notation-editor/CHANGELOG.md) (`notation-editor`) | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | **1.0.0** | **1.1.0** | **1.2.0** | **1.3.0** | **1.4.0** | **1.5.0** | **1.5.1** | **1.6.0** | **1.7.0** | **1.8.0** | **1.8.1** | **1.9.0** | **1.10.0** | **1.11.0** | 1.11.0 | 1.11.0 | **1.12.0** | 1.12.0 | 1.12.0 |
| [Piano roll](src/plugins/builtin/piano-roll/CHANGELOG.md) (`piano-roll`) | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | **1.0.1** | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 |
| [Mixer](src/plugins/builtin/mixer/CHANGELOG.md) (`mixer`) | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 |
| [Effects](src/plugins/builtin/fx-basic/CHANGELOG.md) (`fx-basic`) | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 |
| [Hit the note](src/plugins/builtin/pitch-trainer/CHANGELOG.md) (`pitch-trainer`) | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 |
| [Takes](src/plugins/builtin/takes/CHANGELOG.md) (`takes`) | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 |
| [Routing](src/plugins/builtin/routing/CHANGELOG.md) (`routing`) | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 |
| [Mastering](src/plugins/builtin/mastering/CHANGELOG.md) (`mastering`) | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 |
| [Beat maker](src/plugins/builtin/beat-maker/CHANGELOG.md) (`beat-maker`) | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 |
| [Note helpers](src/plugins/builtin/midi-effects/CHANGELOG.md) (`midi-effects`) | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 |
| [Band](src/plugins/builtin/session-players/CHANGELOG.md) (`session-players`) | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 |
| [Loops](src/plugins/builtin/loops/CHANGELOG.md) (`loops`) | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 |
| [Live coding](src/plugins/builtin/live-coding/CHANGELOG.md) (`live-coding`) | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | **1.0.0** | **1.1.0** | **1.2.0** | 1.2.0 | 1.2.0 |
| [Scripts](src/plugins/builtin/scripting/CHANGELOG.md) (`scripting`) | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | **1.0.0** | **1.1.0** |
| [Clip launcher](src/plugins/builtin/clip-launcher/CHANGELOG.md) (`clip-launcher`) | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 |
| [Song templates](src/plugins/builtin/templates/CHANGELOG.md) (`templates`) | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 |
| [Snapshots](src/plugins/builtin/snapshots/CHANGELOG.md) (`snapshots`) | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 |
| [Audio tools](src/plugins/builtin/audio-tools/CHANGELOG.md) (`audio-tools`) | – | – | – | – | – | **1.0.0** | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | 1.0.0 | **1.1.0** | **1.2.0** | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 |
| [Getting started](src/plugins/builtin/onboarding/CHANGELOG.md) (`onboarding`) | **1.0.0** | 1.0.0 | **1.0.1** | **1.0.2** | 1.0.2 | **1.1.0** | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 |
| [My progress](src/plugins/builtin/progress/CHANGELOG.md) (`progress`) | **1.0.0** | **1.0.1** | **1.0.2** | **1.0.3** | 1.0.3 | **1.1.0** | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 |
| [Instrument sounds](src/plugins/builtin/sounds/CHANGELOG.md) (`sounds`) | **1.0.0** | 1.0.0 | 1.0.0 | **1.0.1** | 1.0.1 | **1.1.0** | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 | 1.1.0 |
| [Tab player](src/plugins/builtin/tab-player/CHANGELOG.md) (`tab-player`) | **1.0.0** | **1.0.1** | **1.1.0** | **1.1.1** | 1.1.1 | **1.2.0** | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | 1.2.0 | **1.2.1** | 1.2.1 | 1.2.1 | **1.2.2** | **1.2.3** | 1.2.3 | 1.2.3 | 1.2.3 | 1.2.3 | 1.2.3 | 1.2.3 | 1.2.3 | 1.2.3 | 1.2.3 | 1.2.3 |
| [Tuner](src/plugins/builtin/tuner/CHANGELOG.md) (`tuner`) | **1.0.0** | 1.0.0 | **1.0.1** | **1.0.2** | 1.0.2 | **1.0.3** | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 | 1.0.3 |
| [AI assistant](plugins/ai-assistant/CHANGELOG.md) (`ai-assistant`) | – | **1.0.0** | **1.1.0** | **1.1.1** | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 |
| [Remote control](src/plugins/builtin/remote-api/CHANGELOG.md) (`remote-api`, development only) | – | **1.0.0** | **1.1.0** | **1.1.1** | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 | 1.1.1 |
| [Example plugin](plugins/example/CHANGELOG.md) (`example`, a plugin package; dev builds only) | **1.0.0** | 1.0.0 | 1.0.0 | **1.0.1** | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 | 1.0.1 |

## [0.35.0] – Unreleased

### Added

- **Music ideas**: let Tonwerk make up chords, a tune, a beat or a scale to practise – hear it with your song, take another one until
  you like it, keep it. In pro mode every idea opens as a script. _(Scripts 1.1.0)_

## [0.34.0] – 2026-12-31

### Added

- **Scripts**: a few lines of JavaScript write notes into your song or change many at once – a beat in three lines, a melody by
  chance, every note as if played by hand. One run is one step to undo. Scripts are closed off from the network and from your
  other songs, so you can try those of others. On the home page in pro mode. _(Scripts 1.0.0, new)_

## [0.33.0] – 2026-12-31

### Added

- **Help while you type** music as text: colours, a line under mistakes, and suggestions that say what they mean (“kick – bass
  drum”). In Music from text and in TonScript. Tab takes the first, the arrow keys choose, Ctrl+Space shows all; on a phone tap
  one. _(Live coding 1.2.0, TonScript 1.1.0, Tabs and notes 1.12.0)_

## [0.32.0] – 2026-12-30

### Added

- Music from text plays **together with the open song**, in its tempo and bars, and goes into it as long as the song is.
  _(Live coding 1.1.0)_

## [0.31.0] – 2026-12-30

### Added

- **Music from text**: type `drums: kick hihat snare hihat` and hear it at once. Lines for drums, bass, piano and more play over
  and over, change while the music goes on, and become tracks of a song in the studio. _(Live coding 1.0.0)_

## [0.30.0] – 2026-12-30

### Added

- **TonScript**, Tonwerk's own way to write music as text: `c4 d e f | g2 g`. Notes, chords, tabs, drums, words and both hands,
  with the sheet beside it and mistakes in plain words. It opens and saves as `.tonscript`. _(TonScript 1.0.0, Tabs and notes
  1.11.0)_
- Guitar Pro 7 and 8 files with "let ring throughout" ring on, and the tab says so. _(Song files 1.9.0)_

## [0.29.0] – 2026-12-30

### Added

- **Write notes as LilyPond**, beside ABC and alphaTex: staves, both hands of a piano, drums, tabs and words, in step with the
  sheet, and with mistakes in plain words at their line. _(Tabs and notes 1.10.0, LilyPond files 1.5.0)_
- LilyPond files keep bars of rests at the end. _(LilyPond files 1.5.0)_

### Fixed

- A tab changed as text keeps its capo, and techniques a text cannot say on the beats that stay. _(Tabs and notes 1.10.0)_
- On a phone turned upright, the text and its sheet no longer stand out of the screen. _(Tabs and notes 1.10.0)_

## [0.28.0] – 2026-12-30

### Added

- **Several verses under the notes**: write them all in the field for the words, with an empty line between two verses. They
  stand below each other on the sheet. _(Tabs and notes 1.9.0)_
- Every file with words keeps all of its verses, where only the first was read before: Guitar Pro 6 to 8, MusicXML, alphaTex,
  MuseScore, ABC, LilyPond and MEI. A MIDI file has one singer and gets the first. _(Song files 1.8.0, MuseScore files 1.4.0,
  ABC tunes 1.6.0, LilyPond files 1.4.0, MEI files 1.4.0)_

### Changed

- Playing along shows the first verse of a song with several. _(Play along 1.1.2)_

## [0.27.0] – 2026-12-30

### Added

- ABC, LilyPond and MEI keep both hands of a piano. Files with two staves in a brace open as one part instead of two; staves
  with names of their own, like two violins, stay apart. _(ABC tunes 1.5.0, LilyPond files 1.3.0, MEI files 1.3.0)_

### Changed

- The text of a piano with two hands begins as ABC, like any other tune. _(Tabs and notes 1.8.1)_

### Fixed

- ABC text no longer calls right bars too long or too short in the second voice of a tune that changes its meter.

## [0.26.0] – 2026-12-30

### Added

- Triplets of sixteenths on a staff, for notes and drums, also beside straight notes in one beat. They are kept in every file
  you save, and in ABC and alphaTex text. _(Tabs and notes 1.8.0)_
- Songs without a sheet of their own, like MIDI files, show such triplets instead of uneven sixteenths, and so do tabs made
  from notes.

### Fixed

- Triplets a bar line cuts in two, as after a 7/8 bar, are written as they sound.

## [0.25.0] – 2026-12-30

### Added

- Tabs with a second voice: a bass below the melody, with a rhythm of its own. Pro mode writes both, and a tap on a note goes
  over to its voice. _(Tabs and notes 1.7.0)_
- Songs opened from Guitar Pro, MuseScore, MusicXML, alphaTex and LilyPond keep the second voice of their tabs, and so do
  files you save. _(Song files (alphaTab) 1.7.0, MuseScore files 1.3.0, LilyPond files 1.2.0, ABC tunes 1.4.0, MEI files 1.2.0)_
- Two voices within a bar of an ABC tune (`&`). _(ABC tunes 1.4.0)_

### Changed

- The second voice is drawn in a darker grey, easier to read. _(Tab player 1.2.3)_

### Fixed

- Triplets in tabs from MuseScore, LilyPond and TuxGuitar were opened as plain notes, too long for their bar. _(MuseScore
  files 1.3.0, LilyPond files 1.2.0, TuxGuitar files 1.0.1)_
- Playing along listens for the second voice of a tab too. _(Play along 1.1.1)_

## [0.24.0] – 2026-12-30

### Added

- Write the words of a song under its notes: all in one field, a word for each note, with a hyphen where a word goes over
  several (`Hal-le-lu-ja`). They are in ABC and alphaTex text too, and in every file that has words. _(Tabs and notes 1.6.0)_
- MIDI files saved by Tonwerk have the words of the song. _(Song files (alphaTab) 1.6.0)_

### Changed

- The help for ABC says how words are written. _(ABC tunes 1.3.1)_

### Fixed

- Words saved as Guitar Pro or alphaTex fell apart into syllables, and those of notes played a little early stood under the
  note before. _(Song files (alphaTab) 1.6.0)_
- Umlauts in the words and names of MIDI files. _(MIDI files 1.2.2)_
- Words on the sheet of a MIDI or ABC file have hyphens between their syllables. _(Tab player 1.2.2)_

## [0.23.1] – 2026-12-30

### Added

- ABC knows short and bound notes: a dot, `.C`, and a slur, `(C D E)`. Both are kept in ABC files. _(ABC tunes 1.3.0)_

### Changed

- A bar of a tab that is not full yet is drawn with rests to its end. _(Song files (alphaTab) 1.5.1)_

### Fixed

- A song could not be saved in any format when a tab had an empty bar after a note, or was shorter than the other parts.
  _(Song files (alphaTab) 1.5.1)_
- After a bar that was not full, a tab saved as ABC, LilyPond or MEI came too early. _(Song files (alphaTab) 1.5.1)_
- Notes typed as text are on the staff at once; a quick change to it showed the old notes, and the next one replaced the text.
  _(Tabs and notes 1.5.1)_
- MIDI files saved by Tonwerk name the key of the song. _(Song files (alphaTab) 1.5.1)_
- A guitar with bends from a MIDI file is one part, no longer two. _(MIDI files 1.2.1)_

## [0.23.0] – 2026-12-30

### Added

- **Notes as text**: write a tune with letters, `C D E F`, and the sheet beside it follows. Mistakes are told at their line, in
  plain words. Every tab and every sheet has **As text**, and what you change on one side is changed on the other. In ABC or
  alphaTex. _(Tabs and notes 1.5.0, ABC tunes 1.2.0, alphaTex files 1.2.0, Song files (alphaTab) 1.5.0)_

### Changed

- Saved ABC tunes are easier to read: a quarter is `C`, no longer `C4`, where the tune allows it. _(ABC tunes 1.2.0)_

### Fixed

- Held notes in saved ABC tunes keep their length. _(ABC tunes 1.2.0)_

## [0.22.0] – 2026-12-30

### Added

- **A piano has two staves**, one for each hand: tap the staff you mean, or choose the hand. Saved so for Guitar Pro 6 to 8,
  MusicXML and MuseScore. _(Tabs and notes 1.4.0, Song files (alphaTab) 1.4.0, MuseScore files 1.2.0)_

### Fixed

- The left hand of a piano is no longer lost when a Guitar Pro or MusicXML file is opened in the studio.
  _(Song files (alphaTab) 1.4.0)_
- A piano from a Guitar Pro file opens as notes, not as a tab. _(Song files (alphaTab) 1.4.0)_
- MIDI files with a piano show two staves in the tab player. _(Tab player 1.2.1)_
- A note keeps its hand when you change how it is played. _(Piano roll 1.0.1)_

## [0.21.0] – 2026-12-29

### Added

- **Drums on a staff**: write a beat as sheet music. Tap the pads or the lines, type 1 to 9, or play an electronic kit; what
  you add joins what is there. Beats of the studio open with **As sheet music**. _(Tabs and notes 1.3.0, Studio 1.3.2)_

### Fixed

- Drums in sheet music and saved scores are easy to read: no ties, no chains of small rests. _(Song files (alphaTab) 1.3.1)_

## [0.20.0] – 2026-12-29

### Added

- **How loud** on the staff: choose soft, medium or loud from a note on; pro mode has all signs from ppp to fff. They come along
  from songs you open and go into the files you save. _(Tabs and notes 1.2.0, Song files (alphaTab) 1.3.0, MuseScore files
  1.1.0)_
- **Triplets** on the staff, in pro mode; notes played in threes or with swing are drawn so, also in the player and in a tab made
  from notes. _(Tabs and notes 1.2.0, Song files (alphaTab) 1.3.0)_

### Fixed

- Songs with triplets were saved with bars too long as MusicXML, Guitar Pro 5, MuseScore, ABC, LilyPond and MEI. _(Song files
  (alphaTab) 1.3.0, MuseScore files 1.1.0; packages ABC tunes, LilyPond files and MEI files 1.1.0)_

## [0.19.0] – 2026-12-29

### Added

- **Notes on a staff**: tap a line, play the piano keys on the screen or a MIDI keyboard, or type the letters. Begin with
  piano, violin or flute, or open the notes of any clip in the studio with **As sheet music**. Higher, lower, longer, shorter,
  a bar once more; pro mode adds dots, short and bound notes and the key. _(Tabs and notes 1.1.0, Studio 1.3.1)_

### Fixed

- A bass is written in the bass clef an octave above its sound, as usual. _(Song files (alphaTab) 1.2.2)_

## [0.18.0] – 2026-12-29

### Added

- **Tab editor**: write a tab for guitar, bass or ukulele. Tap the notes on a fretboard or type them, choose how long they
  are, hear them, and save the song for Guitar Pro, MuseScore and other programs. A tab is a track of your song, so you can
  record to it and mix it. Pro mode adds triplets, bends, slides and other techniques, whole bars to copy, other tunings and
  a capo. _(Tab editor 1.0.0)_
- **As a tab**: the notes of a clip – from a MIDI file, the piano roll or played in – become a tab for guitar, bass or
  ukulele. _(Tab editor 1.0.0)_
- In the studio: **＋ Tab for guitar, bass …**, and **Edit tab** for tabs – those of songs opened from the library too.
  _(Studio 1.3.0)_

### Fixed

- Songs opened in the studio keep their strings and frets when they are saved for another program, and tabs keep their
  triplets. _(Song files (alphaTab) 1.2.1)_

## [0.17.0] – 2026-12-29

### Added

- **Free instruments**: recordings of real instruments – grand piano, organ, strings, harp, woodwinds, brass, bells, drums –
  one tap away. In the studio: **More sounds**, then **Free instruments**. One you fetched stays on this device and plays
  without internet; you may use it in any song and need not name anyone. Pro mode adds other ways to play them (short,
  plucked, tremolo). _(SoundFonts 1.1.0)_

### Fixed

- Drum kits with their drums on unusual keys can be heard before you use them. _(SoundFonts 1.1.0)_

## [0.16.1] – 2026-12-28

### Fixed

- **Audacity projects sound in the studio as Audacity exports them**: mixed at the project's own sample rate, and panned
  stereo tracks as loud as there. _(Audacity projects 1.1.1)_
- An exported song no longer ends with silence because a muted track is longer than the rest.

## [0.16.0] – 2026-12-28

### Added

- **Older Audacity projects open** (`.aup`, Audacity 1.2 to 2.4): drop the file together with its `_data` folder, choose the
  folder that holds both, or a ZIP of it. With several projects in it you pick one. Sound that is not there stays silent,
  which is said. _(Audacity projects 1.1.0, Sound editor 1.3.1)_

## [0.15.1] – 2026-12-27

### Fixed

- **Audacity projects**: a stereo track with a volume curve stays one track, and the curve is heard on both sides, not only
  the left. Checked with real projects: nine of Audacity 3 sound as Audacity's own export.
  _(Audacity projects 1.0.1)_

## [0.15.0] – 2026-12-27

### Added

- **Audacity projects open** (`.aup3`, `.aup4`): a single track in the sound editor, several in the studio – with clips,
  volume, pan, volume curves, tempo and labels. In the studio's song list, or dropped on the sound editor. Effects that
  Audacity adds while playing are left out, which is said. Not yet tested with a project saved by Audacity itself.
  _(Audacity projects 1.0.0, Sound editor 1.3.0, Studio 1.2.0)_

## [0.14.0] – 2026-12-27

### Added

- **Take noise out** in the sound editor: hiss and hum are found by themselves and made quieter – a little, normally or a
  lot; in pro mode learned from a part you mark.
  _(Sound editor 1.2.0, Audio tools 1.2.0)_

## [0.13.0] – 2026-12-27

### Added

- **The sound editor also changes how it sounds**: fade in and out, louder, quieter, as loud as possible, backwards,
  slower, higher, in tune, pauses shortened – for a marked part or for everything. And on into the studio, as a track
  of a song.
  _(Sound editor 1.1.0, Audio tools 1.1.0)_

## [0.12.0] – 2026-12-27

### Added

- **Sound editor**: open a recording or make one, mark a part and delete it, keep only it, silence, copy or paste it –
  then save it as MP3 or WAV. In pro mode with exact times, a look down to the sample and every format of the export.
  _(Sound editor 1.0.0, Export audio 1.1.0)_

## [0.11.0] – 2026-12-27

### Added

- **More free pieces**: 318 more from the Mutopia Project on the page **Free songs** – for organ, choir, voice, violin,
  cello, flute, clarinet, trumpet, small ensembles, koto and shamisen. Choose your instrument under **For**. _(Free
  classical pieces 1.1.0, Free songs 1.3.0)_

### Fixed

- LilyPond scores made before 2014 no longer sound an octave too low where they name no first pitch. _(LilyPond files
  1.0.1)_

## [0.10.0] – 2026-12-26

### Added

- **Scores made with capella** open (`.capx`): notes, tempo, meter, words and repeats – as the plugin “Capella files” from
  the plugin page.
- Words and chords of MusicXML, Guitar Pro and capella scores come along into the song: to sing along, for the studio's
  chord row and for the band.

### Fixed

- MusicXML: chords keep their bass note (C/G), and words sung over several notes stay whole – packed files (`.mxl`) too.

## [0.9.0] – 2026-12-26

### Added

- **SoundCraft sessions** (`.scraft`, `.scraftz`) open: instruments and drums with their notes, tempo, meter, key, markers
  and volume – with the nearest sounds here; recordings are not read. _(SoundCraft sessions 1.0.0)_

### Changed

- A file that does not open says why in the format's own words, where the format knows.

## [0.8.0] – 2026-12-26

### Added

- **Well-known songs**: 213 folk songs, carols, spirituals and old hits with melody, chords and words on the page **Free
  songs**, free to share. _(Free well-known songs 1.0.0, Free songs 1.2.0)_

### Fixed

- MusicXML files of Sibelius show their chords readably. _(Song files 1.1.2)_

## [0.7.0] – 2026-12-26

### Added

- **More audio files**: AIFF, WMA, AC-3, AMR, Apple Lossless, WavPack, Monkey's Audio and others open in the studio, and
  of a video the sound – read on your device. _(More audio files 1.0.0, Studio 1.1.0)_

## [0.6.0] – 2026-12-25

### Added

- **String quartets**: about 180 of them, Haydn to Bartók, on the page Free songs – play one, mute your own part and
  play along. _(Free songs 1.1.0)_

### Fixed

- A MusicXML score names its composer after "Music by", not who arranged or typed it. _(Song files 1.1.1)_

## [0.5.0] – 2026-12-25

### Added

- **An empty song that waits for you:** in simple mode the red button and "Add …", nothing else; play, mixer, mastering and
  export come with the first track. _(Studio 1.0.0)_
- **Start here, continue:** one big card on top of the home page goes on with what you did last – a lesson, a song, your
  recording – or shows a first thing to do. The learning page has one for the next unit. _(Learn an instrument 1.2.0, Song
  library 1.4.0, Studio 1.0.0, Getting started 1.1.0)_
- **Songs to start with**: an empty song library offers four – Ode to Joy, Amazing Grace, a first riff for a band, Auld
  Lang Syne to sing –, each one tap away from playing. _(Song library 1.4.0)_
- **A first thing to do:** Getting started ends with one big button that fits your answers – your first lesson, a song,
  a recording or a beat. _(Getting started 1.1.0)_
- **Lessons that explain first**: new notes are shown and played before they are asked, a mistake gets a hint – higher
  or lower, then the name –, and a lesson can be left at any time. _(Learn an instrument 1.2.0, Piano lessons 1.1.0,
  Guitar lessons 1.1.0, Drum lessons 1.0.0, Singing lessons 1.0.0)_
- **Drum and singing lessons**: a first unit for drums – keep the beat, eighth notes, bass drum and snare, then a
  first rock beat to play along on drum lanes – and one for the voice: sing the notes you hear in your own octave,
  higher or lower, then a first song, to sing along in play-along too.
  _(Drum lessons 1.0.0, Singing lessons 1.0.0, Learn an instrument 1.2.0)_
- **Daily workout**: a few short exercises put together for you every day – a warm-up, something new, your weak spots
  and a little song – from My progress or the lessons page. _(Learn an instrument 1.2.0, My progress 1.1.0)_
- **Weekly challenge**: every Monday a new song to play along with, and a score to beat – your own, kept on this
  device. _(Learn an instrument 1.2.0, Play along 1.1.0, My progress 1.1.0)_
- **My progress, instrument by instrument**: time practised, how much was right week by week, your strongest skill
  and the one worth practising. _(My progress 1.1.0, Learn an instrument 1.2.0)_
- **First chords on the guitar**: a path of ten units from holding the guitar to Amazing Grace – Em, Am, C, G and D,
  changing chords and strumming, with chord diagrams that show finger by finger what to do, heard by the microphone.
  _(Guitar lessons 1.1.0, Learn an instrument 1.2.0)_
- **Takes**: record over a loop, every pass a take; listen and keep the best, or swipe the best parts of several
  together _(Takes 1.0.0)_
- **Routing**: where the sound of each track goes – in sentences, or in pro mode as a matrix to switch sends; trim
  and phase per track and VCA faders in the pro mixer; check the mix in mono _(Routing 1.0.0, Mixer 1.0.0)_
- **Snapshots**: keep the state of a song under a name and go back to it; save the song with its recordings as one
  `.tonwerk` file and open it again _(Snapshots 1.0.0, Studio 1.0.0)_
- **Audio tools**: a recording louder to the top, backwards, with the quiet cut out, slower or faster, higher or
  lower, or its notes on the beat – one tap each; or play without a click and let the song's tempo follow you; a sung take put in tune, in pro mode
  note by note
  _(Audio tools 1.0.0, Studio 1.0.0)_
- **Hit the note**: hear a note, sing or play it until it holds – notes, octaves, intervals, phrases _(Hit the note
  1.0.0)_
- **Effects**: EQ, compressor, gate, delay and reverb in the mixer, as presets in plain words or with every knob;
  ducking makes a track quieter while another one plays _(Effects 1.0.0, Mixer 1.0.0)_
- **Knobs in plain words**: Brightness, Warmth, Punch and Room for every track in the mixer; in pro mode knobs of your
  own that turn several things at once, to automate _(Mixer 1.0.0, Studio 1.0.0)_
- **Make a beat**: tap drums into a grid while it plays – begin with Rock, Hip-hop, House or nothing; it is a track of
  your song, to record to – for the whole song with one tap, with fills and a variation for each part _(Beat maker 1.0.0, Studio 1.0.0)_
- **Chords of the song** in a row over the tracks: tapped from the key, in pro mode written as text or taken from a chord
  sheet; you see the chord now and the next while you play along _(Studio 1.0.0)_
- **Help for your fingers**: no wrong notes, whole chords from one key, and an arpeggiator for instrument tracks – while you
  play, in the song and in the export _(Note helpers 1.0.0, Studio 1.0.0)_
- **A band that plays along**: drums, bass and piano follow the chords of your song, in five styles; one pad for how much
  and how loud they play, for each part; in pro mode each player on their own, with swing and fills
  _(Band 1.0.0, Studio 1.0.0)_
- **Loops**: drums, bass, piano, guitar and synth in four moods that go together – heard in the tempo and over the chords of your
  song, added to all of it or one part; in pro mode your own clips as loops, recordings too _(Loops 1.0.0, Studio 1.0.0)_
- **LMMS songs** (`.mmp`, `.mmpz`) open: every instrument with its notes, the beats, tempo, meter and volume – with the
  nearest sounds here _(LMMS projects 1.0.0)_
- **LilyPond and MEI scores** (`.ly`, `.mei`) open and are saved: staves, words, chord names, tempo, meter and key – from
  LilyPond tabs and drums too, and pasted as text _(LilyPond files 1.0.0, MEI files 1.0.0)_
- **Power Tab files** (`.ptb`, Power Tab Editor 1.7) open: guitar and bass tabs with tuning, capo, chords and
  techniques _(Power Tab files 1.0.0)_
- **TuxGuitar songs** (`.tg`, TuxGuitar 1.0 to 2) open: guitars and basses as tabs, drums, every other track as notes
  _(TuxGuitar files 1.0.0)_
- **ABC tunes** (`.abc`, or pasted as text): every voice, chord symbols, lyrics, tempo, meter and key – and songs saved
  as ABC _(ABC tunes 1.0.0)_
- **MuseScore scores** (`.mscz`, `.mscx`) open in the song library: every part with its notes or tab, drums, chords,
  lyrics, tempo, meter and key – and songs are saved for MuseScore, each part with MuseScore's own instrument and sound
  _(MuseScore files 1.0.0)_
- **Save as …** for every song of the library: a copy for Guitar Pro, for MuseScore, for other notation programs (MusicXML), as
  MIDI, or in pro mode as Guitar Pro 5, Guitar Pro 6 (GPX) and alphaTex too _(Song library 1.4.0, Guitar Pro files 1.1.0, MusicXML files 1.1.0, MIDI files
  1.2.0, alphaTex files 1.1.0, Song files 1.1.0)_
- **Jam with your song**: its parts as scenes to start in any order, each on the next bar; in pro mode a grid to start
  and stop each track on its own; record the jam, and it goes after the end of your song _(Clip launcher 1.0.0, Studio
  1.0.0)_
- **Start with a template**: Rock band, Hip-hop beat, Acoustic song or Podcast – tempo, parts, beat and tracks that sound
  right, ready to record; in pro mode your own songs and tracks as templates _(Song templates 1.0.0, Studio 1.0.0)_
- **More sounds**: over a hundred for instrument tracks – strings, brass, organs, drum kits … – to hear and to take, and those
  of your own SoundFont files (`.sf2`, `.sf3`): just drop one on the song _(SoundFonts 1.0.0, Studio 1.0.0)_
- **Songs of your library in the studio**: “Open in the studio” makes tracks of a Guitar Pro, MusicXML, MIDI or other song file,
  to change, mix and export; the file itself stays as it is _(Song library 1.4.0, Studio 1.0.0)_
- Notes sound as they are written: short (staccato), connected (legato) and plucked (pizzicato), from Guitar Pro, MusicXML
  and MuseScore files, or set in the piano roll; MusicXML and MuseScore files keep it when you save. Violins, flutes and
  trumpets of imported songs sound like themselves in the studio
  _(Piano roll 1.0.0, SoundFonts 1.0.0, Song files 1.1.0, MuseScore files 1.0.0, Instrument sounds 1.1.0, Instruments 1.0.0)_
- **Real instruments in the studio**: instrument tracks play recordings of a piano, guitar, bass, banjo or ukulele –
  imported tracks by themselves where one fits _(Instrument sounds 1.1.0, Studio 1.0.0)_
- **Free songs**: about 1,460 classical songs for voice and piano (OpenScore Lieder, CC0) to search and play from the song
  library; a score is loaded once, when you first play it _(Free songs 1.0.0, Song library 1.4.0)_
- **Instruments and effects of others** in the studio (Web Audio Modules, what VST plugins are elsewhere): amps, pedals,
  echoes and synthesizers from a short list, in pro mode any by its address. Tonwerk asks before it loads code of others
  _(Sounds and effects of others 1.0.0, Mixer 1.0.0, Studio 1.0.0)_
- **Free pieces for guitar and piano**: 527 from the Mutopia Project – Sor, Giuliani, Bach, Satie, Joplin – on the page
  **Free songs**, each with its licence _(Free guitar and piano pieces 1.0.0, Free songs 1.0.0, LilyPond files 1.0.0)_
- **SFZ instruments** in the studio: a `.zip` or a folder with `.sfz` files and their samples – drop the ZIP on the song
  _(SoundFonts 1.0.0, Studio 1.0.0)_
- **Print, or save as a PDF**: tabs, notes and chord sheets as they are shown, black on white _(Tab player 1.2.0, Chords & lyrics
  1.2.0)_
- **Export as MP3**, and in pro mode as OGG or Opus: small files to send, in three qualities _(Export audio 1.0.0)_
- **Export a part, and as FLAC**: one part of the song, the loop or some bars instead of all of it; FLAC files hold the
  same sound in less space _(Export audio 1.0.0)_
- **Loudness on export**: the song brought to −14 LUFS for streaming, −16 for podcasts or −23 for broadcast, its peaks
  under −1 dBTP; how loud it came out, in pro mode with loudness range and true peak _(Export audio 1.0.0)_
- **Mastering**: the whole song finished in one step – choose Clear, Warm or Loud, and it is brought to the loudness
  for it; an EQ, a compressor and a new limiter go on the master, and the export has them too. In pro mode the chain
  knob by knob, each knob in the mixer's master strip _(Mastering 1.0.0, Effects 1.0.0, Mixer 1.0.0, Studio 1.0.0)_
- **Smooth on slow computers**: when playback stutters, heavy tracks are worked out beforehand by themselves; in pro mode
  you freeze a track with ❄ _(Studio 1.0.0)_
- **Folders**: put tracks together, all the drums say – fold them into one row, with one fader, mute and effects for
  them all _(Studio 1.0.0, Mixer 1.0.0)_
- **Mixer**: faders, pan, mute, solo, meters, buses with sends, the master; play the song right there _(Mixer 1.0.0)_
- **Piano roll**: draw, move and lengthen notes, set how hard each is played, quantise and transpose _(Piano roll
  1.0.0)_
- **Instruments**: a synthesizer and a drum kit for instrument tracks _(Instruments 1.0.0)_
- **Export**: your song as a WAV file – the mix, and each track if you like; 16, 24 or 32 bits _(Export audio 1.0.0)_
- **Studio**: record your own songs, track by track – press the red button after the count-in, then add more tracks to
  it, or drop audio files in; see them as waveforms, move, split and copy parts; mute, delete, undo; the tempo
  changed from any bar, jumping or gliding, the recordings following it; song parts (verse,
  chorus …) to drag around with their music; redo just the bars of the loop in a track; in pro mode remove, insert, move and copy whole bars over every track
  _(Studio 1.0.0)_
- **Your project is kept**: it is saved by itself as you change it and is open again the next time – after a crash too.
  Ctrl+S (⌘S) saves at once. Two tabs never overwrite each other's project.
- **Skill paths** for guitar and piano: melody, chords, rhythm, right and left hand, reading … side by side. Practise
  a level as often as you like, then take the check: 90 % right opens the next one.
  _(Learn an instrument 1.2.0, Guitar lessons 1.1.0, Piano lessons 1.1.0)_

### Changed

- **Help for the page you are on:** what it is for, its tour and guides, and answers to its questions right there. No
  keyboard shortcuts on touch screens.
- **Plugins in the settings:** in simple mode the plugins page is opened from there; pro mode keeps it in the navigation.
- **No blank page while Tonwerk loads:** its logo shows that something is happening.
- **Notes and chords in your language, the same everywhere:** German shows H and Hm in the tuner, on the piano, in the
  studio, the lessons and the chord sheets – and B♭ for the note below, so that nobody mixes them up. Songs and files keep
  the international names. _(Tuner 1.0.3, Chord library 1.0.2, Chords & lyrics 1.1.1, Chord trainer 1.0.1)_
- **Fewer technical terms in simple mode:** mixer, export and chord library show what most people need, the rest is in
  pro mode; special tunings show their notes. _(Mixer 1.0.0, Export audio 1.0.0, Chord library 1.0.2, Tuner 1.0.3)_
- **Made for fingers:** on touch screens buttons, switches, sliders, fields and beat steps are at least 44 px, and piano keys
  are wide enough to hit (more than an octave is swiped sideways). A track in the studio keeps its rarer tools behind "⋯".
  _(FAQ 1.0.2, Studio 1.0.0)_
- **Taktilo out of the way:** on phones he sits in the bar at the bottom, on wider screens beside the page. _(Taktilo 1.1.0)_
- **A calmer home page:** in simple mode the six main things, the rest behind "More"; one tile for songs instead of
  three. Pro mode shows everything. _(Play along 1.1.0, Chords & lyrics 1.1.1, Song library 1.4.0)_
- **A calmer learning page:** the lessons first; weekly challenge, training and skill paths behind "More" in simple mode.
  Guitar begins with holding the guitar. _(Learn an instrument 1.2.0, Guitar lessons 1.1.0)_
- **The main button in sight** without scrolling, on phones too: in the tuner, the metronome and the first steps.
  _(Tuner 1.0.3, Metronome 1.0.4, Getting started 1.1.0)_
- **Getting started asks less:** three questions, whatever you answer, and no delay to measure if you have never
  played. The summary names your instruments, not packages. _(Getting started 1.1.0)_

### Fixed

- A song with several clips or takes of one recording could not be played, mastered or exported when the microphone
  recorded at another sample rate than the speakers play: “The audio could not be saved”.
- A setting changed right after a page opened could jump back to the one before.
- A song nobody named was called “New song” in German too.
- The knob of the mixer's faders was half hidden; on narrow tablets the header was wider than the page.
- Getting started: "Build beats" switches on the beat maker too, and without an instrument nothing is switched off.
  _(Getting started 1.1.0)_
- The tab player opens a song with its play button in sight; the sheet scrolls only once it plays. _(Tab player 1.2.0)_
- **Tours end with their page**: leaving the tuner during its first tour no longer dims every page after it.
- **A new page opens at its top**, and going back returns to where you were.

## [0.4.1] – 2026-12-09

### Fixed

- **Plugin portal**: every card is as tall as the others, and "Copy address" sits inside its card.

## [0.4.0] – 2026-12-08

### Added

- **Karaoke files** (from the plugin portal): open LRC lyrics (.lrc) and UltraStar songs (.txt) – the melody with
  its syllables, duets with a part per singer. MIDI karaoke files (.kar) bring their words along too.
  _(Karaoke files 1.0.0, MIDI files 1.1.0)_
- **Lessons with a backing**: the song at the end of a lesson plays once more in play-along – with a backing of
  chords made for it, waiting for each note at first. _(Learn an instrument 1.1.0, Play along 1.0.0)_
- **Plugins from an address**: paste a plugin's address on the plugins page – Tonwerk shows its name, version
  and what it uses before anything runs, installs it once you agree and keeps it, so it works offline too. Remove it
  there again.
- **Chord trainer** (from the plugin portal): play the chord it asks for, change between two chords for a minute –
  your best is kept –, or strum freely and see which chord it hears. _(Chord trainer 1.0.0)_
- **Plugin portal**: a website with the plugins to add to Tonwerk – each card with its picture (or its icon), what
  it does, its package and version and a button that copies its address; its page with what it uses (microphone,
  MIDI) and which plugins it needs; with a search, in English and German.
- **Play along** with a song from the library: pick a piano track and play it on a MIDI keyboard or the screen
  keyboard – or a guitar track on your guitar, a bass track on your bass: the microphone hears your notes (and the
  guitar's chords), and they come down a note highway, one lane per string, the fret on each note – or along the tab, scrolling from right to left. The notes fall towards a line; each one turns green when you hit it in time, yellow for a wrong note,
  grey when missed. Easy, medium or hard says how exact you must be. The other tracks play along as the backing –
  hear or mute each one. Prefer to read? Switch to the score of your track, with a cursor that runs along. Too
  fast? Slow the song down to as little as 25 %, loop the bars you want to practise – each pass gets its result –,
  with a count-in and the metronome if you like, or let the song wait at each note until you play it; kept for
  each song. Too hard? Play an easier level of your part – one note a bar, the melody, power chords … – and go up
  a level after a good run. As you play, it tells you how early or late each note was. At the end: points, stars, a timing
  chart and the bars to practise – one tap loops the worst one, slower.
  Drums too: e-drums by MIDI, drum pads on the screen and keys, or a real kit by microphone (on easy only the
  timing counts), the hits falling down a lane per drum.
  Or sing, karaoke style: by microphone, your pitch as a line over the bars of the melody, the words running along –
  every note you hit counts, in any octave. Flute, trumpet, saxophone, violin and other instruments of one note at a
  time play along too, by microphone or a MIDI instrument, on the same line. And as a band: add players, each with
  their part, their input – one input of a microphone interface, one MIDI device, the screen – their lane and their
  score; two singers sing a duet.
  _(Play along 1.0.0, Keys for play-along 1.0.0, Guitar and bass for play-along 1.0.0, Drums for play-along 1.0.0,
  Singing for play-along 1.0.0, Other instruments for play-along 1.0.0)_
- **Song library**: star your favourite songs, give them tags, and search the lyrics of chord sheets. A chord sheet
  keeps your own note for the song – on stage too. _(Song library 1.3.0, Chords & lyrics 1.1.0)_
- **Setlists**: put chord sheets in the order of a gig and play them through on stage – the foot pedal goes on
  to the next song at the end of one. _(Setlists 1.0.0, Chords & lyrics 1.1.0)_
- **Keys**: which notes and chords go together? Pick major or minor and the tonic and see the key's notes with
  their degrees and its chords – each to hear, the chords as diagrams too. Or tap it on the circle of fifths, which
  shows the key's chords side by side. Not sure which key a song is in? Tap its notes and see which keys fit. New
  to keys? A guide explains them in seven small tasks you do right on the page.
  German writes the notes the German way (H, B, Fis). _(Keys 1.0.0)_
- **Chords & lyrics on stage**: large text, the screen stays on and a foot pedal turns the pages. _(Chords & lyrics
  1.1.0)_

### Changed

- **Plugins to install**: chords & lyrics, setlists, ChordPro and text tabs, the chord library, keys, the
  fretboard and the AI assistant are no longer part of every Tonwerk – add the ones you want from the plugin portal: copy a plugin's
  address and paste it on the Plugins page, or tap “Install in Tonwerk”. Each has releases of its own.
- Every plugin has an icon of its own, on the plugins page and in the plugin portal. _(new patch or minor version of
  every plugin released in 0.3.0)_

### Fixed

- A language chosen just before a reload is kept. _(Languages 1.0.3)_

## [0.3.0] – 2026-12-02

### Added

- **Chord library**: look up how to play any chord – its shapes as chord diagrams, the easiest first, for guitar,
  ukulele and bass (also left-handed), and its notes on a piano. The shapes are worked out from the chord's notes, not
  taken from tables. In a chord sheet the song's chords stand as diagrams at the top; tap a chord to see its shapes.
  _(Chord library 1.0.0, Chords & lyrics 1.0.0)_
- **Chords & lyrics**: a chord sheet from the song library opens with "Chords" – the lyrics with each chord over its
  syllable, sections, tab blocks. It wraps on a phone. Transpose it, pick a capo – or take the suggested one with the
  easiest shapes –, switch to simple chords; pro mode adds ♯/♭ and the key. Autoscroll runs at the song's pace – faster or slower as
  you like; a touch pauses it. Kept per song. _(Chords & lyrics 1.0.0)_
- The song library offers only the players that can show a song – a chord sheet no longer gets the tab player's
  "Play". _(Song library 1.2.0, Tab player 1.1.0)_
- **Text tabs**: chord sheets as plain text (.txt) – chords over the lyrics, ASCII tabs, sections – go into the song
  library; or paste one with "Paste text" on the songs page. _(Text tabs 1.0.0, Song library 1.2.0)_
- **ChordPro** chord sheets (.cho, .chopro, .chordpro, .pro) go into the song library: lyrics with chords, sections,
  tabs, key and capo. _(ChordPro files 1.0.0)_
- **Taktilo**, Tonwerk's guide – an eighth note come alive, in 3D, in six poses. He sits in the bottom-right corner;
  a click opens his speech bubble and from there the help. On in simple mode, off in pro mode; switch him on or off in
  the settings. He stands still while Tonwerk plays or listens. He knows the page you are on – its guide and its
  common questions – and after an error he looks thoughtful: click him and he shows what went wrong; after several
  errors on a page he offers its guide first. He never opens by himself. With the AI assistant set up, ask him
  anything: the assistant answers from Tonwerk's help and names its sources. Switch on his voice in the settings and
  he reads his bubble aloud – with a voice of your device only, his mouth moving with the words. _(Taktilo 1.0.0, AI
  assistant 1.1.0)_
- Plugin API: the `theory` service reads chord symbols ("F#m7b5", "C/G"), transposes and simplifies them – the
  ground for chord sheets.
- Plugin API: `ctx.ui.registerCornerItem` puts something small into the bottom-right corner of every page (above the
  dock on phones); the input service tells whether someone listens (`input.open`); `ctx.ui.page()` (the open page and
  its plugin), `ctx.ui.onToast` (every toast shown), `tours.forPage` (a page's tour and the guides that start there),
  `ctx.help.search` (the help search without AI).
- **Guides** in the help (?): step by step, pointing at the controls on their pages – add a song and play it, find
  the tempo of a song, set a daily goal, set up the AI assistant. The help search finds them too. _(Song library
  1.2.0, Metronome 1.0.2, My progress 1.0.2, AI assistant 1.1.0)_
- **Ask the help:** a question field in the help (?) – “How do I tune my guitar?” – answers from the FAQ, the
  glossary, the tours and the commands, each with what to do next: open the answer, show the tour, run the command.
- **FAQ:** short answers to what people often ask – offline use, where your songs are kept, the tuner, slow
  practice, the AI assistant … – searchable, in the help (?). _(FAQ 1.0.0; answers from Tuner 1.0.1, Metronome 1.0.2,
  Fretboard 1.0.1, Learn an instrument 1.0.1, My progress 1.0.2, Getting started 1.0.1, Languages 1.0.2, Glossary
  1.0.1 and more)_
- **Chat with the AI assistant** about music: answers stream in, earlier chats are kept and searchable. It can also
  do things in Tonwerk – set the metronome, rename the project … –, but only after you said yes, and one click
  undoes it. More models are found on Hugging Face and downloaded with one click. _(AI assistant 1.1.0, Song library
  1.2.0)_
- **Remote control:** programs read what the tab player does (`/api/player`), download a song's file
  (`/api/library/<id>/file`) and get a picture of the sheet (`/api/screenshot`) – AI agents over MCP see it as an
  image; MCP clients also see which tools only read. _(Remote control 1.1.0, Tab player 1.1.0, Song
  library 1.2.0)_

### Fixed

- AI assistant set-up: a quick second "Next" while the connection is tested no longer gets stuck on the same step.
  _(AI assistant 1.1.0)_

## [0.2.0] – 2026-11-29

### Added

- **AI assistant:** connect a local AI model of your own – Ollama, LM Studio, a LiteLLM proxy or any
  OpenAI-compatible server; nothing leaves your computer. A wizard leads through it: provider, connection test,
  model – recommended models install with one click through Ollama, with progress. _(AI assistant 1.0.0)_
- **Remote control** while developing: with `npm run dev`, programs and AI agents on this computer call Tonwerk's
  commands over REST (`/api/commands`) – run in the open tab, with undo; from another computer only with a token.
  Swagger UI (`/api/docs`) shows every call with its parameters and tries it out; AI clients such as Claude Code
  connect over MCP (`/mcp`) and use the commands as tools; the panel _Remote control_ shows how to connect them and
  what programs did. _(Remote control 1.0.0, Song library 1.1.0, Metronome 1.0.1, My progress 1.0.1, Tab player
  1.0.1, Languages 1.0.1)_

## [0.1.0] – 2026-11-29

### Added

- **Tuner** for 14 string instruments with common tunings, a headstock view, reference tones and, in pro mode, own
  tunings, concert pitch, a strobe view and the input of an audio interface. _(Tuner 1.0.0)_
- **Metronome** with tap tempo and a light for each beat. _(Metronome 1.0.0)_
- **Learn an instrument:** short lessons for guitar and piano with points and a daily streak; **My progress** with a
  daily goal. _(Learn an instrument 1.0.0, Guitar lessons 1.0.0, Piano lessons 1.0.0, My progress 1.0.0)_
- **Training without end:** for piano and guitar, every skill from beginner to advanced – read and play notes,
  hear intervals, chords and progressions, rhythm, scales, sight-reading with new melodies each time. It adapts:
  weak spots come back, 90 % right moves you up a level. _(Learn an instrument 1.0.0, Piano lessons 1.0.0, Guitar
  lessons 1.0.0)_
- **Getting started:** an assistant on the first start that sets Tonwerk up for you and your instrument. _(Getting
  started 1.0.0)_
- **Song library:** Guitar Pro (3–7, GPX), MusicXML, alphaTex and MIDI files kept in the browser, with search. _(Song
  library 1.0.0, Song files 1.0.0, the four format plugins 1.0.0)_
- **Tab player:** tab, notation or both, played with a cursor; tempo 25–150 %, loops, count-in, click; hide, mute
  and solo tracks; names of every line and, if you like, of every note; MIDI songs as notation. _(Tab player 1.0.0)_
- **Fretboard** under the player with the notes sounding now, mirrored for left-handed players. _(Fretboard 1.0.0)_
- **Install Tonwerk as an app** (Chrome, Edge, iPad): works without internet and asks before it updates.
- **Glossary** of every music word, **simple and pro mode**, **English and German**, light and dark, plugins you can
  switch on and off, a command list (<kbd>Ctrl</kbd>+<kbd>K</kbd>) and guided tours. _(Glossary 1.0.0, Languages
  1.0.0, Instrument sounds 1.0.0)_
