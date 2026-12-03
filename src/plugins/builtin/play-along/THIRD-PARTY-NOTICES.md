# Third-party notices – play along

Play along plays the backing of a song with these works. None of them is changed.

| Work                                   | Used for                          | Licence                    | Source                                           |
| -------------------------------------- | --------------------------------- | -------------------------- | ------------------------------------------------ |
| alphaTab (`@coderline/alphatab` 1.9.0) | reading the song, playing it back | Mozilla Public License 2.0 | https://github.com/CoderLine/alphaTab            |
| Bravura music font                     | the music symbols                 | SIL Open Font License 1.1  | https://github.com/steinbergmedia/bravura        |
| SONiVOX SoundFont                      | the instrument sounds             | Apache License 2.0         | bundled with alphaTab (`dist/soundfont/LICENSE`) |

alphaTab is used as an unmodified npm package (ADR-004); its source is available at the address above. The font
and the SoundFont are copied from alphaTab's package into the build by `@coderline/alphatab-vite`.
