# Note helpers

For instrument tracks: they change the notes on their way to the instrument, never the ones you played.

- In the studio tap 🎹 on an instrument track and switch them on over the keys:
  - **No wrong notes**: every key plays a note that fits the key of the song – or just five of them, or the chord that
    sounds right now.
  - **Chords from one key**: press one key, hear a whole chord.
  - **Arpeggiator**: hold a chord, and its notes play one after the other, in time with the song.
- They work while you play, when the song plays, and in what you export. Switch one off, and all is as before.
- In pro mode there is a row of them, up to eight in any order, each with all its settings: order, speed, octaves, kinds of
  chords, sevenths, notes one after the other.

Musicians call them MIDI effects. Each is a pure function from notes to notes (`effects.ts`), registered with the service
`noteEffects`; another plugin can bring its own.
