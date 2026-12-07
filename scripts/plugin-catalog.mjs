// The plugin catalog for GitHub Pages: `node scripts/plugin-catalog.mjs <site folder> [owner/repository]`.
// The repository defaults to GITHUB_REPOSITORY (set in GitHub Actions): the portal links to its files there.
// Writes <site>/plugins/index.json – every plugin shipped with the app, with its version, package, permissions,
// dependencies, and name and description in English and German – and copies each plugin's screenshot (the first
// picture in its README.md) to <site>/plugins/<id>/screenshot.<ext> and its icon (icon.svg; without one the general
// plugin icon) to <site>/plugins/<id>/icon.svg. The plugin portal (portal/) shows it.
//
// The manifests are read as text, not run: they import Vue files and the app. test/unit/pluginCatalog.test.ts
// checks the result against the plugins the app really loads.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';

const PLUGINS = 'src/plugins/builtin';
/** The plugin packages: their code in src/, README and icon next to it. */
const PACKAGES = 'plugins';
/** The icon of a plugin without one of its own. */
const PLUGIN_ICON = 'src/plugin-host/plugin-icon.svg';
/** Not in the catalog: the remote API and the example (development only), the placeholders of planned features. */
const SKIP = new Set(['remote-api', 'example', 'planned']);
const LANGUAGES = ['en', 'de'];

// Windows checkouts may have CRLF line ends (core.autocrlf)
const read = (path) => readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
const json = (path) => JSON.parse(read(path));
/** The text at a dotted key ("tuner.name") in a messages object. */
const lookup = (messages, key) => key.split('.').reduce((node, part) => node?.[part], messages);
const field = (manifest, name) => new RegExp(`\\b${name}: '([^']+)'`).exec(manifest)?.[1];
const list = (manifest, name) =>
  [...(new RegExp(`\\b${name}: \\[([^\\]]*)\\]`).exec(manifest)?.[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1]);

/** The plugin folders: built-in ones (code, README and icon in one folder) and packages (code in src/). */
function folders(root) {
  const dirs = (path) => readdirSync(join(root, path), { withFileTypes: true }).filter((e) => e.isDirectory() && !SKIP.has(e.name));
  return [
    ...dirs(PLUGINS).map(({ name }) => ({ folder: `${PLUGINS}/${name}`, code: `${PLUGINS}/${name}` })),
    ...dirs(PACKAGES)
      .filter(({ name }) => existsSync(join(root, PACKAGES, name, 'package.json')))
      .map(({ name }) => ({ folder: `${PACKAGES}/${name}`, code: `${PACKAGES}/${name}/src` })),
  ];
}

/** One catalog entry per plugin, sorted by id; the screenshot as its path in the repository. */
export function readPlugins(root = '.') {
  return folders(root)
    .map(({ folder, code }) => {
      const dir = join(root, folder);
      const index = read(join(root, code, 'index.ts'));
      const manifest = /manifest: \{([\s\S]*?)\n {2}\}/.exec(index)?.[1] ?? '';
      const messages = Object.fromEntries(LANGUAGES.map((language) => [language, json(join(root, code, 'i18n', `${language}.json`))]));
      const text = (key) => Object.fromEntries(LANGUAGES.map((language) => [language, lookup(messages[language], key) ?? '']));
      const readme = join(dir, 'README.md');
      const picture = existsSync(readme) ? /!\[[^\]]*\]\(([^)]+)\)/.exec(read(readme))?.[1] : undefined;
      return {
        id: field(manifest, 'id'),
        version: field(manifest, 'version'),
        package: field(manifest, 'package') ?? 'shared',
        name: text(field(manifest, 'name')),
        description: text(field(manifest, 'description')),
        permissions: list(manifest, 'permissions'),
        dependsOn: list(manifest, 'dependsOn'),
        folder,
        readme: existsSync(readme),
        icon: existsSync(join(dir, 'icon.svg')) ? `${folder}/icon.svg` : PLUGIN_ICON,
        screenshot: picture ? join(folder, picture).replaceAll('\\', '/') : undefined,
      };
    })
    .sort((a, b) => a.id.localeCompare(b.id));
}

/** The packages' names and texts in both languages, from the app's messages. */
export function readPackages(root = '.') {
  const messages = Object.fromEntries(LANGUAGES.map((language) => [language, json(join(root, 'src/shared/i18n', `${language}.json`))]));
  const ids = Object.keys(messages.en.plugins.packages);
  return ids.map((id) => ({
    id,
    ...Object.fromEntries(
      ['name', 'text'].map((key) => [
        key,
        Object.fromEntries(LANGUAGES.map((language) => [language, messages[language].plugins.packages[id]?.[key] ?? ''])),
      ]),
    ),
  }));
}

/** Writes the catalog and the screenshots into `site`. */
export function build(site, repository = '', root = '.') {
  const app = json(join(root, 'package.json'));
  /** Copies a file of the repository to the site; returns its path there. */
  const copy = (from, to) => {
    mkdirSync(dirname(join(site, to)), { recursive: true });
    copyFileSync(join(root, from), join(site, to));
    return to;
  };
  const plugins = readPlugins(root).map(({ screenshot, icon, ...plugin }) => ({
    ...plugin,
    icon: copy(icon, `plugins/${plugin.id}/icon.svg`),
    screenshot: screenshot ? copy(screenshot, `plugins/${plugin.id}/screenshot${extname(screenshot)}`) : null,
  }));
  mkdirSync(join(site, 'plugins'), { recursive: true });
  const catalog = { app: app.version, repository, packages: readPackages(root), plugins };
  writeFileSync(join(site, 'plugins/index.json'), `${JSON.stringify(catalog, null, 2)}\n`);
  return catalog;
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const [site, repository = process.env.GITHUB_REPOSITORY ?? ''] = process.argv.slice(2);
  if (!site) {
    console.error('usage: node scripts/plugin-catalog.mjs <site folder> [owner/repository]');
    process.exit(1);
  }
  const { plugins } = build(site, repository);
  console.log(`${plugins.length} plugins in ${join(site, 'plugins/index.json')}`);
}
