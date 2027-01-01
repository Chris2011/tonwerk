import type { CommandRegistry } from '@/commands/registry';
import type { ProjectStore } from '@/project/projectStore';
import { toBase64 } from '@/shared/base64';
import type { Disposable } from '@/shared/events';
import { formats, writeSong } from './formats';

/** The open song as a file, for programs that build one from outside: in the app “Save as …” does it. */
export function registerFormatCommands(commands: CommandRegistry, store: ProjectStore): Disposable[] {
  return [
    commands.register({
      id: 'project.export',
      title: 'commands.projectExport',
      palette: false,
      readOnly: true,
      description: 'The open project as a file for other programs, e.g. `midi`, `musicxml` or `guitar-pro`: its notes, not its sound.',
      params: {
        type: 'object',
        properties: {
          format: {
            type: 'string',
            // plugins bring the formats: read anew each time the commands are listed
            get enum() {
              return formats.filter((f) => f.write).map((f) => f.id);
            },
          },
        },
        required: ['format'],
      },
      run: async (p: { format: string }) => {
        const { data, extension } = await writeSong(JSON.parse(JSON.stringify(store.project)), String(p?.format));
        // what file systems refuse in a name
        const name = store.project.title.replace(/[\\/:*?"<>|\s]+/g, ' ').trim() || 'Song';
        return { name: `${name}.${extension}`, type: data.type, base64: toBase64(await data.arrayBuffer()) };
      },
    }),
  ];
}
