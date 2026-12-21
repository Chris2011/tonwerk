# Clip launcher

Jam with the parts of your song.

- In the studio press **▦ Jam**. Every part of the song is a scene: press one, and all tracks play that part over and
  over. Press another while it plays, and it begins on the next bar. **Stop** ends it there too.
- In pro mode the parts are rows of a grid and the instrument tracks its columns: start a part on one track only, mix
  parts of different tracks, stop a track with **■**.
- **● Record the jam**, start scenes (or tracks), then **✓ Into the song**: the jam goes after the end of the song, a clip
  for each track and a part for each scene you started, with the name of that scene. Nothing before it changes, and
  **Undo** takes it out in one step. Leaving the page while recording keeps the jam too.
- The launcher plays in the tempo and meter at the start of the song.

The grid is made from the song each time (`grid.ts`): no clips are copied. Audio tracks are not in it yet, and the
tracks play straight to the master, past their faders and effects.
