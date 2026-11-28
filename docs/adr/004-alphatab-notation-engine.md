# ADR-004: alphaTab renders, imports and plays songs

- **Status:** accepted
- **Date:** 2026-11-26

## Context

Phase 3 (MASTERPLAN 7.3) needs a tab player: open Guitar Pro, MusicXML, MIDI and alphaTex files, show tab and
notation, play them back with a cursor, hide, mute and solo tracks, change the tempo, loop bars – offline, on the
iPad too. Writing a notation renderer, the Guitar Pro readers and a synthesizer ourselves would take years.

Options looked at:

| Option | Renders tab + notation | Reads GP3–7, GPX, MusicXML | Plays back | Licence |
| --- | --- | --- | --- | --- |
| **alphaTab** (`@coderline/alphatab`) | yes | yes (+ alphaTex, Capella) | yes, SoundFont synth in a worklet | MPL-2.0 |
| VexFlow | yes (drawing only) | no | no | MIT |
| OpenSheetMusicDisplay | notation, little tab | MusicXML only | no | BSD-3-Clause |
| Own renderer and readers | – | – | – | years of work |

## Decision

1. **alphaTab 1.9.0** (`@coderline/alphatab`) is the notation engine: rendering, the file importers (Guitar Pro 3–8,
   GPX, MusicXML, alphaTex, Capella) and playback. It is used as an **unmodified npm dependency** – never copied,
   patched or forked. MPL-2.0 is file-level copyleft: as long as we change no alphaTab file, our code stays under
   Apache-2.0.
2. **`@coderline/alphatab-vite` 1.9.0** (dev dependency, MPL-2.0, Vite 6–8) bundles alphaTab's web worker, audio
   worklet, music font (Bravura, SIL OFL 1.1) and SoundFont, so they are part of the build and work offline.
3. **Only plugins load alphaTab, and only when needed**: `tab-player` and the format plugins import it lazily
   (dynamic `import()` inside the view or the importer), so the app's start does not grow. The core and the
   plugin API know nothing of alphaTab.
4. **Our model stays ours** (MASTERPLAN 5.4): an import turns alphaTab's `Score` into a Tonwerk `Project`
   (plugin `alphatab`, the only place that knows both). The player shows and plays the original file, kept in the
   library. Files alphaTab cannot read (MIDI) take the way back: `Project` → `Score` (`projectToScore`, notation on a
   sixteenth grid); editing (studio, notation editor) will use the same way to show a changed song. Learning,
   play-along and studio never touch alphaTab types.
5. **SoundFont: SONiVOX** (bundled with alphaTab, Apache-2.0, originally from the Android Open Source Project) is the
   default – small enough to ship and to cache offline. The FluidR3 GM SoundFont sounds fuller but is about 140 MB
   as a SoundFont file: at most a later optional download, never part of the app. Our own recorded instruments
   (`sounds` plugin, small MP3s) stay for lessons and the tuner.
6. **Licences:** `NOTICE` and `docs/wiki/credits-and-legal.md` list alphaTab, the Vite plugin, Bravura and SONiVOX;
   the `tab-player` plugin keeps a hand-written `THIRD-PARTY-NOTICES.md` copied into its build (CLAUDE.md).

## Consequences

- Installing alphaTab is a new download from npm: the maintainer approves it, then `package.json`, `NOTICE` and the
  credits change in the same commit.
- The player's bundle grows by alphaTab (about 1 MB of JavaScript, plus the SoundFont and the font) – loaded only on
  the player's page. The size is checked when the plugin lands; the PWA caches it for offline use.
- alphaTab's API decides some limits (layout, cursor, playback features). Wishes beyond it are solved around it or
  reported upstream, not by patching alphaTab.
- Updating alphaTab is a normal dependency update; the format fixtures and the round-trip tests catch breaking changes.
- If alphaTab ever stops being maintained, only the converter, the importers and the player view depend on it –
  the model, the lessons and everything else stay.
