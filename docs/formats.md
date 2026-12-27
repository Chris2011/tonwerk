# File formats

What Tonwerk opens and saves today, by which plugin, and which test file checks it. The full plan, with the formats
still to come, is chapter 6 of the [master plan](../MASTERPLAN.md#6-format-support).

| Format | Extensions | Opens | Saves | Plugin | Tested with |
| --- | --- | --- | --- | --- | --- |
| Guitar Pro 3–5 | `.gp3 .gp4 .gp5` | ✅ | GP5 (own writer, version 5.10) | `format-guitarpro` | `riff.gp5`; GP5 → GP5 the same bars, a piano, drums, tempo, meter and key round trip |
| Guitar Pro 6 | `.gpx` | ✅ | ✅ (GPIF in an uncompressed container) | `format-guitarpro` | `riff.gpx`; GP5 → GPX the same bars |
| Guitar Pro 7/8 | `.gp` | ✅ | ✅ | `format-guitarpro` | `riff.gp`; GP5 → GP7 → GP5's notes again (`writeProject.test.ts`) |
| MusicXML | `.musicxml .xml .mxl` | ✅ | ✅ (`.musicxml`, own writer; MuseScore 4.5 opens it, tabs as tabs) | `format-musicxml` | `melody.musicxml`; melody, GP5 tab, drums, lyrics and chords round trip (`writeProject.test.ts`) |
| MuseScore | `.mscz .mscx` | ✅ (MuseScore 4) | ✅ `.mscz` (own writer; MuseScore 4.5 opens it without loss) | `format-musescore` | `test/fixtures/musescore/` – made by MuseScore 4.5 from our `riff.gp5` and a MusicXML file of ours (`museScore.test.ts`) |
| ABC | `.abc`, `.txt`, pasted text | ✅ (first tune of a file) | ✅ | `format-abc` | `test/fixtures/abc/morning.abc`, round trip (`abc.test.ts`) |
| TuxGuitar | `.tg` (1.0, 1.1, 1.2, 1.3, 1.5, 2) | ✅ (1.x: no chords, lyrics, repeats, second voice yet) | – | `format-tuxguitar` | `test/fixtures/tuxguitar/` – saved and exported by TuxGuitar 2.0 from GP5 files of ours; each 1.x file must give the same song as its 2.0 twin (`tuxGuitar.test.ts`) |
| Power Tab | `.ptb` (Power Tab Editor 1.7) | ✅ (no rhythm slashes, repeats, dynamics yet) | – | `format-powertab` | `test/fixtures/powertab/` – written after the format write-up by a test writer, read back by TuxGuitar 2.0, whose reading (the `.tg` next to each) ours must match (`powerTab.test.ts`) |
| LilyPond | `.ly .ily`, `.txt`, pasted text | ✅ (the part songs are written in: no other Scheme, first movement) | ✅ (2.24; not run through LilyPond here) | `format-lilypond` | `test/fixtures/lilypond/` – written by TuxGuitar 2.0 from our `.tg` files, whose songs they must give; own round trip (`lilyPond.test.ts`) |
| MEI | `.mei` | ✅ (common Western notation) | ✅ (MEI 5; MuseScore 4.5 opens it without loss) | `format-mei` | `test/fixtures/mei/` – written by MuseScore 4.5 from our `.mscz` files, whose songs they must give; own round trip (`mei.test.ts`) |
| LMMS | `.mmp`, `.mmpz` (LMMS up to 1.3) | ✅ (notes and beats; no sample tracks, automation, effects, arpeggios; sounds are the nearest ones) | – | `format-lmms` | `test/fixtures/lmms/band.mmp` – self-made in the shape LMMS 1.2 writes; its packed form and the names of 1.3 must give the same song (`lmms.test.ts`) |
| SoundCraft | `.scraft`, `.scraftz` (format 1–3) | ✅ (notes; no recordings, automation, effects, sends, folders, VCAs; sounds are the nearest ones) | – | `format-soundcraft` | `test/fixtures/soundcraft/band.scraft` – self-made after the published format, not saved by SoundCraft itself; packed as `.scraftz` it must give the same song (`soundcraft.test.ts`) |
| Capella | `.capx` | ✅ (no page layout; not the older `.cap`) | – | `format-capella` | `test/fixtures/capella/morning.capx` – written by hand, not saved by capella itself (`capella.test.ts`) |
| MIDI | `.mid .midi .smf .kar` | ✅ | ✅ (notes on a sixteenth grid) | `format-midi` | `test/fixtures/midi/riff.mid`, round trip |
| alphaTex | `.atex .alphatex` | ✅ | ✅ | `format-alphatex` | `test/fixtures/alphatex/riff.atex`, round trip |
| ChordPro | `.cho .chopro .chordpro .crd .pro` | ✅ | ✅ | `format-chordpro` | `test/fixtures/chordpro/` |
| Text tab, chords over lyrics | `.txt`, pasted text | ✅ | ✅ | `format-texttab` | `test/fixtures/texttab/` |
| Karaoke | `.lrc`, UltraStar `.txt` | ✅ | – | `format-karaoke` | `test/fixtures/karaoke/` |
| Tonwerk | `.tonwerk` | ✅ | ✅ | `snapshots` | `snapshots.test.ts` |
| SoundFonts, SFZ: sounds for an instrument track | `.sf2 .sf3`, `.sfz` in a ZIP or a folder | ✅ | – | `soundfonts` | `soundFont.test.ts`, `soundFonts.test.ts`, `readSfz.test.ts` – small files the tests write themselves |
| PDF | `.pdf` | – | through the print window: tab, notes, chord sheets | `tab-player`, `chord-sheets` | `printPage.test.ts` |
| Audio | `.wav .flac .mp3 .ogg .opus .m4a .webm` | ✅ (browser decoder) | WAV, FLAC, MP3, OGG, Opus | `studio`, `sound-editor`, `export-audio` | `test/fixtures/recordings/`, `flac.test.ts`, `lossy.test.ts` |
| More audio | `.aiff .wma .ac3 .amr .caf .au .w64 .wv .ape .tta .mp2`, Apple Lossless | ✅ (own FFmpeg build, WASM) | – | `format-ffmpeg` | `test/fixtures/audio/`, `ffmpegFormat.test.ts` |
| Video, the sound of it | `.mp4 .mov .mkv .webm .avi .wmv .mpg .vob .ts .flv .3gp` | ✅ (browser, then the same build; no AAC in it) | – | `format-ffmpeg` | `test/fixtures/audio/` |

`formats.acceptance.test.ts` holds this page to its word: every song format a plugin registers opens its test file, every
writer's copy gives the same song again, and its row here names each extension. A new format without them fails there.

**Saving a song** (library › **Save as …**): simple mode names the program the copy is for, pro mode lists every
format a plugin writes. A copy is what a song becomes in Tonwerk's model – notes, tabs, chords, tempo, meter, key –
so what that model does not hold (page layout, every voice past the first of a tab) stays behind. In Guitar Pro every
part lies on strings: a piano saved as GP5 comes back as a tab of seven strings.
