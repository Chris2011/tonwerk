/** The settings (`opcodes`) of a region, by name in small letters. */
export type Opcodes = Record<string, string>;
export interface SfzRegion {
  /** Its own and those of the headers above it. */
  own: Opcodes;
  /** Of the `<control>` header: where the samples are, keys moved, controllers set. */
  control: Opcodes;
}

/** What stands above a region, from the top. A new one empties those below it. */
const LEVELS = ['global', 'master', 'group'] as const;
/** Files that name each other in a circle end here. */
const DEEPEST = 10;

const folderOf = (path: string) => path.slice(0, path.lastIndexOf('/') + 1);
/** A path as written in a file in `folder`, from the top of the archive: `../Samples\A.wav` → `Samples/A.wav`. */
export function resolvePath(folder: string, path: string): string {
  const parts: string[] = [];
  for (const part of `${folder}${path}`.replaceAll('\\', '/').split('/')) {
    if (part === '..') {
      parts.pop();
    } else if (part && part !== '.') {
      parts.push(part);
    }
  }
  return parts.join('/');
}

/** The text of a file with its `#include`s in place, its `#define`s filled in and its comments gone. */
async function wholeText(
  path: string,
  read: (path: string) => Promise<string | undefined>,
  included: Set<string>,
  folder = folderOf(path),
  names = new Map<string, string>(),
  depth = 0,
): Promise<string> {
  const text = ((await read(path)) ?? '').replace(/\/\*[\s\S]*?\*\//g, ' ');
  const lines: string[] = [];
  for (const raw of text.split(/\r\n?|\n/)) {
    // the longest name first: $KEY must not take a piece of $KEYS
    const fill = (line: string) =>
      line.includes('$')
        ? [...names.keys()].sort((a, b) => b.length - a.length).reduce((s, name) => s.replaceAll(name, names.get(name)!), line)
        : line;
    const line = raw.replace(/\/\/.*$/, '').replace(/#define\s+(\$\w+)\s+(\S+)/g, (_all, name: string, value: string) => {
      names.set(name, fill(value));
      return '';
    });
    const include = /#include\s+"([^"]+)"/.exec(line);
    if (include && depth < DEEPEST) {
      // from the folder of the first file on, wherever the line stands
      const other = resolvePath(folder, fill(include[1]!));
      included.add(other.toLowerCase());
      lines.push(await wholeText(other, read, included, folder, names, depth + 1));
    } else {
      lines.push(fill(line));
    }
  }
  return lines.join('\n');
}

/**
 * The regions of an `.sfz` file: a text of `<headers>` and `name=value` settings, where a region has those of the headers
 * above it too. Written after the public description of the format (sfzformat.com). `included` gets the files it takes in.
 */
export async function readSfzText(
  path: string,
  read: (path: string) => Promise<string | undefined>,
  included = new Set<string>(),
): Promise<SfzRegion[]> {
  const text = await wholeText(path, read, included);
  const regions: SfzRegion[] = [];
  const above: Record<(typeof LEVELS)[number], Opcodes> = { global: {}, master: {}, group: {} };
  let control: Opcodes = {};
  let current: Opcodes = {};
  // a value ends where the next setting begins: names of samples may have spaces
  for (const [, header, name, value] of text.matchAll(/<(\w+)>|(\w+)=(.*?)(?=\s+\w+=|\s*<\w+>|\s*$)/gm)) {
    if (name) {
      current[name.toLowerCase()] = value!.trim();
      continue;
    }
    current = {};
    const level = LEVELS.indexOf(header as (typeof LEVELS)[number]);
    if (header === 'region') {
      regions.push({ own: Object.assign(current, above.global, above.master, above.group), control });
    } else if (header === 'control') {
      control = current = { ...control, default_path: '' };
    } else if (level >= 0) {
      LEVELS.slice(level).forEach((l) => (above[l] = {}));
      current = above[LEVELS[level]!];
    }
  }
  return regions;
}
