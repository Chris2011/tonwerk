# ADR-008: Scripts run in a sandbox and hand over steps

- Status: accepted
- Date: 2026-12-31

## Context

The plugin `scripting` runs JavaScript people write, and copy from each other. A web worker alone keeps the app from freezing, but it
belongs to the app's origin: it can read every song in IndexedDB and send it away. And a script that fails half-way, or that calls
the app for every note, must not leave a song half changed.

## Decision

- **A worker inside a sandboxed iframe** (`sandbox="allow-scripts"`, an origin of its own) with the policy `default-src 'none'`: no
  storage, no network, no further code. Removing the iframe ends the worker; that happens after five seconds.
- **The script gets the song as data and hands over a list of steps** (command and parameters) when it is through. So its calls need
  no `await`, a mistake in it changes nothing, and the steps are one undo step (`scripting.apply`). A step's result is not known in
  the script; a placeholder (`{ $step: n }`) stands for it in later steps.
- **Only undoable commands** that programs may use are taken. The list comes from the sandbox and is not trusted.

## Consequences

- A script cannot ask for anything while it runs; it knows the song as it was at the start, and its own changes to notes.
- What a command makes by itself (the tracks of a pattern) is there for the next run only.
- `tw.js` is text to the app, not a module of it: plain JavaScript without imports.
