#!/usr/bin/env node
/**
 * MCP over stdio, for clients that cannot talk HTTP: passes every JSON-RPC line from stdin to the bridge's `/mcp` and
 * writes the answers to stdout. The bridge (`npm run dev`, or the package: `tonwerk-bridge mcp`) and one open Tonwerk
 * tab must be running.
 *
 *   node src/plugins/builtin/remote-api/server/mcpStdio.mjs                 (dev server at http://localhost:5173)
 *   TONWERK_URL=http://localhost:5174 node src/plugins/builtin/remote-api/server/mcpStdio.mjs
 *
 * From another computer set TONWERK_REMOTE_TOKEN as well – it is sent as the bearer token.
 */
import { createInterface } from 'node:readline';

const endpoint = `${(process.env.TONWERK_URL ?? 'http://localhost:5173').replace(/\/$/, '')}/mcp`;
const token = process.env.TONWERK_REMOTE_TOKEN;
/** The client this speaks for, once it has introduced itself: Tonwerk asks the person about it by that name. */
let client = 'mcp-stdio';
const write = (message) => process.stdout.write(`${JSON.stringify(message)}\n`);

async function forward(line) {
  let message;
  try {
    message = JSON.parse(line);
  } catch {
    write({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
    return;
  }
  const name = message?.method === 'initialize' && String(message.params?.clientInfo?.name ?? '').replace(/[^\w.@-]+/g, '-');
  client = name || client;
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': client,
        Accept: 'application/json, text/event-stream',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(message),
    });
    if (response.status !== 202) {
      write(await response.json());
    }
  } catch (error) {
    // notifications get no answer
    if (message?.id !== undefined) {
      const reason = error?.cause?.code ?? error?.message ?? error;
      write({
        jsonrpc: '2.0',
        id: message.id,
        error: { code: -32000, message: `Tonwerk is not reachable at ${endpoint} – start it first (${reason})` },
      });
    }
  }
}

createInterface({ input: process.stdin }).on('line', (line) => line.trim() && void forward(line));
