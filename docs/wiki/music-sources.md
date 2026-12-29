# Music sources for your library

Where to download songs, scores, tabs, MIDI, karaoke, play-alongs, stems, samples and instruments – free and paid –
and how each gets into Tonwerk.

Tonwerk fetches from three of these itself: **Free songs** in the song library loads scores of OpenScore (Lieder and string
quartets), of the Mutopia Project (guitar, piano, organ, choir and others) and of The Public Domain Song Anthology (songs with chords), one at a
time, when you press Play. The studio fetches **Free instruments** (VSCO 2 Community Edition and some of SFZ Instruments) in the same way: open an
instrument track, **More sounds**. From all others you download what a site allows, then add the file to
the song library (drop it on the page, or **Add songs**). Respect each site's licence and copyright: "free to
download" is not "free to share or publish", and a paid or subscription file is licensed to you alone.

**How to read the tables**

- **Into Tonwerk** names a format Tonwerk opens today – Guitar Pro (GP3/4/5, GPX, GP), MusicXML/MXL, MuseScore
  (MSCZ/MSCX), MIDI/KAR, alphaTex, ChordPro, text tab, LRC, UltraStar, LMMS (MMP/MMPZ), SoundCraft (SCRAFT/SCRAFTZ), audio (WAV/FLAC/MP3/OGG/Opus/M4A/WebM/AIFF/WMA …) – or
  *planned* (TablEdit `.tef`, SoundFonts
  SF2/SF3/SFZ), or *not possible* and why.
- **API / bulk**: whether a future `source-*` plugin could use it without scraping – *yes* (open API), *dump* (bulk
  archive only) or *no*.
- **(unverified)**: the site's own pages could not be checked for this list. Check before relying on it.
- Checked against the sites' own pages or help centres in December 2026, unless marked. Prices change by region.

## 1. Sheet music and scores – free

