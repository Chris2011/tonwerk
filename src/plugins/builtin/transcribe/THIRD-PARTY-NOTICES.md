# Third-party notices – notes from a recording

| Work                                         | Used for                                          | Licence    | Source                                    |
| -------------------------------------------- | ------------------------------------------------- | ---------- | ----------------------------------------- |
| Basic Pitch 1.0.1, Copyright 2022 Spotify AB | the model that hears the notes, `model/`          | Apache-2.0 | https://github.com/spotify/basic-pitch-ts |
| TensorFlow.js 4.22.0, Copyright Google LLC   | computes the model (core, converter, WebAssembly) | Apache-2.0 | https://github.com/tensorflow/tfjs        |

`model/model.json` and `model/weights.bin` (there `group1-shard1of1.bin`) are the files of the npm package
`@spotify/basic-pitch`, unchanged but for that name; its licence is `model/LICENSE`. How notes are made of what the model says
(`notes.ts`) follows its `note_creation`, written anew and changed: no beginnings guessed from the loudness, and overtones
left out.

The model was made for the paper: R. M. Bittner, J. J. Bosch, D. Rubinstein, G. Meseguer-Brocal, S. Ewert, “A Lightweight
Instrument-Agnostic Model for Polyphonic Note Transcription and Multipitch Estimation”, ICASSP 2022.
