// The plugin catalog for GitHub Pages (ADR-006) – the plugins to install, not the ones the app ships:
//
//   node scripts/plugin-catalog.mjs <site folder> [owner/repository] [--builds]
//       Writes <site>/plugins/index.json: every plugin package of plugins/ whose installable folder is in
//       <site>/plugins/<id>/latest/ (in CI: its newest release, unpacked) – with that version, its package, permissions,
//       dependencies, name and description in English and German, its icon and screenshot (the first picture in its
//       README.md) copied next to it – and the community plugins of plugins/community.json. With --builds a package
//       without a release takes its local build (plugins/<id>/dist/, `npm run plugins:build`): the portal's preview.
//       The repository defaults to GITHUB_REPOSITORY (set in GitHub Actions): the portal links to its files there.
//   node scripts/plugin-catalog.mjs newest < tags
//       Prints "<id> <version>" for the newest version of each package among the release tags (<id>-v<version>).
//
// The manifests are read as text, not run: they import Vue files and the app. test/unit/pluginCatalog.test.ts checks
// the result.
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';

const PACKAGES = 'plugins';
/** The icon of a plugin without one of its own. */
const PLUGIN_ICON = 'src/plugin-host/plugin-icon.svg';
/** Not in the catalog: the example is for development. */
const SKIP = new Set(['example']);
const LANGUAGES = ['en', 'de'];
const ID = /^[a-z0-9][a-z0-9-]*(\.[a-z0-9-]+)*$/;

// Windows checkouts may have CRLF line ends (core.autocrlf)
const read = (path) => readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
const json = (path) => JSON.parse(read(path));
/** The text at a dotted key ("tuner.name") in a messages object. */
const lookup = (messages, key) => key.split('.').reduce((node, part) => node?.[part], messages);
const field = (manifest, name) => new RegExp(`\\b${name}: '([^']+)'`).exec(manifest)?.[1];
const list = (manifest, name) =>
  [...(new RegExp(`\\b${name}: \\[([^\\]]*)\\]`).exec(manifest)?.[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1]);
const versionParts = (version) => version.split(/[.-]/).map((part) => Number(part) || 0);
const newer = (a, b) => {
  const [x, y] = [versionParts(a), versionParts(b)];
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if ((x[i] ?? 0) !== (y[i] ?? 0)) {
      return (x[i] ?? 0) > (y[i] ?? 0);
    }
  }
  return false;
};

/** The plugin packages in plugins/, read from their sources; sorted by id. */
export function readPlugins(root = '.') {
  return readdirSync(join(root, PACKAGES), { withFileTypes: true })
    .filter((e) => e.isDirectory() && !SKIP.has(e.name) && existsSync(join(root, PACKAGES, e.name, 'package.json')))
    .map(({ name }) => {
      const folder = `${PACKAGES}/${name}`;
      const index = read(join(root, folder, 'src/index.ts'));
      const manifest = /manifest: \{([\s\S]*?)\n {2}\}/.exec(index)?.[1] ?? '';
      const messages = Object.fromEntries(
        LANGUAGES.map((language) => [language, json(join(root, folder, 'src/i18n', `${language}.json`))]),
      );
      const text = (key) => Object.fromEntries(LANGUAGES.map((language) => [language, lookup(messages[language], key) ?? '']));
      const readme = join(root, folder, 'README.md');
      const picture = existsSync(readme) ? /!\[[^\]]*\]\(([^)]+)\)/.exec(read(readme))?.[1] : undefined;
      return {
        id: field(manifest, 'id'),
        package: field(manifest, 'package') ?? 'shared',
        name: text(field(manifest, 'name')),
        description: text(field(manifest, 'description')),
        permissions: list(manifest, 'permissions'),
        dependsOn: list(manifest, 'dependsOn'),
        folder,
        readme: existsSync(readme),
        icon: existsSync(join(root, folder, 'icon.svg')) ? `${folder}/icon.svg` : PLUGIN_ICON,
        screenshot: picture ? join(folder, picture).replaceAll('\\', '/') : undefined,
      };
    })
    .sort((a, b) => a.id.localeCompare(b.id));
}

/** The instrument packages' names and texts in both languages, from the app's messages. */
export function readPackages(root = '.') {
  const messages = Object.fromEntries(LANGUAGES.map((language) => [language, json(join(root, 'src/shared/i18n', `${language}.json`))]));
  return Object.keys(messages.en.plugins.packages).map((id) => ({
    id,
    ...Object.fromEntries(
      ['name', 'text'].map((key) => [
        key,
        Object.fromEntries(LANGUAGES.map((language) => [language, messages[language].plugins.packages[id]?.[key] ?? ''])),
      ]),
    ),
  }));
}

