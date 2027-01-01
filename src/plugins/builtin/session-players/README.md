# Band

![The band for a song: drums, bass and piano switched on, a style and the pad for how they play](../../../../docs/screenshots/session-players.png)

A drummer, a bassist and a pianist who play along to the chords of your song.

- In the studio press **＋ Band**, then **Let the band play**. A song without chords gets four to begin with; change them
  under **＋ Chords**, and the band changes with them.
- Switch players on and off, choose a style – **Pop**, **Rock**, **Ballad**, **Funk**, **Swing** – and drag the point on the
  pad: to the right they play more, upwards louder. Each for all of the song or for one part.
- In pro mode tell each player something else, with fills before a new part, swing, and how laid back they play.
- What they play is notes on tracks of the song: mix them, open them in the piano roll. A clip you changed is yours and
  stays as it is.

`session-players.song` writes a whole song at once from a line for each part, `Verse (8, drums, bass): G | D | Em | C D`; a name alone
plays that part again. The AI assistant uses it.

How a clip was played is kept with it (`made`), so the band can play it again when the chords change. The styles are lines
of steps (`band.ts`), played over the chords by `src/theory/phrase.ts`, as the loops are.
