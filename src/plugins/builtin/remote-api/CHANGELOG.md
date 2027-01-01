# Changelog – Remote control

The plugin `remote-api`. Its version goes up only when the plugin itself changes: new features raise the minor
version, fixes and translations the patch version.

## [1.4.0] – 2027-01-01 · Tonwerk 0.39.0

### Added

- Works without the dev server: the Node package `tonwerk-bridge` brings Tonwerk, the REST API, its documentation and MCP, and
  `tonwerk-bridge mcp` for clients without HTTP. See the [README](README.md).

### Fixed

- Umlauts and other letters in a long request could break when it arrived in pieces.

## [1.3.0] – 2027-01-01 · Tonwerk 0.37.0

### Added

- MCP clients can fetch files: a tool that gives one back (`project_export`, `library_saveAs`, `library_file`) answers with an
  address to download it from, `GET /api/files/<id>`. The last eight files are kept, in memory only.

### Fixed

- The size told for a file is exact; it was up to two bytes too large.

## [1.2.0] – 2027-01-01 · Tonwerk 0.36.0

### Added

- Tonwerk asks before a program uses it for the first time, on whatever page you are: always, for now, or not at all. The request
  waits up to a minute for the answer; refused or unanswered it gets `remote.notApproved` (403, over MCP a tool error). Programs
  that used Tonwerk before are asked about once, too. The list of commands stays free, so that clients can connect.
- The panel lists the programs you answered for, and takes an answer back.

### Changed

- The requests name the program, over MCP too (`claude-code · MCP`); `mcpStdio.mjs` passes on the name of its client.

## [1.1.1] – 2026-12-08 · Tonwerk 0.4.0

### Changed

- An icon of its own, on the plugins page and in the plugin portal.

## [1.1.0] – 2026-12-02 · Tonwerk 0.3.0

### Added

- More resources: `GET /api/player` (what the tab player does: song, playing, bar, speed, loop, tracks) and
  `GET /api/library/<id>/file` (a song's file as a download).
- `GET /api/screenshot`: a PNG of the tab player's sheet, shown inline; over MCP the tool `tab-player_screenshot`
  answers with an image, so an agent can look at what it changed. Other files reach MCP clients as a short note
  (name, type, size), not as text.
- MCP tools that only read say so (`readOnlyHint`).

## [1.0.0] – 2026-11-29 · Tonwerk 0.2.0

### Added

- The bridge: the dev server takes REST requests under `/api` (`GET /api/health`, `GET /api/commands`,
  `POST /api/commands/<id>` with the parameters as JSON) and hands them over its WebSocket to the Tonwerk tab used
  last; the tab runs the command and answers. Only this computer – the Host header, the origin and, from elsewhere,
  a token (TONWERK_REMOTE_TOKEN) are checked first; answers are never cached.
- Readable resources: `GET /api/project` (the open project) and `GET /api/library` (the songs).
- The API describes itself: `GET /api/openapi.json` (OpenAPI 3.1, built from the commands with their parameters) and
  Swagger UI at `/api/docs` to read it and try every call. Commands that must not be called from outside (adding a
  file) are left out and refused.
- The panel _Remote control_: whether this tab receives the requests (and a button to make it so), the links to
  Swagger UI and the OpenAPI description, an example call and every request with caller, result and time.
- MCP server at `/mcp` (Model Context Protocol over HTTP): AI clients such as Claude Code use every command programs
  may call as a tool; `server/mcpStdio.mjs` passes stdio clients through to it. The panel shows the set-up to copy
  (Claude Code, `.mcp.json` over HTTP or stdio); MCP calls appear in its activity log.
- A closed or reloaded tab is forgotten at once: requests then answer "no tab" (503) instead of waiting.