/** A text in both languages: `{ en, de }`, or one string for both. */
const texts = (value) =>
  Object.fromEntries(
    LANGUAGES.map((language) => [
      language,
      String(typeof value === 'object' && value ? (value[language] ?? value.en ?? '') : (value ?? '')),
    ]),
  );

/**
 * The community plugins of plugins/community.json, checked: an id, a name and an https address of the package folder
 * each – a list others add to by pull request, so nothing in it is trusted further.
 */
export function readCommunity(root = '.') {
  const path = join(root, PACKAGES, 'community.json');
  const entries = existsSync(path) ? json(path) : [];
  if (!Array.isArray(entries)) {
    throw new Error('plugins/community.json: a list of plugins');
  }
  return entries.map((entry, i) => {
    let url;
    try {
      url = new URL(String(entry.url));
    } catch {
      url = undefined;
    }
    if (!ID.test(String(entry.id)) || !entry.name || url?.protocol !== 'https:') {
      throw new Error(`plugins/community.json, entry ${i + 1}: needs an id, a name and an https url of the package folder`);
    }
    const homepage = entry.homepage && String(entry.homepage).startsWith('https://') ? String(entry.homepage) : undefined;
    return {
      id: String(entry.id),
      source: 'community',
      package: 'community',
      name: texts(entry.name),
      description: texts(entry.description),
      author: entry.author ? String(entry.author) : undefined,
      homepage,
      url: url.href.replace(/\/?$/, '/'),
    };
  });
}

/** Writes the catalog into `site`, next to the packages' folders in site/plugins/<id>/latest/. */
export function build(site, repository = '', root = '.', { builds = false } = {}) {
  const app = json(join(root, 'package.json'));
  /** Copies a file of the repository to the site; returns its path there. */
  const copy = (from, to) => {
    mkdirSync(dirname(join(site, to)), { recursive: true });
    copyFileSync(join(root, from), join(site, to));
    return to;
  };
  const plugins = readPlugins(root).flatMap(({ screenshot, icon, ...plugin }) => {
    const latest = join(site, 'plugins', plugin.id, 'latest');
    const local = join(root, plugin.folder, 'dist');
    if (builds && !existsSync(join(latest, 'package.json')) && existsSync(join(local, 'package.json'))) {
      cpSync(local, latest, { recursive: true });
    }
    if (!existsSync(join(latest, 'package.json'))) {
      return [];
    }
    return [
      {
        ...plugin,
        source: 'tonwerk',
        version: json(join(latest, 'package.json')).version,
        url: `plugins/${plugin.id}/latest/`,
        icon: copy(icon, `plugins/${plugin.id}/icon.svg`),
        screenshot: screenshot ? copy(screenshot, `plugins/${plugin.id}/screenshot${extname(screenshot)}`) : null,
      },
    ];
  });
  // community plugins show the general icon and no picture; their package says the rest once installed
  const community = readCommunity(root).map((plugin) => ({
    ...plugin,
    version: null,
    permissions: [],
    dependsOn: [],
    icon: copy(PLUGIN_ICON, 'plugins/plugin.svg'),
    screenshot: null,
  }));
  const packages = [...readPackages(root), ...(community.length ? [{ id: 'community', name: texts('Community'), text: texts('') }] : [])];
  mkdirSync(join(site, 'plugins'), { recursive: true });
  const catalog = { app: app.version, repository, packages, plugins: [...plugins, ...community] };
  writeFileSync(join(site, 'plugins/index.json'), `${JSON.stringify(catalog, null, 2)}\n`);
  return catalog;
}

/** The newest version of each package among release tags (`<id>-v<version>`; the app's are `v<version>`). */
export function newest(tags) {
  const versions = {};
  for (const tag of tags) {
    const match = /^([a-z0-9][a-z0-9.-]*)-v(\d+\.\d+\.\d+(?:-[\w.]+)?)$/.exec(tag.trim());
    if (match && (!versions[match[1]] || newer(match[2], versions[match[1]]))) {
      versions[match[1]] = match[2];
    }
  }
  return versions;
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const args = process.argv.slice(2);
  const builds = args.includes('--builds');
  const [site, repository = process.env.GITHUB_REPOSITORY ?? ''] = args.filter((arg) => arg !== '--builds');
  if (site === 'newest') {
    const found = newest(readFileSync(0, 'utf8').split('\n'));
    console.log(
      Object.entries(found)
        .map(([id, version]) => `${id} ${version}`)
        .join('\n'),
    );
  } else if (site) {
    const { plugins } = build(site, repository, '.', { builds });
    console.log(`${plugins.length} plugins in ${join(site, 'plugins/index.json')}`);
  } else {
    console.error('usage: node scripts/plugin-catalog.mjs <site folder> [owner/repository] [--builds] | newest < tags');
    process.exit(1);
  }
}
