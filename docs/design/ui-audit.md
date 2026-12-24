# UI audit: a beginner's first ten minutes

Done on 2026-12-22 with version 0.5.0 (unreleased), German texts, simple mode, a first start with empty storage.
Every page that opens without a song was visited at 1024 × 768 and at 375 × 812. Two people were played: one without
an instrument who wants to learn, one with an acoustic guitar who wants to play songs.

"Main button at 979" means: its top edge is 979 px from the top. Everything below 768 (desktop) or 748 (phone, above
the navigation bar) is out of sight.

Fixed since then: 1 to 7 and 9 (2026-12-22), 8, 10 to 13 and 17 (2026-12-23), 14 to 16 (2026-12-24). While fixing 3, one more came up and was fixed with it: a page opened as far
down as the page before it had been scrolled.

## Findings, worst first

### Stops a beginner

1. **A page's tour stays when you leave the page.** Open the tuner for the first time and go back: the start page and
   every page after it stays dimmed, the card "Your instrument" sits in the top left corner and points at nothing.
   Only "Skip", Escape or going through all steps ends it. Cause: `startTours.ts` starts tours on a route change but
   never ends them.
2. **The first lesson tests before it teaches.** Its first screen asks "Which note is this?" and shows a staff and
   unlabelled keys. After a wrong key it only says "Not quite – try again", without a hint. There is no link out of a
   lesson either.
3. **The main button is out of sight.**

   | Page                     | Desktop (768) | Phone (748) |
   | ------------------------ | ------------- | ----------- |
   | Tuner, "Start listening" | 979           | 957         |
   | First steps, "Next"      | 797           | 861         |
   | Metronome, "Start"       | 735, cut off  | 787         |

   First steps keeps room for its tallest step (`min-h-124`), so short steps show an empty box instead of the button.

4. **No song to begin with.** Three tiles (Songs, Chords & lyrics, Play along) open the same empty library. It asks
   for a Guitar Pro, MusicXML or MIDI file, which a beginner does not have, and lists 14 formats. The FAQ says to
   bring your own files.

### Leaves them alone

5. **First steps end without a first step.** The last page lists settings and "Finish". The answer to "What do you
   want to do?" only switches packages; "Learn an instrument" and "Play songs" change nothing.
6. **The start page shows everything at once.** 16 tiles of the same weight, 4.1 screens on the phone; 13 with a
   guitar chosen. "Learn an instrument" is third, AI assistant and set lists stand beside the first things to do.
7. **The learning page has no "continue here".** 7.8 screens and 35 main buttons without an instrument chosen. The
   endless training comes first, the first lesson far below it; advanced and pro skills are listed in between.
8. **An empty song shows 22 controls.** Mixer, Mastering, Export (off), snapshots, loop, count-in, click and six ways
   to add a track surround the one red button.

### Confuses or slows down

9. **First steps ask for too much with an instrument.** "Step 3 of 4" becomes "Step 4 of 8". A person who has never
   played is asked to measure latency before the first note.
10. **Jargon in simple mode.** "Switched on for you: Riffwerk"; the mixer's tip "A send before the fader (Pre)…" on a
    page without tracks; "Check in mono"; export with "32 bit (float)" and "Broadcast"; the tuner's "Drop D", "DADGAD";
    the chord library starts with 17 chord kinds from C7sus4 to Cm7b5.
11. **Note names do not match.** In German the tuner's list says "E A D G H E", the strings below say "B3"; the keys
    page says H, the chord library B.
12. **Small targets on the phone.** Nearly every button is lower than 44 px. Under 24 px: switches, the mixer's and
    the studio's sliders, the piano keys of the chord library and the keys page.
13. **Taktilo covers content on the phone**: piano keys in the lesson, "Train" on the learning page, the count-in
    switch in the studio, the fourth beat of the metronome.
14. **"Plugins" is one of three main places.** 71 controls, 9.5 screens (20 on the phone), nearly all "Switch off" –
    including file formats and languages.
15. **The help does not know the page.** Most pages have no tour ("There is no tour for this page"); on a phone it
    lists keyboard shortcuts.
16. **A blank dark page while the app loads**, without a word or a sign that something happens. (Seen with the slow
    dev server; `index.html` holds nothing to show, so a slow phone sees the same for a shorter time.)
17. **An untranslated name**: a song nobody named is called "New song" in German too (`project/schema.ts`).

## What works

Start page texts are short and plain, nothing scrolls sideways at 375 px, "Make a beat" starts from four big cards and
plays at once, a new song has one red button and says what to do with it, the studio's subpages all lead back to the
song, and glossary terms are explained where they stand.

## Not checked

- Tab player and play-along with a song, piano roll, takes; anything that needs a real instrument or microphone
- A real phone, a screen reader, colour contrast, the light theme, the English texts
- Real beginners: this is one reviewer's walk, not a user test
