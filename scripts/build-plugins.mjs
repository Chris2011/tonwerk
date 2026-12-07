// Builds the plugin packages in plugins/<id>/ (ADR-006): `npm run plugins:build [-- <id> …]` (all without ids).
// Each becomes an installable folder plugins/<id>/dist/:
//
//   plugin.js     src/index.ts as one ES module (its pages and texts inside); its imports of the modules the app
//                 shares – vue, vue-i18n, vue-router, @/plugin-api, @/shared/ui – stay imports, the app points them
//                 at its own modules when it loads the package
//   style.css     its styles, if it has any of its own
//   package.json  name, version, description, licence and the "tonwerk" field
//   icon.svg, README.md, CHANGELOG.md
//
// Put the folder online (or `npx vite preview --outDir plugins/<id>/dist`) and install it with its address on the
// plugins page. Packages build with the app's packages: they have no node_modules of their own.
import { copyFileSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import vue from '@vitejs/plugin-vue';
import { build } from 'vite';

/** The modules the app shares (src/plugin-host/sharedModules.ts): never bundled into a package. */
export const SHARED = ['vue', 'vue-i18n', 'vue-router', '@/plugin-api', '@/shared/ui'];
const PLUGINS = resolve('plugins');

/** The folders in plugins/ that are packages: a package.json with a "tonwerk" field. */
export function packages(root = PLUGINS) {
  return readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(root, entry.name, 'package.json')))
    .map((entry) => ({ dir: join(root, entry.name), manifest: JSON.parse(readFileSync(join(root, entry.name, 'package.json'), 'utf8')) }))
    .filter(({ manifest }) => manifest.tonwerk?.id);
}

async function buildPackage({ dir, manifest }) {
  const outDir = join(dir, 'dist');
  await build({
    configFile: false,
    root: dir,
    logLevel: 'warn',
    plugins: [vue()],
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    build: {
      outDir,
      emptyOutDir: true,
      lib: {
        entry: join(dir, 'src/index.ts'),
        formats: ['es'],
        fileName: () => manifest.tonwerk.main ?? 'plugin.js',
        cssFileName: 'style',
      },
      rolldownOptions: { external: SHARED, output: { codeSplitting: false } },
    },
  });
  const { name, version, description, license, tonwerk } = manifest;
  writeFileSync(join(outDir, 'package.json'), `${JSON.stringify({ name, version, description, license, tonwerk }, null, 2)}\n`);
  for (const file of ['icon.svg', 'README.md', 'CHANGELOG.md']) {
    if (existsSync(join(dir, file))) {
      copyFileSync(join(dir, file), join(outDir, file));
    }
  }
  console.log(`${tonwerk.id} ${version} → ${outDir}`);
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const wanted = process.argv.slice(2);
  const chosen = packages().filter(({ manifest }) => !wanted.length || wanted.includes(manifest.tonwerk.id));
  if (wanted.length && chosen.length !== wanted.length) {
    console.error(`Unknown package among: ${wanted.join(', ')}`);
    process.exit(1);
  }
  for (const pkg of chosen) {
    await buildPackage(pkg);
  }
}
