# ADR-007: Studio audio – a song clock, clips in chunks, one graph for playing and exporting

- **Status:** accepted
- **Date:** 2026-12-10

## Context

Phase 6 (MASTERPLAN 7.6) records, arranges, mixes and exports songs of several tracks – in the browser, on an iPad too.
What there is: the project model (tracks with clips, sends, inserts), one `AudioContext` with a master bus, a
transport that runs freely from beat 0 at one tempo (the metronome), a recorder worklet that stamps each block with
its sample frame, and a measured round trip speaker → microphone (`input.latency`). What is missing: a position in
the song, a place for audio, and something that plays a project.

Audio is big: a mono track of 48 kHz float samples is 11.5 MB a minute, so an hour of recordings is about 700 MB.

## Decision

### The clock

1. **A song has its own clock, `SongTransport`**, next to the free-running `Transport`: play from anywhere, seek, loop
   range, stop. Its position is in **seconds of the song**, run by the audio clock; ticks and bars come from the tempo
   and meter map (`timelineOf`, which moves from `play-along` into `project/`). The metronome plugin keeps its own
   transport – practising at a tempo is no place in a song – and starting one stops the other.
2. **Everything is scheduled ahead on the audio clock**, never played "now" from a timer: clips a few seconds, notes
   100 ms. Seeking, or an edit under the playhead, drops what is scheduled and schedules anew.

### The sound

3. **Native Web Audio nodes, no mixing worklet and no Tone.js.** Clips are `AudioBufferSourceNode`s, faders gains.
   Worklets only where the browser has no node for it (gate, some effects). Tone.js was planned; with a clock of our
   own it would bring a second one, and a context of its own.
4. **Clips play in chunks of 5 seconds** read from the store, two ahead – not decoded whole. Measured in Chrome: chunks
   are bit for bit the same as the whole file **if** every start lies on a sample frame and the file has the
   context's sample rate; otherwise each seam clicks. Hence two rules: **starts are rounded to the sample**, and **a
   source with another rate is resampled once, as a whole**, before it plays.
5. **A track is a chain:** clips or instrument → inserts → fader → pan → its bus (the master, at first), with sends
   before or after the fader. The chain is built from the project and follows it: the code compares the project with
   what it built, so undo, remote control and the AI assistant need nothing of their own.
6. **The same code builds the chain for playing and for exporting.** It takes a `BaseAudioContext`; export hands it an
   `OfflineAudioContext`. Effects and instruments must therefore never reach for the app's context themselves. What
   you hear is what the file holds.

### The store

7. **Audio lives in OPFS, one file a source** (`sourceId`), written by **one worker** through a sync access handle:
   older Safari can write OPFS no other way. Files are WAV with 32-bit float samples at the rate they were recorded
   with – nothing is lost, and any program opens them. Next to each lie its waveform peaks, worked out once.
8. **A recording is written while it runs**, about once a second: a crash costs that second, not the take. A file whose
   header was never finished is read by its length.
9. **Editing never touches audio.** Clips only point into sources, so undo stays a snapshot of the project's JSON. A
   source no project points to is deleted at an app start once it is a week old – a crashed recording, or one
   running in another tab, is in no saved project yet.
10. **Full or missing storage is said, not swallowed:** recording checks the free space first and stops cleanly when it
    runs out, with what it has. Without OPFS (a private window, say) there is no recording, and the app says why.

### Recording

11. **A recording is placed where the player played it:** the frame of its first block on the audio clock, less the
    round trip (measured, else what the browser says about its output). Monitoring – hearing yourself through the app –
    is off at first: on speakers it feeds back.

### Core or plugin

12. **Core:** `SongTransport`, the audio store, the project player with its channels, and the registries effects and
    instruments sign up with (`src/audio`, `src/project`). **Plugins:** everything one sees or could do without – `studio`
    (views and recording), `mixer`, `fx-basic`, `instruments-basic`, `piano-roll`, `export-audio` and the rest.

## Consequences

- The seam rules are the kind of thing that breaks unnoticed: the player gets a test that renders a clip in chunks and
  whole, offline, and compares them.
- A change under the playhead may be heard up to a few milliseconds late; nothing jumps or clicks.
- Memory stays at about 20 seconds a track, however long the song is.
- Opening a project on a device with another sample rate costs a resampling pass per source, once.
- Export holds the finished mix in memory (about 115 MB for five minutes of stereo). Shortcut: long mixes in parts.
- 32-bit float takes a third more room than 24-bit. Worth it: no clipping to undo, no dithering to decide.
- The play-along and the lessons keep alphaTab's player and their own clocks (ADR-005); the studio is a third. They
  never sound together.
