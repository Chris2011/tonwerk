import { describe, expect, it, vi } from 'vitest';
import { LIST, type CommandInfo } from '@/plugins/builtin/remote-api/protocol';
import { createMcp, type Ask } from '@/plugins/builtin/remote-api/server/mcp';

const COMMANDS: CommandInfo[] = [
  {
    id: 'metronome-ui.setTempo',
    title: 'x',
    description: 'Sets the tempo',
    params: { type: 'object', properties: { bpm: { type: 'number' } } },
    remote: true,
    readOnly: false,
    enabled: true,
  },
  { id: 'project.get', title: 'x', remote: true, readOnly: true, enabled: true },
  { id: 'library.add', title: 'x', remote: false, readOnly: false, enabled: true },
];

/** A tab that lists COMMANDS and records what it was asked to run. */
function fakeTab() {
  const ran: { command: string; params?: unknown }[] = [];
  const ask: Ask = async (command, params) => {
    if (command === LIST) {
      return { id: '1', ok: true, value: COMMANDS };
    }
    ran.push({ command, params });
    return params && (params as { bpm: number }).bpm > 250
      ? { id: '1', ok: false, error: { code: 'metronome-ui.tempo', message: 'Too fast' } }
      : { id: '1', ok: true, value: command === 'project.get' ? { title: 'Song' } : undefined };
  };
  return { ask, ran };
}
const noFile = () => '';
const call = (id: number, method: string, params?: object) => ({ jsonrpc: '2.0', id, method, params });

describe('MCP server of the remote API', () => {
  it('answers initialize with its tools capability and the asked protocol version', async () => {
    const mcp = createMcp(fakeTab().ask, noFile);
    expect(await mcp.handle(call(1, 'initialize', { protocolVersion: '2025-06-18' }))).toMatchObject({
      id: 1,
      result: { protocolVersion: '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'tonwerk' } },
    });
    expect(await mcp.handle(call(2, 'initialize', { protocolVersion: '1999-01-01' }))).toMatchObject({
      result: { protocolVersion: '2025-11-25' },
    });
  });

  it('lists one tool per offered command, named without dots', async () => {
    const answer = (await createMcp(fakeTab().ask, noFile).handle(call(1, 'tools/list'))) as { result: { tools: { name: string }[] } };
    expect(answer.result.tools.map((t) => t.name)).toEqual(['metronome-ui_setTempo', 'project_get']);
    expect(answer.result.tools[1]).toMatchObject({ inputSchema: { type: 'object', properties: {} } });
  });

  it('runs a tool as its command; a refusal comes back as a tool error', async () => {
    const tab = fakeTab();
    const mcp = createMcp(tab.ask, noFile);
    expect(await mcp.handle(call(1, 'tools/call', { name: 'metronome-ui_setTempo', arguments: { bpm: 120 } }))).toMatchObject({
      result: { content: [{ type: 'text', text: '{"ok":true}' }] },
    });
    expect(await mcp.handle(call(2, 'tools/call', { name: 'project_get', arguments: {} }))).toMatchObject({
      result: { content: [{ text: '{"title":"Song"}' }] },
    });
    // a command without parameters gets none, not the client's {}
    expect(tab.ran).toEqual([
      { command: 'metronome-ui.setTempo', params: { bpm: 120 } },
      { command: 'project.get', params: undefined },
    ]);
    expect(await mcp.handle(call(3, 'tools/call', { name: 'metronome-ui_setTempo', arguments: { bpm: 999 } }))).toMatchObject({
      result: { isError: true, content: [{ text: 'metronome-ui.tempo: Too fast' }] },
    });
    expect(await mcp.handle(call(4, 'tools/call', { name: 'library_add' }))).toMatchObject({ result: { isError: true } });
  });

  it('gives a picture as an image and another file as a note with its address', async () => {
    const files: Record<string, unknown> = {
      'tab-player.screenshot': { name: 'Riff.png', type: 'image/png', base64: 'iVBORw0KGgo=' },
      'library.file': { name: 'riff.gp', type: '', base64: 'AAA=' },
    };
    const commands = Object.keys(files).map((id) => ({ id, title: 'x', remote: true, readOnly: true, enabled: true }));
    const offer = vi.fn(() => 'http://localhost/api/files/1');
    const mcp = createMcp(
      async (command) => (command === LIST ? { id: '1', ok: true, value: commands } : { id: '1', ok: true, value: files[command] }),
      offer,
    );
    expect(await mcp.handle(call(1, 'tools/call', { name: 'tab-player_screenshot' }))).toMatchObject({
      result: { content: [{ type: 'image', mimeType: 'image/png', data: 'iVBORw0KGgo=' }] },
    });
    const note = (await mcp.handle(call(2, 'tools/call', { name: 'library_file' }))) as { result: { content: { text: string }[] } };
    expect(JSON.parse(note.result.content[0]!.text)).toEqual({
      name: 'riff.gp',
      type: '',
      bytes: 2,
      download: 'http://localhost/api/files/1',
    });
    expect(offer).toHaveBeenCalledExactlyOnceWith(files['library.file']);
  });

  it('says when no tab is open, ignores notifications and refuses what is no JSON-RPC', async () => {
    const mcp = createMcp(async () => 'no-tab', noFile);
    expect(await mcp.handle(call(1, 'tools/call', { name: 'project_get' }))).toMatchObject({
      result: { isError: true, content: [{ text: expect.stringMatching(/No Tonwerk tab/) }] },
    });
    expect(await mcp.handle({ jsonrpc: '2.0', method: 'notifications/initialized' })).toBeNull();
    expect(await mcp.handle({ id: 1, method: 'ping' })).toMatchObject({ error: { code: -32600 } });
    expect(await mcp.handle(call(2, 'nope'))).toMatchObject({ error: { code: -32601 } });
  });
});
