# Free guitar and piano pieces

About 520 classical pieces for guitar (Sor, Giuliani, Carcassi, Aguado, Spanish Romance) and piano (Bach, Satie, Chopin,
Joplin) from the [Mutopia Project](https://www.mutopiaproject.org/), on the page **Free songs** of the song library.

- **For** on that page picks guitar or piano; search by title, composer or opus.
- **Play** puts a piece into your library and opens it. It is a LilyPond file: this plugin needs **LilyPond files**.

**Only what Tonwerk reads right:** the list holds the pieces whose bar lines fall where Tonwerk counts them. 65 of the
guitar pieces were compared with Mutopia's own MIDI files, and none was wrong; grace notes are left out, repeats may play
once.

**What goes over the network:** the list comes with the plugin, so searching sends nothing. Only when you press Play or
Only add is that one score fetched from GitHub (which sees your IP address, as with any download).

**Licence:** each piece has its own – CC0, CC BY 4.0 or CC BY-SA 4.0 – shown below it with the person who typeset it.
Name both when you pass a piece on; a changed CC BY-SA piece keeps that licence.

The list is made by `node scripts/fetch-mutopia-list.mjs <checkout>` and belongs to one state of the collection, so its
links stay good.
