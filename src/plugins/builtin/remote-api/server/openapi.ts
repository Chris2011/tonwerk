import type { CommandInfo } from '../protocol';

/** Readable resources: a GET path and the command that answers it. */
export const RESOURCES: Record<string, { command: string; summary: string }> = {
  '/project': { command: 'project.get', summary: 'The open project: title, tempo and meter maps, tracks and notes.' },
  '/library': { command: 'library.list', summary: 'The songs in the library: title, artist, instruments, file name.' },
  '/player': { command: 'tab-player.state', summary: 'What the tab player is doing: song, playing, bar, speed, loop, tracks.' },
};

const ERROR = { $ref: '#/components/schemas/Error' };
const answers = (value: Record<string, unknown> = {}) => ({
  '200': { description: 'Done', content: { 'application/json': { schema: { type: 'object', properties: { value } } } } },
  '400': { description: 'The app refused it (wrong parameters, not possible now)', content: { 'application/json': { schema: ERROR } } },
  '403': {
    description: 'Not from this computer, from another web page, or not allowed by the person at Tonwerk',
    content: { 'application/json': { schema: ERROR } },
  },
  '503': { description: 'No Tonwerk tab is open', content: { 'application/json': { schema: ERROR } } },
});
/** "metronome-ui.setTempo" → "metronome-ui": the plugin (or part of the app) a command belongs to. */
const tagOf = (id: string) => id.split('.')[0]!;

/**
 * The OpenAPI 3.1 description of the remote API, built from the commands of the open app – one path per command that
 * programs may call, with its description and its parameters' JSON Schema – plus the fixed endpoints. Swagger UI
 * (`/api/docs`) shows it; without an open tab only the fixed endpoints are listed.
 */
export function openApi(commands: readonly CommandInfo[], server: string, version: string) {
  const remote = commands.filter((c) => c.remote);
  const paths: Record<string, unknown> = {
    '/health': {
      get: {
        tags: ['api'],
        summary: 'Is the bridge up, and is a Tonwerk tab connected?',
        responses: {
          '200': {
            description: 'Up',
            content: {
              'application/json': { schema: { type: 'object', properties: { ok: { type: 'boolean' }, tab: { type: 'boolean' } } } },
            },
          },
        },
      },
    },
    '/commands': {
      get: {
        tags: ['api'],
        summary: 'The commands of the open app, with their parameters',
        responses: answers({ type: 'array', items: { type: 'object' } }),
      },
    },
  };
  for (const [path, { summary }] of Object.entries(RESOURCES)) {
    paths[path] = { get: { tags: ['resources'], summary, responses: answers() } };
  }
  paths['/library/{id}/file'] = {
    get: {
      tags: ['resources'],
      summary: 'Downloads the stored file of a song (as added: Guitar Pro, MusicXML, MIDI …).',
      parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' }, description: 'Song id (GET /library)' }],
      responses: {
        '200': { description: 'The file', content: { 'application/octet-stream': { schema: { type: 'string', format: 'binary' } } } },
        '400': { description: 'Not in the library', content: { 'application/json': { schema: ERROR } } },
        '503': { description: 'No Tonwerk tab is open', content: { 'application/json': { schema: ERROR } } },
      },
    },
  };
  paths['/screenshot'] = {
    get: {
      tags: ['resources'],
      summary: "A PNG of the tab player's sheet, as it looks (needs a song open in the player).",
      responses: {
        '200': { description: 'The picture', content: { 'image/png': { schema: { type: 'string', format: 'binary' } } } },
        '400': { description: 'No song open', content: { 'application/json': { schema: ERROR } } },
        '503': { description: 'No Tonwerk tab is open', content: { 'application/json': { schema: ERROR } } },
      },
    },
  };
  for (const command of remote) {
    paths[`/commands/${command.id}`] = {
      post: {
        tags: [tagOf(command.id)],
        operationId: command.id,
        summary: command.description ?? command.id,
        description: command.enabled ? undefined : 'Not available right now in the app.',
        ...(command.params ? { requestBody: { required: true, content: { 'application/json': { schema: command.params } } } } : {}),
        responses: answers(),
      },
    };
  }
  return {
    openapi: '3.1.0',
    info: {
      title: 'Tonwerk remote API',
      version,
      description:
        'Runs the commands of the open Tonwerk tab – the same ones as its buttons, the command list and the shortcuts, with undo. Only from this computer; from elsewhere with a token (TONWERK_REMOTE_TOKEN). The first call of a program waits until the person at Tonwerk allows it.',
    },
    servers: [{ url: `${server}/api` }],
    paths,
    components: {
      schemas: {
        Error: {
          type: 'object',
          properties: {
            error: {
              type: 'object',
              properties: { code: { type: 'string' }, message: { type: 'string' }, params: { type: 'object' } },
              required: ['code', 'message'],
            },
          },
        },
      },
    },
  };
}
