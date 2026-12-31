# Live coding

![Patterns as text, and every line as a picture beside it](../../../../docs/screenshots/live-coding.png)

Music from short lines of text. It plays while you write; a change is heard without a stop.

```
tempo: 100
drums: kick hihat snare hihat
bass: c c g g
```

Open **Music from text** on the home page and press **Play**. A mistake is told by its line, and the music goes on as before
until it is mended. **Into the studio** writes the lines as tracks with notes, in a new song or to the end of the open one – in
pro mode as many bars as you like.

With a song open, switch on **Together with …**: song and patterns start and stop as one, and begin again together. The song
sets the tempo and the bars.

## The lines

A line begins with what plays – `drums`, `bass`, `piano`, `guitar`, `synth`, `organ`, `strings`, `flute`, `trumpet` – and a
colon. The same one may be there several times. `tempo: 120` sets the tempo, `// …` is a remark.

The steps behind it share **one bar** evenly, however many they are.

| Written          | Is                                                                                                                   |
| ---------------- | -------------------------------------------------------------------------------------------------------------------- |
| `kick` `snare` … | a drum, with the names of [TonScript](../format-tonscript/README.md); `#81` any other                                |
| `c` `f#'` `bb,`  | a note, `'` an octave higher, `,` one lower; a plain `c` is low on a bass, low-middle on a guitar, the middle C else |
| `"Am7"` `"C/G"`  | a chord; a bass plays its lowest note                                                                                |
| `r`              | a rest                                                                                                               |
| `_`              | the step before goes on                                                                                              |
| `[a b]`          | two (or more) in one step                                                                                            |
| `(c e g)`        | together                                                                                                             |
| `\|`             | the next bar; after the last one it begins again                                                                     |
| `<a b>`          | another one each time round                                                                                          |
| `a*3`            | three times in its step                                                                                              |
| `kick(3,8)`      | three hits spread evenly over eight places                                                                           |

While you type, a list offers what fits and says what it means: Tab takes the first, the arrow keys and Enter another, Escape
closes it, Ctrl+Space shows all. On a phone, tap one.

## Changing a whole line

Behind the steps, one after the other: `.fast 2`, `.slow 2`, `.reverse`, `.up 12`, `.down 12` (semitones), `.volume 60`
(percent), and `.every 4 reverse` – any of them in every fourth bar only.

```
piano: c' e' g' e' .up 12 .every 4 fast 2
```

## For agents and scripts

`live-coding.play` (`withSong` for the open song) and `live-coding.stop` play a text, `live-coding.add` writes it into the open song as one undo step.

The idea of patterns that share a cycle comes from live-coding tools such as TidalCycles; the language and the code are our own.
