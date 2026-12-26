# Free songs

About 1,460 art songs for voice and piano – Schubert, Schumann, Brahms, Fauré, and many composers one seldom hears of, a
large part of them women – from the [OpenScore Lieder](https://github.com/OpenScore/Lieder) corpus, and about 180 string
quartets, Haydn to Bartók, from [OpenScore String Quartets](https://github.com/OpenScore/StringQuartets).

- In the song library, press **Free songs**; search by title, composer, collection or poet.
- **Play** puts the song into your library and opens it in the tab player: voice and piano are parts of their own, to
  mute, slow down or sing along with, and so are the four of a quartet. The next time it opens from your library, without the internet.
- **For** narrows the list: voice and piano, or string quartet.
- Pro mode adds the collection, the poet, a filter by language and **Only add**.

**What goes over the network:** the list comes with Tonwerk, so searching sends nothing. Only when you press Play or
Only add is that one score fetched from GitHub (which sees your IP address, as with any download).

**Licence:** OpenScore gives its scores away under
[CC0](https://creativecommons.org/publicdomain/zero/1.0/): use, change and share them freely.

The lists are made by `node scripts/fetch-openscore-list.mjs` and belong to one state of each corpus, so their links
stay good; run it again to take in new pieces.

Other plugins put their collections on the same page with `register` of the service `freeSongs`; the
kinds are song with chords, voice and piano, choir, guitar, piano, organ, string quartet, bowed strings, wind, several
instruments, and koto and shamisen.

Commands: `freeSongs.open`, `freeSongs.find`, `freeSongs.add`.
