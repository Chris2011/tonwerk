# LilyPond files

LilyPond makes sheet music from text; many free scores are shared as `.ly` files.

- **Open:** drop a `.ly` file on the song library, or copy the text and press **Paste text**. Staves, tabs, drums, chord
  names and words come along, with tempo, meter and key. The two staves of a `PianoStaff` are the hands of one part.
- **Write:** **Tabs and notes › As text › LilyPond** shows a part as a short text to type in, with its sheet beside it.
  Mistakes are told by their line; commands Tonwerk leaves out are named. After a `\` the commands are offered;
  Tab takes the first, Ctrl+Space shows all.
- **Save (pro mode):** **Save as … › LilyPond** writes any song as LilyPond source; LilyPond turns it into a PDF.

LilyPond is a whole programming language: Tonwerk reads the part songs are written in. Repeats play once, grace notes are
left out, and of a file with several movements the first is read.
