#!/bin/sh
# Builds the decoder of the plugin format-ffmpeg: FFmpeg's readers for sound the browser cannot play, as WebAssembly.
# Only sound, no pictures, nothing that writes, no GPL parts and no AAC (browsers have it): LGPL 2.1, see the plugin's
# THIRD-PARTY-NOTICES.md. Made in a container that is thrown away; needs Docker, about 10 minutes and 3 GB.
# Usage: sh scripts/build-audio-decoder.sh
set -eu
EMSDK=emscripten/emsdk:7.0.5
LIBAVJS=v6.11.9.0.2 # https://github.com/Yahweasel/libav.js – builds FFmpeg 9.0.2 and gives it functions for JavaScript
LIBAVJS_COMMIT=2baa971a01bdea4545c1c7e4d42855a33d5b8cc2
FFMPEG=9.0.2
FFMPEG_SHA256=8c3850283eb25fa026482078a04051e0be17347b09ef81a0849bec15a96e002e
OUT=src/plugins/builtin/format-ffmpeg/decoder
export MSYS_NO_PATHCONV=1 # Git Bash on Windows: leave the paths in the container alone
cd "$(dirname "$0")/.."

PARTS=avformat,avcodec
for d in aiff asf amr ac3 mp4 matroska avi caf au w64 wv ape mpegps mpegts flv tta mp3 ogg flac; do PARTS="$PARTS,demuxer-$d"; done
for d in wmav1 wmav2 wmapro wmalossless wmavoice ac3 amrnb amrwb alac wavpack ape tta mp1 mp2 mp3 flac vorbis opus \
  adpcm_ms adpcm_ima_wav adpcm_ima_qt pcm_alaw pcm_mulaw pcm_u8 pcm_s8 pcm_s16le pcm_s16be pcm_s24le pcm_s24be \
  pcm_s32le pcm_s32be pcm_f32le pcm_f32be pcm_f64le pcm_f64be pcm_dvd pcm_bluray; do PARTS="$PARTS,decoder-$d"; done
for d in ac3 mpegaudio flac opus vorbis; do PARTS="$PARTS,parser-$d"; done

BOX=$(docker create -e PARTS="$PARTS" -e LIBAVJS="$LIBAVJS" -e COMMIT="$LIBAVJS_COMMIT" -e FFMPEG="$FFMPEG" \
  -e SHA="$FFMPEG_SHA256" "$EMSDK" bash -euc '
    apt-get update -qq && apt-get install -y -qq pkg-config xz-utils m4 >/dev/null
    git clone -q --depth 1 --branch "$LIBAVJS" https://github.com/Yahweasel/libav.js /build && cd /build
    test "$(git rev-parse HEAD)" = "$COMMIT"
    mkdir -p build && curl -sSf "https://ffmpeg.org/releases/ffmpeg-$FFMPEG.tar.xz" -o "build/ffmpeg-$FFMPEG.tar.xz"
    echo "$SHA  build/ffmpeg-$FFMPEG.tar.xz" | sha256sum -c
    (cd configs && node mkconfig.js tonwerk "[\"$(echo "$PARTS" | sed "s/,/\",\"/g")\"]")
    export MAKEFLAGS="-j$(($(nproc) / 2 + 1))"
    make "dist/libav-${LIBAVJS#v}-tonwerk.wasm.mjs"
    mkdir /out && cp dist/libav-*-tonwerk.wasm.mjs /out/decoder.js && cp dist/libav-*-tonwerk.wasm.wasm /out/decoder.wasm
    grep -E "^#define (CONFIG_(GPL|NONFREE|VERSION3)|FFMPEG_LICENSE)" "build/ffmpeg-$FFMPEG/build-base-tonwerk/config.h"
  ')
trap 'docker rm -f "$BOX" >/dev/null' EXIT
docker start -a "$BOX"
mkdir -p "$OUT"
docker cp "$BOX:/out/." "$OUT"
ls -l "$OUT"
