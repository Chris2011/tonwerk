#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { serveTonwerk } from './standalone';

/** Fixed: the browser keeps songs by address, so another port is another, empty Tonwerk. */
const PORT = '5380';
const HELP = `Tonwerk on this computer, open to programs and AI agents.

  tonwerk-bridge [--port ${PORT}]       starts it; open the address it prints in a browser
  tonwerk-bridge mcp [--port ${PORT}]   MCP over stdio, for AI clients without HTTP (Tonwerk must be running)
`;

const here = import.meta.dirname;
const fail = (message: string) => {
  console.error(message);
  process.exit(1);
};
const read = () => {
  try {
    return parseArgs({
      allowPositionals: true,
      options: { port: { type: 'string', default: PORT }, help: { type: 'boolean', short: 'h' } },
    });
  } catch (error) {
    return fail(`${(error as Error).message}\n\n${HELP}`);
  }
};
const { values, positionals } = read();
const port = Number(values.port);
const url = `http://localhost:${port}`;

if (values.help) {
  console.log(HELP);
} else if (!Number.isInteger(port) || port < 1 || port > 65_535) {
  fail(`--port ${values.port}: a port is a number from 1 to 65535.`);
} else if (positionals[0] === 'mcp') {
  process.env.TONWERK_URL ??= url;
  await import(/* @vite-ignore */ `${'./mcpStdio.mjs'}`);
} else if (positionals.length) {
  fail(`Unknown "${positionals[0]}".\n\n${HELP}`);
} else {
  const { version } = JSON.parse(readFileSync(join(here, 'package.json'), 'utf8')) as { version: string };
  try {
    await serveTonwerk({ app: join(here, 'app'), docs: join(here, 'docs'), version, port });
    console.log(`Tonwerk ${version} runs at ${url} – open it in a browser and keep the tab open.
Programs: ${url}/api/docs · AI agents (MCP): ${url}/mcp · set-up: ${url}/remote-api
Ctrl+C ends it.`);
  } catch (error) {
    const busy = (error as NodeJS.ErrnoException).code === 'EADDRINUSE';
    fail(busy ? `Port ${port} is in use – does Tonwerk run already? Otherwise choose another with --port.` : String(error));
  }
}
