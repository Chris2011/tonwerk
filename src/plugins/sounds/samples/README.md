# Instrument samples

One MP3 per note, named by MIDI number (`40.mp3` = E2), in a folder per sample set:

| Folder   | Plays (service `sounds`) | Used by the tuner for           | Source instrument     |
| -------- | ------------------------ | ------------------------------- | --------------------- |
| `piano/` | `piano`                  | –                               | acoustic_grand_piano  |
| `steel/` | `guitar`                 | guitar with 6, 7 and 12 strings | acoustic_guitar_steel |
| `nylon/` | `ukulele`                | ukulele                         | acoustic_guitar_nylon |
| `bass/`  | `bass`                   | bass with 4 and 5 strings       | electric_bass_finger  |
| `banjo/` | `banjo`                  | banjo with 4 and 5 strings      | banjo                 |

**Source and licence:** the FluidR3_GM SoundFont by Frank Wen, rendered to one file per note by the
[midi-js-soundfonts](https://github.com/gleitz/midi-js-soundfonts) project
(<https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/>), released under the
[Creative Commons Attribution 3.0](https://creativecommons.org/licenses/by/3.0/) licence. Credited in `NOTICE` and
`docs/wiki/credits-and-legal.md`.

**Do not edit by hand.** `node scripts/fetch-sound-samples.mjs` fetches them again. The string recordings are a few
cents off their notes; `OFFSETS` in `../sampleSets.ts` corrects that, and `test/e2e/soundSamples.spec.ts` fails when
the table no longer matches the files.
