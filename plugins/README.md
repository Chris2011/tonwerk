# Plugin packages

Plugins that live **apart from the app**: each one is a package of its own, built on its own and installed into
Tonwerk from a zip or from the plugin catalog (MASTERPLAN 7.12). The plugins shipped with the app live in
[`src/plugins/builtin/`](../src/plugins/builtin) instead.

There are no packages yet – the first ones come when the app can load plugins from outside. The plugin portal on
GitHub Pages (`portal/`, CONTRIBUTING.md › Releases) lists the built-in plugins for now. This is the shape packages
will have:

```
plugins/<id>/
├─ package.json         name, version, scripts (build, typecheck, lint, format), and a "tonwerk" field:
│                       { "id": "<id>", "name": "…", "main": "plugin.js", "minAppVersion": "x.y.z" }
├─ CHANGELOG.md         the plugin's own versions (Keep a Changelog), "## [x.y.z] – YYYY-MM-DD · Tonwerk a.b.c"
├─ README.md            for users: what it does, a screenshot
├─ icon.svg             its icon: one colour, 24 × 24, lines (CONTRIBUTING.md › Writing a plugin)
├─ THIRD-PARTY-NOTICES.md  when it bundles a library
├─ src/                 the plugin; imports from the app only `@/plugin-api` and `@/shared/ui`
├─ tsconfig.json
└─ vite.config.ts       library build into dist/ (plus dist/package.json with the "tonwerk" field)
```

Each package is released on its own: a new version with a dated section in its changelog becomes the release
`<id>-v<x.y.z>` with `<id>-<x.y.z>.zip` and its SHA-256, and lands in the catalog on GitHub Pages.
