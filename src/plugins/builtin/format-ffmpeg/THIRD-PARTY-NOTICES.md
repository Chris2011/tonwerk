# Third-party notices – more audio files

`decoder/decoder.wasm` and `decoder/decoder.js` are built from these works by `scripts/build-audio-decoder.sh`, which
names the exact versions and parts:

| Work                     | Used for                       | Licence                      | Source                                          |
| ------------------------ | ------------------------------ | ---------------------------- | ----------------------------------------------- |
| FFmpeg 9.0.2             | reading and decoding the sound | GNU LGPL 2.1 or later        | https://ffmpeg.org/releases/ffmpeg-9.0.2.tar.xz |
| libav.js 6.11.9.0.2      | FFmpeg's functions in JS       | ISC-like (patches: LGPL 2.1) | https://github.com/Yahweasel/libav.js           |
| emfiberthreads 1.3       | stands in for threads          | ISC-like                     | https://github.com/Yahweasel/emfiberthreads     |
| Emscripten 7.0.5 runtime | the frame around it            | MIT / University of Illinois | https://github.com/emscripten-core/emscripten   |

The build has none of FFmpeg's GPL or non-free parts. libav.js brings small changes to FFmpeg, in its folder `patches/`.
The full licence texts stand at the top of `decoder.js`.

Both files are kept apart from the app's own code and loaded when they are needed: whoever wants another version of
FFmpeg changes the script, runs it and puts the two new files in their place.
