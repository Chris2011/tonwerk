# ADR-005: Play-along – one song clock, input adapters, matching in the engine

- **Status:** accepted
- **Date:** 2026-12-03

## Context

Phase 5 (MASTERPLAN 7.5, 7.5c) lets people play a song with their real instrument and tells them, note by note,
whether they hit it: guitar and bass by microphone, piano by MIDI or the screen keyboard, drums by e-drums, pads or
microphone, voice as karaoke – alone or several at once. Every one of these inputs is late by a different amount and
reports on a different clock:

| Input | Clock it reports on | Late by |
| --- | --- | --- |
| MIDI keyboard, e-drums (`input.midi`) | page clock (`performance.now()`, ms) | almost nothing |
| Screen keyboard, touch pads | page clock (pointer events) | almost nothing |
| Microphone (`analysis`: pitch, chroma, onsets) | audio clock (`AudioContext.currentTime`, s) at the end of a block | the input latency plus the analysis window |

And the player plays *to what they hear*: the backing comes out of the speaker late by the output latency.
Tonwerk already measures the round trip speaker → microphone (`input.latency`, kept in the settings), and the
learning game (`learn-path`) has its own small wait mode and note checks. The play-along engine must judge all
inputs fairly, at any tempo, with backing tracks, in band mode – and stay testable without a browser.

## Decision

1. **Song time is the one time the engine knows**: milliseconds from the start of the song *as written* (tempo map
   at 100 %). Target notes and played events are both in song time. Slowing down (25–100 %) only changes how fast
   song time runs; looping jumps it back.
2. **A song clock turns page time into song time** (`SongClock.songTime(pageMs)`). Whatever plays the backing
   implements it: alphaTab's player from its position events, interpolated with the page clock between them; without
   a backing, Tonwerk's audio clock (`getOutputTimestamp()` maps it to the page clock). Pausing (also the wait mode)
   stops the song clock. The engine depends only on the interface.
3. **Adapters report on the page clock with their own delay already taken off.** Every input becomes a `PlayedEvent`:
   `note` (MIDI pitch, velocity), `chord` (pitch classes, the chord's name), `hit` (drum: kick, snare, hi-hat, tom,
   cymbal), or `pitch` (frequency or silence, for the voice). Delays: MIDI and screen keys take off the output latency
   the browser reports (`outputLatency`, else `baseLatency`) – the player heard the backing that much later;
   microphone adapters take off the measured round trip (output plus input latency) and half their analysis window.
4. **Adapters are plugins; the engine is a plugin too.** `play-along` holds the engine and the view and offers the
   service `playAlong`; `play-keys`, `play-guitar`, `play-bass`, `play-drums`, `play-vocals` and `play-other` register
   an adapter with it (`registerAdapter`, withdrawn with the plugin, ADR-003). An adapter names the lanes it can play
   (instrument families, drums, voice) and starts a session that emits events until it is stopped. It asks for the
   microphone itself and declares `audio-input` in its manifest. Neither the core nor the plugin API knows play-along.
5. **Targets come from the model, never from alphaTab types**: per track of a `Project` (or an arrangement level of
   it) a sorted list of target events – song time, length, pitches or drum, bar and section – built once per song,
   track and level.
6. **Matching is pure code in the engine**, with unit tests on made-up streams:
   - A played event goes to the nearest unmatched target of its lane within the hit window: the right pitch (octave
     ignored where the level says so) is a **hit** with its offset in ms (early < 0 < late); another pitch is a
     **wrong note** on that target; nothing in the window is an **extra** note.
   - A target whose window has passed unmatched is a **miss**.
   - A chord target is hit by a `chord` event of the same chord, or (MIDI) by most of its notes within the window.
     A drum target is hit by a `hit` of the same drum. A sung target counts the share of its length within ±50 cents
     of the melody (octave ignored).
   - Hit windows are in *played* time – the player feels them at any tempo: easy ±200 ms, medium ±120 ms, hard
     ±70 ms; within a third of it is "perfect".
7. **Results are data**: every target ends as hit (offset), wrong, or missed; points, streaks, the rating per
   section, the bars with the most mistakes ("practise these bars") and the timing chart are computed from that list
   afterwards. Band mode is one engine with one result list per player and lane.
8. **The wait mode lives in the engine**: it stops the song clock when the next target is due and starts it again when
   it is played. The learning game moves its song exercise onto the engine (P5 task) and drops its own wait mode then.

## Consequences

- Every input is judged in one place with one rule set; a new instrument is a new adapter, not a change to the engine.
- Correct timing depends on the latency calibration: without it the microphone adapters use the browser's reported
  latencies and say that a calibration makes them fairer.
- The song clock hides where the backing comes from, so alphaTab stays replaceable (ADR-004) and tests run with a fake
  clock and recorded or generated event streams – no browser, no audio.
- Converting between the page, audio and song clocks happens in exactly two places (the song clock, the adapters);
  the engine never sees seconds of the audio clock.
- Polyphonic microphone detection (chords note by note) is out: chords are judged as chords (chroma). An ML model can
  later replace the guitar adapter's detection without touching the engine.
