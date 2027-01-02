# Split a song

![The page that splits a song, before its model is loaded](../../../../docs/screenshots/stem-split.png)

You want to sing to a song without its singer, practise with the band but without the bass, or hear what the drums play? In the
studio press **＋ Split a song**, or tap a recording and **Split into instruments**.

1. The first time, press **Load the model** (79 MB). It stays on your device, and everything works without internet afterwards.
2. Choose an audio file, or a recording of your song. A file goes into a new song when the open one has something in it.
3. Choose **Four tracks** – vocals, drums, bass, other instruments – or **Vocals and music** for karaoke, and press **Split**.

The new tracks stand where the recording stood, and the recording is muted. Undo takes all of it back. **Mix in the studio** makes one
quieter or plays it alone; **Notes** writes down what a track plays, see
[notes from a recording](../transcribe/README.md).

Pro mode: choose which instruments get a track of their own, and whether the rest stays together on one more.

## What to expect

- A little of the other instruments stays audible on every track, cymbals and reverb most of all.
- Guitars, keys, strings and wind are all in **Other instruments**; the model cannot tell them apart.
- Low notes of a guitar or a piano often end up on the **Bass** track, mostly where the bass plays along.
- A song of four minutes takes about two minutes on a computer with 16 threads, longer on a small one, and much longer on a phone. It needs up to
  1.5 GB of memory while it works.
- Four tracks of a song of four minutes take about 340 MB on the disk.
- Your song stays on your computer. Only the model comes from huggingface.co, which sees your internet address then.

## How it works

The model is [Spleeter](https://github.com/deezer/spleeter) by Deezer, as four ONNX files, on ONNX Runtime as WebAssembly. Its licence, and why
it is not Demucs: [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md). `split.worker.ts` turns the sound into spectra, up to four
`net.worker.ts` say how loud each instrument is in them, and `split.ts` turns the mix down by the share of each, so that
the tracks together are the song again. Files and checksums: `files.ts`.

Commands: `stem-split.split`, `stem-split.open`.
