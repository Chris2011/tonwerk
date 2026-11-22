# Real recordings for pitch tests

Every WAV file here is a test case for `test/unit/recordings.test.ts`: the pitch detection must find the
named note within ±1 cent of the given deviation.

## File names

`<what>_<note>_<cents>.wav`, for example:

- `guitar-low-e_E2_0.wav` – low E string, in tune
- `guitar-a-string_A2_-12.wav` – A string, 12 cents flat
- `bass-b-string_B0_7.wav` – low B of a 5-string bass, 7 cents sharp

Measure the deviation with a reference tuner you trust (or tune the string exactly and write `0`).

## Recording

- Own recordings only (no samples from others), WAV, mono or stereo (the first channel is used), 44.1 or 48 kHz.
- A few seconds per string: pluck once and let it ring. The test measures one second starting 0.3 s after
  the start of the file, so start recording just before the pluck.
- Record both with a phone/laptop microphone and through an audio interface, if you can.
- Start with guitar, bass and ukulele, then the other instruments.
