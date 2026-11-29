# Changelog – Remote control

The plugin `remote-api`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.0.0] – Unreleased

### Added

- The bridge: the dev server takes REST requests under `/api` (`GET /api/health`, `GET /api/commands`,
  `POST /api/commands/<id>` with the parameters as JSON) and hands them over its WebSocket to the Tonwerk tab used
  last; the tab runs the command and answers. Only this computer – the Host header, the origin and, from elsewhere,
  a token (TONWERK_REMOTE_TOKEN) are checked first; answers are never cached.
