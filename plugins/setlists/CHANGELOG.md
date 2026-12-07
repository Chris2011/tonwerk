# Changelog – Setlists

The plugin `setlists`. Its version goes up only when the plugin itself changes: new features raise the minor version,
fixes and translations the patch version.

## [1.0.0] – Unreleased

### Added

- Setlists: name one, add chord sheets from the song library, move them up and down or take them out, rename and
  delete it. "Play" opens the first song – or any song – in stage mode; the chord sheet shows where you are in the
  list and goes on to the next song, also with the foot pedal at the end of a song.
- Commands `setlists.create`, `setlists.rename`, `setlists.setSongs`, `setlists.remove`, `setlists.play`,
  `setlists.list` (also for the remote API and the AI assistant).
- The service `setlists` for other plugins: where a song stands in a list and the address that plays it.
- Glossary: setlist.
- An icon of its own, on the plugins page and in the plugin portal.
- A plugin package of its own (`plugins/setlists/`, ADR-006): `npm run plugins:build` makes it an installable folder. Installed from
  the plugin portal – the app no longer ships it.
