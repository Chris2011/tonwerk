# Tune and chords

![Words of a song, the button that writes a tune for them, and chords found for a tune](../../../../docs/screenshots/songwriting.png)

You have a tune and need chords, or words and need a tune. In the studio press **＋ Words and tune**.

## A tune for your words

- Type the words: a line for each line of the song, an empty line between verse and chorus. Press **Write a tune**, listen, and take
  **Another tune** as often as you like.
- The tune follows the chords of the song and its parts: verses go to the verses, a chorus that comes back is sung the same again. A
  song without chords gets some, with a piano that plays them, one without parts gets them too.
- It is notes on a track of the song, with the words under them. Change the chords, and the tune changes with them; notes you changed
  by hand stay.
- A word split in the wrong place takes a hyphen where you want it: `E-le-fant`. `Chorus:` or `[Chorus]` above some lines says where
  they belong.

## Chords for your tune

- Play a tune with an instrument or draw it, then press **Find chords** here, or **🪄 Find chords for the tune** under **＋ Chords** in
  the studio. **Other chords** gives others. Band and loops play along; beside a tune alone a piano plays the chords.
- Pro mode: a chord for half a bar, a bar or two, and sevenths.
- A recording of a voice or a guitar has no notes yet, so there is nothing to find chords for.

The AI assistant uses both: “Find chords for my tune”, “A tune for these words: …”. The music itself is worked out with rules
(`harmony.ts`, `places.ts`, `tune.ts`), without a model: in a moment, and the same every time for the same words and take.

Commands: `songwriting.chords`, `songwriting.tune`, `songwriting.follow`.