| Source | What you get | Licence / terms | Into Tonwerk | API / bulk |
|---|---|---|---|---|
| [OpenScore](https://github.com/OpenScore) (Lieder, String Quartets) | 1,460 Lieder, 180 string quartets as MuseScore `.mscx` and MusicXML; MIDI/PDF via musescore.com | CC0 | MSCX directly; MusicXML | dump (GitHub) |
| [IMSLP / Petrucci Music Library](https://imslp.org) | 700k+ scores, mostly PDF scans; some MusicXML, MIDI, LilyPond, MuseScore uploads | Public domain (check your country) or CC per file; a disclaimer must be accepted | MusicXML/MIDI/MSCZ where uploaded, LilyPond; PDF scans not possible (no music recognition yet) | yes: JSON API for people and works; files by link |
| [Mutopia Project](https://www.mutopiaproject.org) | 2,124 pieces as LilyPond, PDF, MIDI | Public domain or CC per piece | MIDI, LilyPond | source on [GitHub](https://github.com/MutopiaProject/MutopiaProject) |
| [The Public Domain Song Anthology](https://doi.org/10.18130/V3/C4RD06) | 348 popular songs up to 1923 with melody, chords and words, as MusicXML, Sibelius, PDF | CC0; public domain in the USA – elsewhere many writers are still protected | MusicXML | yes: Dataverse API, a file each |
| [MuseScore.com](https://musescore.com) | Millions of user scores: PDF, MSCZ, MusicXML, MIDI, MP3 | Free account; many downloads need a MuseScore PRO subscription; each score has its own licence (many PD/CC0) | MSCZ, MusicXML, MIDI | no public API (unverified) |
| [PDMX](https://zenodo.org/records/15571083) | ~254k public-domain/CC0 MusicXML files | Dataset CC BY, files PD/CC0; use the `no_license_conflict` subset (222,856 songs) | MusicXML | dump (Zenodo) |
| [CPDL – Choral Public Domain Library](https://www.cpdl.org) | Choral scores: PDF, MusicXML, MIDI, Sibelius, LilyPond | CPDL licence: free to copy and perform (unverified) | MusicXML, MIDI, LilyPond | MediaWiki API (unverified) |
| [Musopen](https://musopen.org) | 100k+ public-domain sheet music PDFs, recordings | Public domain; free account with limits; HD/FLAC paid | audio (MP3/FLAC); PDF not possible | no |
| [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Sheet_music) | Scores (PDF, some MusicXML/LilyPond), audio, MIDI | Free licences only: PD, CC0, CC BY, CC BY-SA | MIDI, MusicXML, audio | yes: MediaWiki API |
| [Library of Congress – Notated Music](https://www.loc.gov/notated-music/) | Historic sheet music scans | Mostly PD, rights per item (unverified) | not possible: scans | yes: loc.gov JSON API (unverified) |
| [Hymnary.org](https://hymnary.org) | Hymn texts and tunes; PDF, MusicXML, MIDI for some | PD items free, others restricted (unverified) | MusicXML, MIDI | no (unverified) |
| [8notes](https://www.8notes.com) | Arrangements for learners: PDF, MIDI, some MusicXML | Free tier and paid membership (unverified) | MIDI, MusicXML | no |
| [Free-scores.com](https://www.free-scores.com) | PDF, MIDI, some MusicXML from composers and arrangers | Free, licence per score (unverified) | MIDI, MusicXML | no |

## 2. Sheet music – paid

| Source | What you get | Licence / terms | Into Tonwerk | API / bulk |
|---|---|---|---|---|
| [Musicnotes](https://www.musicnotes.com) | Pop, film and show arrangements in its own format; PDF with Pro membership | Paid per piece; one print per purchase | not possible: own format or PDF only | no |
| [Sheet Music Plus](https://www.sheetmusicplus.com) | Protected PDFs; interactive downloads in the browser | Paid per piece; prints limited to the number bought | not possible: protected PDF | no |
| [Sheet Music Direct](https://www.sheetmusicdirect.com) | 2.2M arrangements, tabs, backing tracks | Paid per piece or PASS subscription | backing tracks as audio (unverified); scores not possible (PDF) | no |
| [MuseScore PRO](https://musescore.com/pro) | Unlimited downloads from MuseScore.com, licensed pop arrangements too | Subscription (unverified price) | MSCZ, MusicXML, MIDI (licensed titles may be print only, unverified) | no |
| [Noteflight Marketplace](https://www.noteflight.com/marketplace) | Arrangements, editable in the browser | Paid per piece or subscription (unverified) | not possible: stays in Noteflight (unverified) | no |
| [Virtual Sheet Music](https://www.virtualsheetmusic.com) | Classical arrangements; PDF, MIDI, MP3 backing, some MusicXML | Paid or membership (unverified) | MIDI, MusicXML, audio | no |
| [nkoda](https://www.nkoda.com) | Large publisher catalogue | Subscription; read in the app (unverified) | not possible: no file download | no |
| [Henle Library](https://www.henle.com/app) | Henle Urtext editions | Paid per piece; app only (unverified) | not possible: no file download | no |
| [Presto Music – sheet music](https://www.prestomusic.com/sheet-music) | Publisher PDFs | Paid per piece (unverified) | not possible: PDF | no |

## 3. Folk, trad and ABC

| Source | What you get | Licence / terms | Into Tonwerk | API / bulk |
|---|---|---|---|---|
| [abcnotation.com](https://abcnotation.com) | Search over ~840k ABC tunes; sheet and MIDI | Varies by collection; see its copyright page | ABC planned; MIDI now | no |
| [The Session](https://thesession.org) | Irish and trad tunes in ABC, sets, sessions | Community site; the data's licence forbids any use with language models | ABC, one tune at a time | dump: [TheSession-data](https://github.com/adactio/TheSession-data) (CSV/JSON, weekly) |
| [Nottingham Music Database](https://ifdo.ca/~seymour/nottingham/nottingham.html) | ~1,000 folk tunes in ABC | Free (unverified) | ABC planned | dump (unverified) |
| [Folk Tune Finder](https://www.folktunefinder.com) | Tune search with ABC | Free (unverified) | ABC planned | no |

## 4. Tabs and chord sheets

| Source | What you get | Licence / terms | Into Tonwerk | API / bulk |
|---|---|---|---|---|
| [Songsterr](https://www.songsterr.com) | Interactive tabs, all instruments | Free to view; **Plus** subscription downloads Guitar Pro, MIDI, MusicXML, MP3, WAV | GP, MusicXML, MIDI, audio | no |
| [Ultimate Guitar](https://www.ultimate-guitar.com) | Text tabs and chords; user-uploaded Guitar Pro and Power Tab files; "Official" tabs | Account; user GP/PTB files downloadable on the website; Official tabs cannot be downloaded (Pro: PDF/print) | GP3–5/GPX/GP, Power Tab (`.ptb`); text tab and chords by copy and paste | no |
| [Guitar Pro – mySongBook](https://www.guitar-pro.com/tabs) | Professional multi-instrument scores with backing track | Subscription or credits; open only in Guitar Pro, not editable, online | not possible: protected in-app scores | no |
| [Cifra Club](https://www.cifraclub.com) | Chords and tabs (large Portuguese/Latin catalogue) | Free with ads (unverified) | text tab, chords over lyrics by copy | no |
| [E-Chords](https://www.e-chords.com) | Chords and tabs | Free with ads (unverified) | text, ChordPro by copy | no |
| [Chordie](https://www.chordie.com) | Chord search, songbooks, ChordPro view | Free account (unverified) | ChordPro, text | no |
| [Classtab.org](https://www.classtab.org) | ~3,000 classical guitar pieces as text tabs, with MIDI | Free, public-domain repertoire (unverified) | text tab, MIDI | no |
| [911Tabs](https://www.911tabs.com) | Search over other tab sites | Index only (unverified) | via the linked site | no |
| [Hooktheory TheoryTab](https://www.hooktheory.com/theorytab) | Chord and melody analyses of songs | Account; its API gives chord-progression statistics only | not possible: no file export (unverified) | limited: Trends API |
| [iReal Pro forums](https://forums.irealpro.com) | Jazz and pop chord charts | Free; iReal Pro's own format | not possible: format not supported | no |
| [Chordify](https://chordify.net) | Chords detected for any song | Free and Premium; MIDI/PDF export with Premium (unverified) | MIDI (unverified) | no |

## 5. MIDI

| Source | What you get | Licence / terms | Into Tonwerk | API / bulk |
|---|---|---|---|---|
| [Lakh MIDI Dataset](https://colinraffel.com/projects/lmd/) | 176,581 MIDI files | Dataset CC BY 4.0; the songs stay their owners' | MIDI | dump |
| [BitMidi](https://bitmidi.com) | 113k MIDI files | Free; no licence stated (songs may be copyrighted) | MIDI | no |
| [Kunst der Fuge](https://www.kunstderfuge.com) | ~20k classical MIDI files | A few free a day; membership for more (unverified) | MIDI | no |
| [piano-midi.de](http://www.piano-midi.de) | Classical piano MIDI | CC BY-SA (unverified) | MIDI | no |
| [MIDIWorld](https://www.midiworld.com) | Pop and classical MIDI, drum patterns | Free (unverified) | MIDI | no |
| [FreeMIDI.org](https://freemidi.org) | Pop MIDI files | Free with ads (unverified) | MIDI | no |
| [Classical Archives](https://www.classicalarchives.com) | Large classical MIDI archive | Subscription (unverified) | MIDI | no |
| [Groove Monkee](https://groovemonkee.com) / [Toontrack MIDI](https://www.toontrack.com/product-category/midi/) | Drum grooves as MIDI | Paid packs, royalty-free use (unverified) | MIDI | no |

## 6. Karaoke (LRC, UltraStar, KAR, CDG)

| Source | What you get | Licence / terms | Into Tonwerk | API / bulk |
|---|---|---|---|---|
| [LRCLIB](https://lrclib.net) | Synced (LRC) and plain lyrics | Free and open; no key; rate limits | LRC | yes: REST API |
| [USDB](https://usdb.animux.de) | The largest UltraStar `.txt` database (notes and words, no audio) | Free account to download | UltraStar (bring your own audio) | no official API |
| [UltraStar-ES](https://ultrastar-es.org) | UltraStar songs, some with audio or video | Account (unverified) | UltraStar, audio | no |
| [Karaoke Version](https://www.karaoke-version.com) | Karaoke as MP4, CDG (MP3+G), KFN; custom backing tracks (MP3) | Paid per song | the MP3 as audio; CDG graphics, KFN and MP4 video not possible | no |
| [KaraFun](https://www.karafun.com) | Karaoke streaming | Subscription; offline only in the app (unverified) | not possible: no file download | no |
| MIDI sites above | Karaoke MIDI (`.kar`) | See each site | KAR | see each site |
| [Musixmatch](https://www.musixmatch.com) | Synced lyrics in its apps | Paid licence for full lyrics (unverified) | not possible: no export | paid API (unverified) |

## 7. Play-alongs and backing tracks

| Source | What you get | Licence / terms | Into Tonwerk | API / bulk |
|---|---|---|---|---|
| [Karaoke Version](https://www.karaoke-version.com) and its sister sites | Backing tracks with instruments muted, single-instrument versions | Paid per song | audio (MP3) | no |
| [Songsterr Plus](https://www.songsterr.com/plus) | Tab with synced audio; MP3/WAV export | Subscription | audio, GP, MusicXML | no |
| [Sheet Music Direct](https://www.sheetmusicdirect.com) | Backing tracks next to sheet music | Paid / PASS | audio (unverified) | no |
| [Jamey Aebersold Jazz](https://www.jazzbooks.com) | Jazz play-along volumes, MP3 and PDF | Paid (unverified) | audio | no |
| [iReal Pro](https://www.irealpro.com) | Accompaniment generated from chord charts | App purchase | not possible (audio export from the app unverified) | no |
| [Moises](https://moises.ai) | Your own songs split into stems | Free tier and subscription (unverified) | audio stems | no |

## 8. Multitrack stems

| Source | What you get | Licence / terms | Into Tonwerk | API / bulk |
|---|---|---|---|---|
| [Cambridge-MT Mixing Secrets library](https://cambridge-mt.com/ms/mtk/) | 450+ multitrack projects as WAV stems | Free for learning; ask the artist for anything else | audio (WAV) | no |
| [ccMixter](https://ccmixter.org) | Stems, a cappellas, remixes | CC per upload (mostly BY or BY-NC); credit required | audio | yes: query API, RSS |
| [MUSDB18 / MUSDB18-HQ](https://sigsep.github.io/datasets/musdb.html) | 150 songs as stems | Academic use; access request | audio (WAV, HQ) | dump (request) |
| [MedleyDB](https://medleydb.weebly.com) | 196 multitracks with annotations | CC BY-NC-SA 4.0; access request | audio (WAV) | dump (request) |
| [MoisesDB](https://github.com/moises-ai/moises-db) | 240 tracks, multi-level stems | CC BY-NC-SA 4.0 | audio | dump |
| [Slakh2100](http://www.slakh.com) | 2,100 synthesized multitracks with aligned MIDI | Licence to confirm on Zenodo (unverified) | audio, MIDI | dump |

## 9. Freely licensed recordings

| Source | What you get | Licence / terms | Into Tonwerk | API / bulk |
|---|---|---|---|---|
| [Free Music Archive](https://freemusicarchive.org) | Independent music to play, download and share | Licence per track (CC, set by the artist) | audio (MP3) | research dump [FMA](https://github.com/mdeff/fma) |
| [Jamendo](https://www.jamendo.com) | ~600k CC tracks | CC per track; downloads can be switched off by the artist | audio | yes: API v3 (key, non-commercial) |
| [Internet Archive – Audio](https://archive.org/details/audio) | A huge audio archive, 78 rpm transfers too | Rights vary per item; many label recordings were removed in 2025 | audio | yes: search and metadata API |
| [Musopen](https://musopen.org) | Public-domain classical recordings | PD; free tier limited | audio | no |
| [Wikimedia Commons – audio](https://commons.wikimedia.org/wiki/Category:Audio_files) | Recordings, often of public-domain works | Free licences only | audio | yes: MediaWiki API |
| [Incompetech](https://incompetech.com) | Royalty-free library music | CC BY 4.0 (unverified) | audio | no |
| [Europeana Music](https://www.europeana.eu/en/collections/topic/62-music) | European archive recordings and scores | Rights per item (unverified) | audio where downloadable | yes: Europeana API (unverified) |
| [Library of Congress National Jukebox](https://www.loc.gov/collections/national-jukebox/) | Historic recordings | Download rights vary (unverified) | audio where allowed | yes: loc.gov API (unverified) |

## 10. Loops and samples

| Source | What you get | Licence / terms | Into Tonwerk | API / bulk |
|---|---|---|---|---|
| [Freesound](https://freesound.org) | 600k+ sounds, loops, field recordings | CC0, CC BY or CC BY-NC per sound; account; API non-commercial only | audio | yes: APIv2 (token; OAuth2 for originals) |
| [Looperman](https://www.looperman.com) | Loops and a cappellas from users | Free account; royalty-free per its terms (unverified) | audio | no |
| [Splice Sounds](https://splice.com/sounds) | A large commercial sample library | Subscription with credits (unverified) | audio | no |
| [Loopcloud / Loopmasters](https://www.loopmasters.com) | Commercial packs | Paid or subscription (unverified) | audio | no |
| [MusicRadar SampleRadar](https://www.musicradar.com/news/tech/free-music-samples-royalty-free-loops-hits-and-multis-to-download-sampleradar) | Free sample packs | Royalty-free, no redistribution (unverified) | audio | no |
| [99Sounds](https://99sounds.org) | Free sample packs | Royalty-free (unverified) | audio | no |
| [Sonniss GDC bundles](https://sonniss.com/gameaudiogdc) | Many GB of sound effects | Royalty-free, commercial use (unverified) | audio | dump (yearly) |
| [Philharmonia sound samples](https://philharmonia.co.uk/audio-sound-samples/) | Notes and phrases of every orchestra instrument (MP3) | Free to download, not to sell as is (terms differ between sources) | audio | no |
| [University of Iowa Musical Instrument Samples](https://theremin.music.uiowa.edu/MIS.html) | Chromatic instrument recordings | Free use (unverified) | audio (WAV, AIFF) | no |

## 11. Instruments, SoundFonts and sample libraries

| Source | What you get | Licence / terms | Into Tonwerk | API / bulk |
|---|---|---|---|---|
| [VSCO 2 Community Edition](https://versilian-studios.com/vsco-community/) | Orchestral samples: SFZ and WAV | CC0 | **built in**: More sounds › Free instruments; SFZ; WAV | dump ([GitHub](https://github.com/sgossner/VSCO-2-CE), branch `SFZ`) |
| [GeneralUser GS](https://schristiancollins.com/generaluser.php) | A compact General MIDI SoundFont | Free, own permissive licence (unverified) | SF2 planned | dump (unverified) |
| [MuseScore_General / FluidR3_GM](https://musescore.org/en/handbook/4/soundfonts-and-sfz-files) | General MIDI SoundFonts (`.sf2`/`.sf3`) | MIT (unverified) | SF2/SF3 | dump |
| [Pianobook](https://www.pianobook.co.uk) | ~1,800 free community instruments (Decent Sampler, Kontakt, SFZ …) | Free account; terms per pack | SFZ; Decent Sampler and Kontakt not possible | no |
| [Sonatina Symphonic Orchestra](https://github.com/peastman/sso) | Orchestral SFZ library | CC Sampling Plus 1.0 (unverified) | SFZ | dump |
| [Virtual Playing Orchestra](https://virtualplaying.com) | Orchestral SFZ from free libraries | Free, mixed sources (unverified) | SFZ | dump |
| [Salamander Grand Piano](https://sfzinstruments.github.io/pianos/salamander) | A sampled grand piano, SFZ | CC BY 3.0 (unverified) | SFZ | dump |
| [SFZ Instruments](https://sfzinstruments.github.io) / [Karoryfer Samples](https://www.karoryfer.com) | Curated free SFZ instruments | CC0, CC BY or Unlicense per instrument, some without a licence | seven **built in**; SFZ | dump ([GitHub](https://github.com/sfzinstruments)) |
| [Musical Artifacts](https://musical-artifacts.com) | A community database of SF2/SFZ files | Licence per file (unverified) | SF2/SFZ | yes: JSON API (unverified) |
| [FreePats](https://freepats.zenvoid.org) | Free instrument samples (SF2/SFZ) | GPL or CC0 per set (unverified) | SF2/SFZ | dump |
| [Splice INSTRUMENT](https://splice.com/instrument/labs-instrument) | Plugin instruments, the former free LABS packs among them | Free account; newer packs need a paid plan | not possible: plugins only, no sample files | no |
| [Decent Samples](https://www.decentsamples.com) | Decent Sampler libraries, free and paid | Per library (unverified) | not possible: `.dspreset` (the WAV files inside work as audio) | no |

## 12. Lyrics with timing

| Source | What you get | Licence / terms | Into Tonwerk | API / bulk |
|---|---|---|---|---|
| [LRCLIB](https://lrclib.net) | Synced LRC and plain lyrics | Free and open; rate limits | LRC | yes: REST API |
| [USDB](https://usdb.animux.de) | UltraStar note and word timing | Free account | UltraStar | no |
| [DALI dataset](https://github.com/gabolsgabs/DALI) | 5,000+ songs with words aligned to notes | Research licence (unverified) | not possible directly: own JSON | dump (request, unverified) |

## 13. Research datasets

| Source | What you get | Licence / terms | Into Tonwerk | API / bulk |
|---|---|---|---|---|
| [Lakh MIDI](https://colinraffel.com/projects/lmd/) | 176k MIDI files | CC BY 4.0 | MIDI | dump |
| [MAESTRO v3.0.0](https://magenta.tensorflow.org/datasets/maestro) | 200+ hours of piano performances, MIDI and WAV aligned | CC BY-NC-SA 4.0 | MIDI, WAV | dump |
| [GiantMIDI-Piano](https://github.com/bytedance/GiantMIDI-Piano) | 10,854 transcribed classical piano pieces | Research, access by form (unverified) | MIDI | dump |
| [PDMX](https://github.com/pnlong/PDMX) | 254k MusicXML files | CC BY; files PD/CC0 | MusicXML | dump |
| [OpenScore corpora](https://github.com/OpenScore) | Lieder, string quartets | CC0 | MSCX, MusicXML | dump |
| [DadaGP](https://github.com/dada-bots/dadaGP) | 26k Guitar Pro songs | Research use, on request (unverified) | GP3–5/GPX | dump (request) |
| [GuitarSet](https://guitarset.weebly.com) | Guitar recordings with annotations | CC BY 4.0 (unverified) | audio | dump |
| [FMA](https://github.com/mdeff/fma) | 106k CC tracks with metadata | Research | audio | dump |
| [NSynth](https://magenta.tensorflow.org/datasets/nsynth) | 305k single instrument notes | CC BY 4.0 (unverified) | audio (WAV) | dump |
| [POP909](https://github.com/music-x-lab/POP909-Dataset) | 909 pop songs as piano MIDI arrangements | Research (unverified) | MIDI | dump |
| [KernScores / Essen Folksong](http://kern.ccarh.org) | Humdrum `**kern` scores | Free for research (unverified) | not possible: Humdrum not planned | dump |
| [When in Rome](https://github.com/MarkGotham/When-in-Rome) | Harmonic analyses with scores | CC BY-SA (unverified) | MusicXML/MSCX where included | dump |

## Gone or changed

- **Spitfire LABS**: moved to Splice INSTRUMENT (above); a few packs were not carried over.
- **mysongbook.com**: now guitar-pro.com/tabs, the same service under the Guitar Pro name.
- **Internet Archive Great 78**: still there, but many label-owned recordings were removed in 2025.
- **Wikifonia**: closed in 2013.
- **openscore.cc**: did not answer during the check – use the OpenScore GitHub and its musescore.com collections.

## Fit for a source plugin

Open licence **and** a documented API or bulk dump – the candidates for `source-*` plugins (master plan, P8):

1. **OpenScore** (GitHub): CC0 MuseScore and MusicXML scores, in formats Tonwerk opens. The Lieder and the
   string quartets are built in (plugin `source-openscore`).
2. **PDMX** (Zenodo): 222k licence-clean MusicXML files; dump only, filter on `no_license_conflict`.
3. **IMSLP**: JSON API; take the MusicXML, MIDI and MuseScore files (most are PDF scans); check public-domain status
   per country.
4. **Wikimedia Commons**: MediaWiki API, free licences only – audio, MIDI, some MusicXML.
5. **LRCLIB**: a keyless REST API for synced lyrics, for karaoke; send an app id and keep to the rate limits.
6. **Mutopia Project**: LilyPond scores, CC0, CC BY or CC BY-SA. 845 pieces are built in (plugin
   `source-mutopia`); not those of several files, nor those Tonwerk does not read right.
7. **The Public Domain Song Anthology** (University of Virginia): CC0 songs with chords as MusicXML. 213 are built in
   (plugin `source-songbook`); the others wait until their writers have been dead for 70 years.
8. **Internet Archive**: a keyless search API; filter strictly on CC/PD licences.
9. **Jamendo API v3**: CC music with download flags; free key, non-commercial only.
10. **Freesound APIv2**: CC0/CC BY samples; non-commercial; show licence and credit per sound.
11. **ccMixter**: CC stems and a cappellas for play-along.
12. **Lakh MIDI**: a CC BY dataset of copyrighted songs – a bulk import for yourself, not a plugin.
13. **VSCO 2 CE** and **SFZ Instruments** (GitHub): sampled instruments. 54 sounds under CC0 or the Unlicense are built in
    (plugin `soundfonts`); not those over 100 MB, nor those that ask for a credit in every song.

**Not for plugins**: Musicnotes, Sheet Music Plus/Direct, Ultimate Guitar, Songsterr, mySongBook, MuseScore.com,
Karaoke Version, USDB – no open API, terms that forbid automated access, or files licensed to one person. Download
from them by hand where the site allows it.
