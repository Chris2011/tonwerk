# Changelog – Learn an instrument

The plugin `learn-path`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.2.0] – 2026-12-25 · Tonwerk 0.5.0

### Added

- The unit to play next stands on top of the learning page, in one big card, and on the home page.
- New notes are shown before they are asked (`meet-notes`): on the staff, by name, on the keys and to hear.
- Help after a wrong note: first whether the right one is higher or lower, after a second miss its name and its key.
- “Back to the path” while a unit is played – in lessons, training, levels and the workout.
- Other plugins can count practice for the day's goal and give points (`practised`) – the note trainer does.
- A unit may end with a drum groove (`groove`: where kick, snare and hi-hat fall in a bar, how many bars, the tempo)
  to play along in play-along on drum lanes.
- Notes and songs that count in any octave (`anyOctave`, for singing); a song sung that way plays along on a voice
  track. A rhythm exercise may name its task (`prompt`).
- Skill paths: an instrument's skills as several paths side by side (`paths` in its curriculum). Each level can be
  practised as often as you like, some with a little song, and has a check: 90 % right at the first try opens the
  next level. My progress lists them too. The glossary explains “Skill path”.
- The daily workout, for guitar or piano: a warm-up, something new from today's skill path – another one each day –,
  the notes that went wrong before, and a little song. The glossary explains it.
- The learning framework keeps how the exercises of each skill went, and the time on each instrument, for overviews
  (`stats().instruments`).
- The weekly challenge, for guitar or piano: a song made new every Monday, to play along with, and a score to beat –
  the best of the last week played, 1500 at first. Only the melody as written counts, at full tempo and without
  waiting for each note. The glossary explains it.
- Exercises for lessons (`lesson`: a short text) and guitar chords (`play-chords`: one after the other, each with its
  diagram; the microphone waits for the right one, and a chord may be skipped). A song of chords plays along too.
- Rhythm exercises may listen to the real instrument (`microphone`): every strum or hit is a tap.

### Changed

- Chords in your language: German shows Hm, not Bm – B flat stays B♭, so that nobody mixes them up.
- In simple mode the weekly challenge, the training and the skill paths wait behind "More"; the written paths come first.
- A song in the training counts every note, not only its first one, so one slip no longer decides it.
- The hint on a missing plugin says where to switch it on: in the settings.

## [1.1.0] – 2026-12-08 · Tonwerk 0.4.0

### Added

- A unit that ends with a song offers it once more in play-along: the melody to play and a backing of chords made
  for it (I, IV and V of its key, a chord a bar), the song waiting for each note at first; "Back" leads to the unit.

### Changed

- An icon of its own, on the plugins page and in the plugin portal.

## [1.0.1] – 2026-12-02 · Tonwerk 0.3.0

### Added

- Answers in the FAQ (how the lessons work, how to play the notes).

## [1.0.0] – 2026-11-29 · Tonwerk 0.1.0

### Added

- Short lessons with your real instrument: points, a daily streak, and what you got wrong comes back.
- Exercise types: choice, recognise a note, play a note (microphone, MIDI, screen keyboard), listen, rhythm.
- Points, a daily streak, mistakes come back later; paths come from other plugins.
- `learnPath.registerCurriculum` for packages: an instrument's curriculum as data – skills (read notes, play notes,
  hear direction, intervals, chords and progressions, rhythm, scales, sight-reading) with levels from beginner to
  advanced – the base of generated training units.
- Exercise generators: a level of a skill and a seed in, an exercise out – notes to read and to play (on a guitar a
  string and a fret in reach), higher or lower, intervals, chords with inversions, progressions in any key, one-bar
  rhythms, scales up and down. A generated unit (eight exercises) is the same for the same seed.
- Melodies of our own for sight-reading: in a major key and a range, starting on the tonic, third or fifth, mostly by
  step, every leap bigger than a third answered by a step back, ending on the tonic by step.
- **Training**, endless and adapting: for every instrument with a curriculum, each skill with its level; a unit of
  eight generated exercises, about a third on your weak items; 90 % right at the first try moves up a level, below
  60 % back one. Training counts for points and the streak.
- Glossary: interval, scale, seventh chord, chord progression, sight-reading.
