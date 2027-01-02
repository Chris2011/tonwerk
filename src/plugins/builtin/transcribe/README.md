# Notes from a recording

![A recording, what plays in it, and the notes written from it](../../../../docs/screenshots/transcribe.png)

You have a recording and want to play it? In the studio press **＋ Notes from a recording**, or tap a recording and **🎼 Write its
notes**.

1. Choose an audio file, or a recording of your song. A file goes into a new song when the open one has something in it.
2. Say what plays: guitar, bass, ukulele, piano, or a voice, a flute or a violin – one note at a time.
3. Press **Write the notes**. That takes about a third of the length of the recording; you can stop it.

Guitar, bass and ukulele get a tab, the others notes, on a track of their own. Listen to the recording, the notes or both, then
**Correct the notes**. **Write them anew** takes the place of what was written, also what you corrected; undo brings it back.

## What to expect

- It is a draft. In our own short test pieces, played with recorded instruments, about nine in ten of the notes written were right;
  of a single line nearly all notes were found, of full chords about three in four. Overtones are written as notes now and then,
  mostly an octave higher.
- One instrument alone works best, a whole band badly: [split the song](../stem-split/README.md) first. Drums have no notes to find.
- From a split song expect less: in our test piece with drums and bass, about nine in ten notes of a picked guitar were found, half of
  its full chords, and a quarter of a riff on the low strings, which the bass track had taken. Half of the notes written were right.
- The tempo follows the recording when nothing else is in the song. It may be heard half or twice as fast.
- Triplets, bends and slides are not written; notes stand on sixteenths, in pro mode also as they were played.
- The recording stays on your computer: the model runs in the browser, offline too.

Pro mode: how much it hears (more finds quiet notes, and more wrong ones), the shortest note, notes on sixteenths, and whether the
tempo follows the recording. When you change them, the recording is not heard again: the notes are there at once.

## How it works

A worker hears the recording with the model [Basic Pitch](https://github.com/spotify/basic-pitch-ts) (Spotify, Apache-2.0) on TensorFlow.js as
WebAssembly: pieces of two seconds that overlap (`pieces.ts`, `hear.worker.ts`). `notes.ts` makes notes of what it says, `write.ts` a
clip of whole bars. The tempo comes from `audio-tools.smartTempo`, the tab from `notation-editor.fromNotes`.

Commands: `transcribe.clip`, `transcribe.open`.
