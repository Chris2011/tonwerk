# Scripts and music ideas

## Music ideas

![Five kinds of ideas, their settings, and the one just made](../../../../docs/screenshots/music-ideas.png)

Open **Music ideas** on the home page (in simple mode behind **More**), choose what it shall be, and press **Make something up**. It
goes into the open song and plays with it.

| Idea                 | Is                                                                                          |
| -------------------- | ------------------------------------------------------------------------------------------- |
| Chords               | a row of chords in the key, written into the chord row of the song too, so the band follows |
| Tune                 | a tune by chance; where a chord begins it takes one of its notes                            |
| Chords, note by note | an arpeggio: up, down, both or by chance                                                    |
| Beat                 | drums by chance, with a change in every fourth bar                                          |
| Scale to practise    | all notes of a key, up and down                                                             |

**Another one** takes the place of the one before, **Keep it** leaves it and goes on, **Take it back** removes it. A tune and an
arpeggio follow the chords of the song; without any they use four common ones of the key. Pro mode asks for sound and length too, and
**Show the script** opens the idea as a script to change.

## Scripts

![A script, what it printed, and what scripts can do](../../../../docs/screenshots/scripting.png)

A few lines of JavaScript write notes into your song, or change many at once.

```js
tw.tempo(100);
tw.pattern('drums: kick hihat snare hihat', { bars: 4 });
tw.play();
```

Open **Scripts** on the home page in pro mode, or by its name in the command palette (`Ctrl+K`). **Run the script** works on the
open song (`Ctrl+Enter` does the same). The script runs through first; then all it did goes into the song in one step, and one
**Undo** takes it back. When something in it is wrong, the song stays as it was and the line is told.

## What `tw` can do

| Written                                 | Does                                                                                                                                                            |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tw.tempo(120)`                         | sets the tempo                                                                                                                                                  |
| `tw.pattern(text, { bar: 1, bars: 4 })` | writes lines as in [Music from text](../live-coding/README.md); without `bars` to the end of the song                                                           |
| `tw.addTrack('Low', 'bass')`            | a new track; sounds are `drums`, `bass`, `piano`, `guitar`, `synth`, `organ`, `strings`, `flute`, `trumpet`, or a General MIDI number from 1 to 128             |
| `tw.track('Low')`, `tw.tracks`          | a track by its name, all tracks                                                                                                                                 |
| `tw.song`                               | `title`, `tempo`, `bars`, `beatsPerBar`                                                                                                                         |
| `tw.key('Am')`                          | sets the key of the song                                                                                                                                        |
| `tw.scale('Am')`                        | all notes of a key, as numbers from low to high                                                                                                                 |
| `tw.chordOf('Am', 1)`                   | the chord on a step of the key, 1 to 7: `name` and `notes`                                                                                                      |
| `tw.chords('Am', 8)`                    | the chords of the song in its first 8 bars, or four common ones of the key: a list of `start`, `length`, `name`, `notes`                                        |
| `tw.writeChords(list)`                  | writes such a list into the chord row                                                                                                                           |
| `tw.pick(list)`                         | one of a list, by chance                                                                                                                                        |
| `tw.play()`                             | plays the song from the start when the script is done                                                                                                           |
| `tw.print(…)`, `console.log(…)`         | writes below the script                                                                                                                                         |
| `tw.run(command, params)`               | any command that changes the song, with the names and parameters of the [remote control](../remote-api/README.md); what it returns can be used in a later `run` |

A track has

- `add({ start, length, note, velocity })`, one note or several. Times are in beats (quarters) and begin at 0, the length is 1 when
  not given, the velocity 100. A note is `c`, `f#`, `bb`, `c'` (an octave higher), `c,` (lower), a number, or a drum such as `kick`;
  a list of them is a chord,
- `notes`, a list to read, and `change((note) => …)`: what comes back takes the place of the note, nothing takes it away,
- `set({ volumeDb, pan, mute, solo, name })`.

```js
// everything an octave higher, without the quiet notes
tw.track('Piano').change((n) => n.velocity > 40 && { ...n, note: n.note + 12 });
```

Tracks written with `pattern` can be reached in the next run. Tabs and recordings have no `notes`.

## What scripts cannot do

They reach neither the network nor the files, songs and settings Tonwerk keeps, and only run commands that change the open song. So
a script from somebody else can at worst spoil that song, and one undo mends it. After five seconds a script is stopped.
How: [ADR-008](../../../../docs/adr/008-scripts-in-a-sandbox.md).
