// Builds the Node package `tonwerk-bridge` into dist-bridge/ (`npm run bridge:build`): Tonwerk with its remote API, without the
// dev server. Each release has it as tonwerk-bridge.tgz (`npm pack`).
//
//   cli.js, mcpStdio.mjs   the program (src/plugins/builtin/remote-api/server/), no dependencies
//   app/                   the built app, with the remote control and the plugin packages (mode `bridge`)
//   docs/                  Swagger UI's files
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { build } from 'vite';

const OUT = 'dist-bridge';
const PLUGIN = 'src/plugins/builtin/remote-api';
const { version, license } = JSON.parse(readFileSync('package.json', 'utf8'));

rmSync(OUT, { recursive: true, force: true });
await build({ mode: 'bridge', base: '/', logLevel: 'warn', build: { outDir: join(OUT, 'app') } });
await build({
  configFile: false,
  logLevel: 'warn',
  publicDir: false,
  build: {
    ssr: join(PLUGIN, 'server/cli.ts'),
    outDir: OUT,
    emptyOutDir: false,
    target: 'node20',
    rolldownOptions: { output: { entryFileNames: 'cli.js' } },
  },
});

const swagger = dirname(createRequire(import.meta.url).resolve('swagger-ui-dist/package.json'));
mkdirSync(join(OUT, 'docs'));
for (const file of [
  'swagger-ui.css',
  'swagger-ui-bundle.js',
  'swagger-ui-standalone-preset.js',
  'LICENSE',
  'NOTICE',
  'swagger-ui-bundle.js.LICENSE.txt',
  'swagger-ui-standalone-preset.js.LICENSE.txt',
]) {
  cpSync(join(swagger, file), join(OUT, 'docs', file));
}
for (const file of [join(PLUGIN, 'server/mcpStdio.mjs'), join(PLUGIN, 'README.md'), 'LICENSE', 'NOTICE']) {
  cpSync(file, join(OUT, file.split(/[\\/]/).at(-1)));
}
const manifest = {
  name: 'tonwerk-bridge',
  version,
  description: 'Tonwerk on your computer, open to programs and AI agents (REST, OpenAPI, MCP).',
  license,
  repository: 'github:Chris2011/tonwerk',
  type: 'module',
  bin: { 'tonwerk-bridge': 'cli.js' },
  engines: { node: '>=20.11' },
};
writeFileSync(join(OUT, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`tonwerk-bridge ${version} → ${OUT}`);
