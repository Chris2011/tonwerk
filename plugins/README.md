# Plugin packages

Plugins that live **apart from the app**: each one is a package of its own, built on its own and installed into
Tonwerk from its address (Plugins › "Plugin from an address", [ADR-006](../docs/adr/006-plugin-packages.md)). The
plugins shipped with the app live in [`src/plugins/builtin/`](../src/plugins/builtin) instead.

The packages: [`example/`](example) – the reference for plugin authors, loaded as a built-in plugin by the app's
development builds; copy it to start a package – and chord sheets, setlists, their formats (ChordPro, text tabs, karaoke, ABC, TuxGuitar, Power Tab, LilyPond, MEI, LMMS),
the chord library, keys, the fretboard, the chord trainer and the AI assistant, installed from the plugin portal (the production build leaves them out,
every other build bundles them: `src/plugins/index.ts`). Plugins of others are listed in
[`community.json`](community.json): `{ "id", "name", "description", "url" (https, the package folder), "author",
"homepage" }`, names and descriptions as `{ "en", "de" }` or one text. The layout:

```
plugins/<id>/
├─ package.json         name, version, description, license and the "tonwerk" field:
│                       { "id": "<id>", "main": "plugin.js", "permissions": ["midi", …] }
├─ CHANGELOG.md         the plugin's own versions (Keep a Changelog)
├─ README.md            for users: what it does, a screenshot
├─ icon.svg             its icon: one colour, 24 × 24, lines (CONTRIBUTING.md › Writing a plugin)
├─ THIRD-PARTY-NOTICES.md  when it bundles a library
└─ src/index.ts         the plugin, its default export; imports from the app only `@/plugin-api` and `@/shared/ui`
```

`npm run plugins:build` (or `npm run plugins:build -- <id>`) builds each into `plugins/<id>/dist/`: `plugin.js` – one
ES module whose imports of `vue`, `vue-i18n`, `vue-router`, `@/plugin-api` and `@/shared/ui` the app points at its
own modules –, `package.json`, `icon.svg`, `README.md` and `CHANGELOG.md`. Put that folder online and install it
with its address. Packages build with the app's packages (no `node_modules` of their own); `npm run bump -- <id>=…`
raises the version in `package.json` and the manifest together.

shortcut: a package's own Tailwind classes are found because the app's build scans the whole repository; a package
from elsewhere has to bring its styles in `style.css` – a Tailwind build per package when the first one needs it.

Each package is released on its own (CONTRIBUTING.md › Releases): a new version without its tag becomes the release
`<id>-v<x.y.z>` with `<id>-<x.y.z>.zip` and its SHA-256, and lands in the catalog on GitHub Pages.
