# Audacity projects

Opens projects of [Audacity](https://www.audacityteam.org/): 3 (`.aup3`), 4 (`.aup4`) and the older 1.2 to 2.4 (`.aup`).

1. In the studio's song list press **Open an Audacity project** – or choose or drop the file in the sound editor.
2. A project of a single track opens in the sound editor, one of several tracks, or with labels, as a new song in the
   studio.

An older project is a file `Song.aup` and a folder `Song_data` with its sound. Drop both together, choose the folder that
holds them, or a ZIP of it. When several projects lie there, you pick one.

Close the project in Audacity first: while it is open, the last changes lie in a second file beside it.

- Tracks, clips, volume, pan, mute, solo, tempo, meter and labels (as markers) come along. A clip shortened in Audacity
  can be pulled out to its full length again.
- The volume curve of a clip, and clips made longer, shorter, higher or lower, are worked into the sound. The latter are
  worked out here, so they may sound a little different. What was cut off such a clip does not come along.
- Audacity makes one side of a panned stereo track quieter, while the studio moves it over to the other. So that it sounds
  as there, this is worked into the sound, and the pan of the track is in the middle.
- The song is mixed at the sample rate of the project, if that is 44,100 to 96,000, otherwise at 48,000.
- Left out, and said: effects that Audacity adds while playing, note tracks, the time track.
- Left silent, and said: sound of an older project that is not in its folder. Audacity could leave imported files where
  they were and only point to them.

The file is read piece by piece and stays as it is. The recordings are kept on this device as 32-bit sound, which takes
twice the room of a 16-bit project.

There is no official description of the format. The reader is written after what others found out about it; no code of
Audacity was taken. Nine projects saved by Audacity 3, whose authors published the exported WAV files too, sound here as
those files do. A project of Audacity 4.0 opens as well; there was no export to compare it with. Of 30 older projects
(Audacity 1.2.6 and later) seven came with an export to compare with, and all seven match it. Those of several tracks were
compared as the studio exports them; in one, a single sound had been changed since its export.
