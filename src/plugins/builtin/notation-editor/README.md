# Tabs and notes

Write a tab for guitar, bass or ukulele, or notes on a staff for any instrument. **Write a tab or notes** asks what it is for;
then you tap.

## Tabs

![A tab in the editor, with the fretboard to tap the notes on](../../../../docs/screenshots/tab-editor.png)

- **Tap a place on the fretboard**: the note lands where the cursor is, sounds, and the cursor moves on. **Together** puts
  the notes of a chord on one beat; **Next** goes on.
- Choose the **length** before a note, or change it later: put the cursor on the note with a tap on the tab. **Rest** is
  silence, **Delete** takes a note away. A full bar goes on in a new one.
- **Repeat bar** puts the same bar after this one.
- **Play** starts at the bar with the cursor. The tab is a track of your song: record to it, mix it, add a band.
- **Save as …** for Guitar Pro, MuseScore and others.
- **Pro mode** adds dots, triplets, holding a note, hammer-ons, slides, bends and other techniques, beats put in, the
  frets up to 24, other tunings, a capo, and every file format. Choose how many bars, then copy, paste or remove them.
- **Two voices**, as fingerstyle pieces have them: in pro mode choose **Melody** or **Bass** and write each with its own rhythm.
  The bass is drawn in grey. A tap on a note goes over to its voice; bars are repeated, copied and taken out with both. A tab with
  two voices shows the choice in simple mode too.
- **Keys:** arrows move, digits set the fret (1 and 2 quickly: 12), `+` and `−` the length, `.` dots, `R` rests, `V` changes
  between melody and bass, `Del` deletes, `Space` plays.

![A tab with two voices, the bass in grey below the melody](../../../../docs/screenshots/tab-voices.png)

A song of the library opened in the studio brings its tabs along: choose the clip, then **Edit tab**. When its notes are
changed elsewhere – in the piano roll, or cut in two – it is no tab any more; undo brings it back.

**Notes become a tab**: open them on a staff (below), then **As a tab …**, and say what you play it on. Lengths snap to
sixteenths or triplets and every note gets a place low on the neck. Notes no string has are left out, and you are told how many.

## Notes on a staff

![Notes on a staff, with piano keys below](../../../../docs/screenshots/note-editor.png)

- **Tap a line or a gap**, play the **piano keys** below, or a **MIDI keyboard**: the note lands where the cursor is. On a MIDI
  keyboard, keys held down together are a chord; on the screen choose **Together**.
- Tap a note to choose it, then make it **higher** or **lower**, give it another **length**, or **delete** it. Right after you
  wrote a note, **higher** and **lower** still mean that one.
- Nothing shifts: a longer note takes the room of what follows, and what is deleted becomes a rest.
- **A piano has two staves**, one for each hand. Tap the staff you mean, or choose **Right hand** or **Left hand** (keys: `Page
  up`, `Page down`). Notes nobody gave a hand are divided at middle C. **Repeat bar** and taking bars out mean both hands, loudness
  the chosen one.
- **Drums** have pads instead of piano keys, also on the keys `1` to `9`. A hit joins what is there: write the hi-hat in eighths,
  go back, choose 1/4 and put kick and snare below it. The length says how far the cursor goes on. **Together** stays in place,
  and takes a drum away when you tap it again.
- **How loud**: soft, medium or loud counts from the cursor up to the next sign.
- **Pro mode** adds dots, triplets, all signs from ppp to fff, short and bound notes, the key of the song, and taking bars out.
- **Keys:** `C` to `B` write the nearest such note, arrows move left and right and make a note higher or lower (with `Shift` an
  octave), `T` is for triplets, the others as for tabs.

- **Words**: write them all in one field, a word for each note. A hyphen divides a word over several notes (`Hal-le-lu-ja`), `_`
  holds a syllable for one more note, Enter begins a new line, an empty line the next verse. Words with no note yet are named and take the next notes you
  write; they are not saved until then. In pro mode `~` joins words on one note.

![Words under the notes, typed in one field](../../../../docs/screenshots/note-words.png)

The staff shows the notes of the clip, so every part of a song can be opened: choose its clip in the studio, then **As sheet
music**. What you change here is changed in the piano roll too, and the other way round. Notes played freely are drawn on
sixteenths or as triplets but keep their timing until you change them; how loud they are is shown bar by bar.

A triplet fills a beat of its own: three eighths, or three quarters in two beats. Three sixteenths fill half a beat; the other
half can be straight.
![A beat on a staff, with drum pads below](../../../../docs/screenshots/drum-notes.png)

## Notes as text

![A tune as text, with its sheet beside it](../../../../docs/screenshots/note-text.png)

**A tune as text** on the start page, or **As text** above any tab or staff. Type, and the sheet follows as soon as the text can be
read. A short help stands below the text.

- **TonScript** is Tonwerk's own and the shortest: `c4 d e f | g2 g`. It does all the others do here, tabs and drums too
  ([how it is written](../format-tonscript/README.md)).
- **ABC** is how folk tunes are shared: `C D E F | G2 G2 |`. **alphaTex** also knows strings and frets (`3.6` is fret 3 on
  string 6), so tabs are written in it. Both keep the two hands of a piano; in ABC they are the voices `V:1` and `V:2`.
- **LilyPond** makes printed scores from text: `c'4 d' e' f' |`. Staves, both hands, drums and tabs (`e,4\6` is the open sixth
  string) are shown short, without what is only for the page.
- **Mistakes** stand below the text with their line; tap one to go there. Until they are mended the song stays as it was. A bar
  that is too long or too short is only pointed out.
- **Colours and suggestions** come with TonScript; the other languages underline mistakes only.
- Title, tempo, meter and key of the text are those of the song.
- What you change on the staff or the fretboard is changed in the text, and the other way round. Only what you change in the text
  is changed: notes played freely keep their timing. Your comments and line ends stay until the notes change elsewhere.
- The two voices of a tab stand one after the other in alphaTex, each behind `\voice`.
- The text is about one part. Of a text with several parts the first is taken; chord names and the
  instrument are not.
- **Words** are in the text of a staff: below the notes as `words: Hal-le-lu-ja` in TonScript, as `w:Hal-le-lu-ja` in ABC, a line a verse, as `lyrics` at the note in
  alphaTex, below the staff as `\addlyrics { Hal -- le }` in LilyPond.

One voice on each staff (tabs have two); no words in tabs yet. Package: Notenwerk.
