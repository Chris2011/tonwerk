# Changelog – Play along

The plugin `play-along` (it replaces its placeholder). Its version goes up only when the plugin itself changes: new
features raise the minor version, fixes and translations the patch version.

## [1.1.2] – 2026-12-30 · Tonwerk 0.28.0

### Fixed

- Of a song with several verses the first is shown, not all at once.

## [1.1.1] – 2026-12-30 · Tonwerk 0.25.0

### Fixed

- The second voice of a tab is played along too.

## [1.1.0] – 2026-12-25 · Tonwerk 0.5.0

### Added

- Triplets of tabs come at their time.
- A song from another plugin hears how it went (`playAlong.open({ onResult })`): points, accuracy, and whether the run
  was fair – the first track as written, at full tempo, without the wait mode.

### Changed

- The names of the strings in your language: German shows H, not B; ♯ and ♭ instead of # and b.
- No tile of its own on the home page: it opened the song library, which has a tile. Every song offers "Play along" there.

## [1.0.0] – 2026-12-08 · Tonwerk 0.4.0

### Added

- The play-along engine (ADR-005): a song's track as targets in song time – notes, chords (notes that start
  together), drum hits by the General MIDI drum map –, judged against what is played: a hit with how early or late,
  a wrong note, a miss, an extra note; hit windows easy ±200 ms, medium ±120 ms, hard ±70 ms at any tempo; chords as
  played chords or note by note. A run's summary: points with a streak bonus, accuracy, stars per section, the bars
  with the most mistakes and the timing of every hit.
- Play along with a song from the library ("Play along"): pick a track, the input and the difficulty; the notes
  fall towards the hit line and turn green (hit), yellow (wrong) or grey (missed); the input's own keys or pads below.
  The other tracks play as the backing (alphaTab's SoundFont synth), each heard or muted; the notes follow it.
  Or the score of the played track, with a cursor that follows the backing; the chosen view is kept. Guitar and bass
  get the note highway instead of falling notes: one lane per string, tilted away, each note with its fret – as the
  tab writes it, else placed in open position – or the tab, scrolling from right to left towards a line.
  Practice tools, kept per song: the tempo of a run, 25–100 % (the backing slows down, its pitch stays; hit windows
  feel the same); a loop over bars – the backing comes round again, each pass is judged on its own; a bar of
  count-in and the metronome click (with the backing); the wait mode – the song stands at each note until it is
  played (on the page clock, without the backing; a note the microphone reports late still counts as played at
  it); "wait mode" in the glossary.
  A run ends with points, stars, hits, wrong notes, misses, the longest streak and the bars to practise.
- The service `playAlong`: instrument adapters register with it (and may let a note count in any octave on some
  difficulties); an adapter may bring controls to play on (a screen
  keyboard, pads), shown by the view.
- An icon of its own, on the plugins page and in the plugin portal.
- As you play, over every view (the score too): the last note judged – dead on, how many ms early or late, a wrong
  note or missed.
- After a run: a timing chart (how early or late the hits were, in steps of 20 ms, and on average) and "Practise bar
  … slower" – it loops the bar with the most mistakes and the next, 25 % slower. Glossary: timing.
- Levels of your part, made from the song itself: 1 one note a bar, 2 the melody, 3 power chords, 4 chords of
  three notes, 5 as written – kept for each song; a run of 90 % or more offers the next level. Glossary: level.
- Drum lanes for drum parts: a lane per drum (kick, snare, hi-hat, tom, cymbal); the service names the drums and
  their General MIDI notes (`drums`, `drumOf`) for drum adapters.
- Singing: a track with words (or a voice sound) is sung – the voice lane. Its view, and that of wind and string
  parts: the melody as bars moving to a line on the left, the pitch sung or played as a line of dots over them (in
  the melody's octave), the words below with what is sung so far marked. Adapters may trace their pitch for that line
  (`start(report, { trace })`); the service builds adapters for one voice by microphone and for MIDI instruments
  (`microphone`, `midi`).
- The band mode: add players – each their track, their input and its source (a microphone input, a MIDI device),
  their lane and their score – on one song clock and one backing; the wait mode waits for the next note of anyone.
  Two singers with a microphone each sing a duet. Adapters say what they listen to (`input`) and honour the source
  chosen (`start(report, { trace, source })`). Glossary: band mode.
- Songs from other plugins (`playAlong.open`): a lesson's song plays along without being in the library, scored
  from its project, in the wait mode at first, "Back" to where it came from.
- Rough drum hits (by microphone): a tom counts as a snare, a hi-hat as a cymbal; adapters can let any drum count at
  a difficulty (`anyDrumOn`), only the timing.
