# ADR-009: The desktop app is a window around the web build

- Status: accepted
- Date: 2027-01-02

## Context

Tonwerk should also run as a program on Windows, macOS and Linux, from the same code (MASTERPLAN 7.11). Plugins of other people run in
the page, so what the page may do on the computer matters.

## Decision

- **Tauri 2** (`src-tauri/`) shows the normal production build in the webview of the system. There is no second version of the app and
  no build mode; only the service worker is left out, as the files are in the program.
- **The page gets no access to the system:** there is no capability file, so no page and no plugin can call Tauri. What the desktop
  app adds later (files from the file manager, updates) is opened one command at a time.
- **Links open in the browser** of the user, and only `http` and `https`; the window never shows a page of somebody else.
- **The address stays `http://tauri.localhost` on Windows** (`tauri://localhost` elsewhere). Songs are stored under it, so changing it
  would lose them. Without https a local AI in the home network can still be reached.
- **Installers are built by GitHub Actions only**, for each release; the Windows app is started and tried there. Linux uses the oldest
  runner offered, so that the AppImage also runs on older systems.

## Consequences

- Browser and desktop app have songs of their own.
- Each system has its own webview: Chromium on Windows, WebKit on macOS and Linux. WebKit has no Web MIDI, and on Linux no microphone
  without more work.
- The installers are not signed until there are certificates; Windows and macOS warn about them.
