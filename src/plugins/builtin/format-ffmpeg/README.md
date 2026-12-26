# More audio files

Opens recordings the browser cannot, and the sound of videos: drop the file on a song in the studio, or choose it with
**Add an audio file**.

- **Audio:** AIFF, WMA, AC-3, AMR (voice memos), Apple Lossless, WavPack, Monkey's Audio, True Audio, MP2, CAF, AU, W64.
- **Video:** the sound of MP4, MOV, MKV, WebM, AVI, WMV, MPEG, VOB, TS, FLV and 3GP.
- The browser is asked first; only what it refuses is read here. More than two channels (surround) become stereo.

Nothing is sent anywhere: the file is read on your device, by a decoder that is loaded when it is needed.

**Not opened:** files with copy protection, and AAC sound where the browser does not know the file around it (AVI,
FLV) – browsers have AAC, so the decoder comes without it.

The decoder is [FFmpeg](https://ffmpeg.org), built with [libav.js](https://github.com/Yahweasel/libav.js) from its LGPL
parts only, by `scripts/build-audio-decoder.sh` (needs Docker): see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
Other plugins add readers of their own with `services.get('audio').files.register`.
