# SoundFonts

More sounds for the instrument tracks of the studio.

- **Over a hundred sounds come with Tonwerk** – pianos, organs, guitars, strings, brass, synths and drum kits. In the
  studio, open an instrument track and tap **More sounds**.
- **Your own SoundFont files** (`.sf2`, `.sf3`): choose one on that page, or drop it on the song. It stays on this
  device.
- **SFZ instruments**: choose the `.zip` they came in (or drop it on the song), or a folder with the `.sfz` files and their
  samples. Every `.sfz` in it is a sound.
- **Free instruments**: recordings of real instruments that are free for every song – grand piano, organ, strings, harp,
  woodwinds, brass, bells, drums. **Fetch** loads one from GitHub (5 to 84 MB) and keeps it on this device. Pro mode adds
  other ways to play them – short, plucked, tremolo – and says who recorded them. The list is made by
  `scripts/fetch-instruments-list.mjs`; looking at it asks nobody.

  ![Free instruments](../../../../docs/screenshots/free-instruments.png)

- Listen to a sound with ▶, then **Use** gives it to the track. From then on it is in the track's list of instruments.
- Pro mode shows bank, program and the keys a sound covers.

A song only names its sounds: on another device, add the same file and pick the sound again. Vibrato and filters that
move are not played yet. Of an SFZ instrument you hear what a key plays by itself: no sounds on release, no other
articulations by key switch, no controllers. Samples have to be in a format the browser plays (WAV, FLAC, OGG, MP3).
