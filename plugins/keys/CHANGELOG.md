# Changelog – Keys

The plugin `keys`. Its version goes up only when the plugin itself changes: new features raise the minor version,
fixes and translations the patch version.

## [1.0.0] – Unreleased

### Added

- Choose major or minor and the tonic – or open `/keys/G`, `/keys/F%23m` – and see the key's seven notes with their
  degrees, on a piano too, and the chords on each degree (I ii iii IV V vi vii° in major, i ii° III iv v VI VII in
  minor), each to hear; with the chord library on, as diagrams. The key signature and a way to the relative key.
  German shows note names the German way (H, B, Fis, Es) and minor chords in lower case, as in German songbooks.
- The circle of fifths: majors outside, their relative minors inside, the number of ♯ or ♭ round the edge; tap a key
  to choose it. The chosen key's chords are tinted with their degree – they sit side by side.
- Which key fits? Tap the notes you play or hear on a piano – the keys that hold them all come up (major with its
  relative minor), or the nearest ones with how many notes are outside; tap one to open it.
- A guide to try it out: seven small tasks on the page – hear a scale, find the ♯ of G major, play the chord on
  degree V, go to the relative minor, step round the circle of fifths, find three ♭, find a song's key – each
  explained in a few lines and ticked off by itself once done; "Show me" scrolls to the place. Kept where you are;
  can be hidden and started again.
- The command `keys.open` (also for the remote API and the AI assistant).
- Glossary: key, degree, key signature, relative key, circle of fifths.
- An icon of its own, on the plugins page and in the plugin portal.
- A plugin package of its own (`plugins/keys/`, ADR-006): `npm run plugins:build` makes it an installable folder. Installed from
  the plugin portal – the app no longer ships it.
