# TonScript

Tonwerk's own way to write music as text. It needs only notes:

```
c4 d e f | g2 g
```

Type it in **Tabs and notes › As text**, with the sheet beside it; drop a `.tonscript` file on the song library, or paste the
text there. **Save as …** writes it too.

While you type, settings and drums are offered from their second letter on (a single one is a note); Tab takes the first,
Ctrl+Space shows all.

## The notes

| Written                   | Is                                                                                 |
| ------------------------- | ---------------------------------------------------------------------------------- |
| `c d e f g a b`           | the notes from middle C up (`b` is the German H)                                   |
| `c'` `c''` / `c,` `c,,`   | one, two octaves higher / lower                                                    |
| `f#` `eb` `bb`            | F sharp, E flat, B flat – always written, whatever the key                         |
| `c4` `c2` `c1` `c8` `c16` | a quarter, a half, a whole, an eighth, a sixteenth; it counts until another number |
| `c4.`                     | dotted                                                                             |
| `c8t d e`                 | a triplet; `t5` five in the time of four, `t7:8` seven in the time of eight        |
| `r` / `R`                 | a rest, as long as a note / to the end of the bar                                  |
| `(c e g)2`                | a chord                                                                            |
| `c4~ c`                   | held on                                                                            |
| `c4*` / `c4_`             | short / bound to the next                                                          |
| `!p` `!mf` `!ff`          | from here on so loud                                                               |
| `"Am"`                    | a chord symbol                                                                     |
| `\|`                      | the end of a bar; may be left out                                                  |
| `// …`                    | a remark                                                                           |

## Tabs and drums

- **Tabs:** `6/3:8` is string 6, fret 3, an eighth. The number of the length stands behind a colon, as a fret is a number too;
  behind a chord it needs none: `(6/0 5/2)2`. Behind the fret: `h` hammer-on, `p` pull-off, `s` slide, `v` vibrato, `m` palm
  mute, `l` let ring, `n` harmonic, `b2` a bend by two semitones; `6/x` is a dead note.
- **Drums:** `kick snare rim clap hihat pedal open lowtom midtom hightom floortom crash ride bell splash china cowbell
  tambourine shaker`; any other by its General MIDI number, `#81:4`. Together: `(kick hihat)8`.

## Lines of their own

| Line                                | Says                                                                                           |
| ----------------------------------- | ---------------------------------------------------------------------------------------------- |
| `title:` `by:`                      | the name of the song, and who made it                                                          |
| `tempo: 120` `time: 3/4` `key: F#m` | how it goes; later in the music `tempo=90`, `time=4/4`, `key=C`                                |
| `words: Hal-le-lu-ja`               | the words of the line above, a line for each verse; `_` leaves a note out, `~` joins two words |
| `right:` `left:`                    | the hands of a piano                                                                           |
| `first:` `second:`                  | two voices of a tab                                                                            |
| `part: Bass`                        | begins a part; notes, frets and drums each need one of their own                               |
| `sound: 34`                         | its General MIDI sound, 1 to 128                                                               |
| `tab: bass` `capo: 2`               | its strings: `guitar`, `bass`, `ukulele`, or from the lowest up `tab: D2 A2 D3 G3 B3 E4`       |

Repeats are written out. Plucked notes, effects and recordings are not in the text.
