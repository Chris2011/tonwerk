# Changelog – FAQ

The plugin `faq`. Its version goes up only when the plugin itself changes: new features raise the minor version,
fixes and translations the patch version.

## [1.0.3] – Unreleased

### Changed

- The answer on installing Tonwerk names the desktop app.

## [1.0.2] – 2026-12-25 · Tonwerk 0.5.0

### Fixed

- Questions are easier to hit on touch screens.
- The answer on switching plugins off names the way there: the settings.

## [1.0.1] – 2026-12-08 · Tonwerk 0.4.0

### Changed

- An icon of its own, on the plugins page and in the plugin portal.

## [1.0.0] – 2026-12-02 · Tonwerk 0.3.0

### Added

- A page with frequently asked questions about Tonwerk and every plugin, grouped by plugin and searchable; an answer
  opens on a click, a link with `#<id>` opens its question. In the help (?) and the command list.
- Plugins add their questions with `ctx.help.registerFaq`, translated like the rest of the plugin.
