import type { CommandInfo } from '@/plugin-api';
import type { ToolSpec } from './chat';

/** Clients accept only [A-Za-z0-9_-] in tool names: "metronome-ui.setTempo" → "metronome-ui_setTempo". */
export const toolName = (command: string) => command.replaceAll('.', '_');

/** Writes music as text, which can be checked and heard before. */
export const PATTERNS = 'live-coding.add';

/** The command that writes a whole song for the band. */
export const SONG = 'session-players.song';
/** Write a tune for words, and chords for a tune. */
export const TUNE = 'songwriting.tune';
export const CHORDS = 'songwriting.chords';
/** Makes the open song easier to play. */
export const SIMPLER = 'songwriting.simplify';

/** Told to the model with music that cannot be read. */
export const PATTERN_RULES =
  'Each line is a part, a colon and its steps, nothing around it, such as "bass: a a e a | f f c f". Notes are c d e f g a b, with # or b behind them, without octave numbers, chords stand in quotes such as "Am". Send all of it again.';

/** Music as small models like to write it: line ends as signs, lines in brackets, quotes or a
 * list, notes with octave numbers, the tempo apart. */
export const tidyPatterns = ({ text, tempo }: Record<string, unknown>) =>
  `${Number(tempo) && !/tempo\s*:/i.test(String(text)) ? `tempo: ${Number(tempo)}\n` : ''}${String(text ?? '')}`
    .replaceAll('\\n', '\n')
    .split('\n')
    .map((line) => {
      const [, open, rest] = /^[\s\-*`"']*(\(?)\s*([a-z]+\s*:.*?)[\s`"',;]*$/i.exec(line) ?? [];
      const whole = rest === undefined ? line.trim() : open && rest.endsWith(')') ? rest.slice(0, -1) : rest;
      return whole.replace(/^percussion(?=\s*:)/i, 'drums').replace(/(?<![\w"])([a-g][#b]?)[1-7](?!\w)/gi, '$1');
    })
    .filter((line) => line && !line.startsWith('```'))
    .join('\n');

/** The parts patterns are for: "drums", "bass". */
const partsOf = (text: unknown) =>
  new Set([...String(text).matchAll(/^\s*([a-z]+)\s*:/gim)].map((m) => m[1]!.toLowerCase()).filter((p) => p !== 'tempo'));
/** Patterns sent after others are a change of them, when one has all parts of the other; else they come on top. */
export function isChange(before: unknown, now: unknown): boolean {
  const [a, b] = [partsOf(before), partsOf(now)];
  return [...a].every((p) => b.has(p)) || [...b].every((p) => a.has(p));
}

/** A song, or words for a tune, as small models like to send them: line ends as signs, numbers in quotes, what is left open as null or empty. */
export const tidySong = (given: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(given)
      .filter(([, value]) => value !== null && value !== '')
      .map(([key, value]) => {
        const text = Array.isArray(value) ? value.join('\n') : value;
        return [key, key === 'tempo' ? Number(value) : typeof text === 'string' ? text.replaceAll('\\n', '\n') : text];
      }),
  );

/**
 * Always offered. All of Tonwerk's commands together are more than a local model can keep in mind (some 20,000 tokens,
 * it has 8,000) and take minutes to read without a graphics card; the others it looks up with `FIND`.
 */
const ALWAYS = new Set([
  PATTERNS,
  SONG,
  TUNE,
  CHORDS,
  SIMPLER,
  'session-players.play',
  'project.get',
  'project.new',
  'project.rename',
  'project.setTempo',
  'song.play',
  'song.stop',
  'library.list',
  'tab-player.state',
]);
/** So few are all offered. */
const FEW = 16;
/** Results of one look-up, and how many looked-up tools stay on offer: the latest. */
const FOUND = 6;
const KEPT = 12;

/** The tool to look up others; not a command. */
export const FIND = 'find_tools';
const FIND_SPEC: ToolSpec = {
  name: FIND,
  description:
    'Finds more tools by what they do, when none of the others fits. Query: a few English words such as "metronome tempo", "open song", "export file", "mute track". The tools it names can be used afterwards.',
  parameters: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] },
};

/** "setTempo" and "tempos" both hold "tempo": words of four letters or more match by their beginning. */
const words = (text: string) =>
  text
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2);
const alike = (a: string, b: string) => a === b || (Math.min(a.length, b.length) > 3 && (a.startsWith(b) || b.startsWith(a)));

/** The commands for an English query, best first; a word in the id counts more than one in the description. */
export function findCommands(query: string, commands: readonly CommandInfo[]): CommandInfo[] {
  const wanted = [...new Set(words(query))];
  return commands
    .map((command) => {
      const [id, text] = [words(command.id), words(command.description ?? '')];
      const has = (list: string[], word: string) => list.some((w) => alike(w, word));
      return { command, score: wanted.reduce((sum, w) => sum + (has(id, w) ? 3 : 0) + (has(text, w) ? 1 : 0), 0) };
    })
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, FOUND)
    .map((hit) => hit.command);
}

/** The tools the model is offered: the usual ones, and those it has looked up in this chat. */
export function createTools(list: () => CommandInfo[]) {
  let found: string[] = [];
  const usable = () => list().filter((c) => c.remote && c.enabled && !c.id.startsWith('ai-assistant.'));
  return {
    offer(): { specs: ToolSpec[]; commands: Map<string, CommandInfo> } {
      const all = usable();
      const few = all.length <= FEW;
      const offered = few ? all : all.filter((c) => ALWAYS.has(c.id) || found.includes(c.id));
      const specs = offered.map((c) => ({
        name: toolName(c.id),
        description: c.description ?? c.id,
        parameters: c.params ?? { type: 'object', properties: {} },
      }));
      // a model may call what it only remembers from a look-up long ago: every command it may use is known
      return { specs: few ? specs : [...specs, FIND_SPEC], commands: new Map(all.map((c) => [toolName(c.id), c])) };
    },
    /** Looks tools up, offers them from now on, and says which. */
    find(query: string): string {
      const hits = findCommands(query, usable());
      const ids = hits.map((c) => c.id);
      found = [...found.filter((id) => !ids.includes(id)), ...ids].slice(-KEPT);
      return hits.length
        ? `You can use these now:\n${hits.map((c) => `${toolName(c.id)}: ${(c.description ?? c.id).slice(0, 160)}`).join('\n')}`
        : 'Nothing found. Try other words, or tell the user that you cannot do this.';
    },
    forget: () => (found = []),
  };
}
