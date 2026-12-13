import type { CommandRegistry, JsonSchema } from '@/commands/registry';
import { AppError } from '@/shared/errors';
import type { Disposable } from '@/shared/events';
import type { ProjectStore } from './projectStore';
import { newId } from './schema';
import { timelineOf } from './timeline';
import type { Section } from './types';

const BAR = { type: 'integer', minimum: 0, description: 'Zero-based bar' } satisfies JsonSchema;
const NAME = { type: 'string', description: 'Up to 40 characters' } satisfies JsonSchema;

/** Song parts (intro, verse, chorus …): named bars that do not overlap. Their music moves with the `time.*` commands. */
export function registerSectionCommands(commands: CommandRegistry, store: ProjectStore): Disposable[] {
  function find(id: string): Section {
    const section = store.project.sections.find((s) => s.id === id);
    if (!section) {
      throw new AppError('section.notFound', 'Part not found', { id });
    }
    return section;
  }
  const nameOf = (name: unknown) => {
    const text = typeof name === 'string' ? name.trim().slice(0, 40) : '';
    if (!text) {
      throw new AppError('section.invalid', 'A part needs a name');
    }
    return text;
  };

  return [
    commands.register({
      id: 'section.add',
      title: 'commands.sectionAdd',
      palette: false,
      undoable: true,
      description: 'Names bars of the song as a part (intro, verse, chorus …); parts do not overlap. Returns its id.',
      params: { type: 'object', properties: { name: NAME, startBar: BAR, endBar: BAR }, required: ['name', 'startBar', 'endBar'] },
      run: (p: { name: string; startBar: number; endBar: number }) => {
        const name = nameOf(p?.name);
        if (!(Number.isInteger(p.startBar) && Number.isInteger(p.endBar) && p.startBar >= 0 && p.endBar > p.startBar)) {
          throw new AppError('section.invalid', 'A part is at least one whole bar');
        }
        const timeline = timelineOf(store.project);
        const [startTick, endTick] = [timeline.barStart(p.startBar), timeline.barStart(p.endBar)];
        if (store.project.sections.some((s) => s.startTick < endTick && s.endTick > startTick)) {
          throw new AppError('section.overlap', 'Parts do not overlap');
        }
        const id = newId();
        store.project.sections.push({ id, name, startTick, endTick });
        store.project.sections.sort((a, b) => a.startTick - b.startTick);
        return id;
      },
    }),
    commands.register({
      id: 'section.rename',
      title: 'commands.sectionRename',
      palette: false,
      undoable: true,
      description: 'Gives a part another name.',
      params: { type: 'object', properties: { id: { type: 'string' }, name: NAME }, required: ['id', 'name'] },
      merge: (p: { id: string }) => `section.rename:${p?.id}`,
      run: (p: { id: string; name: string }) => {
        find(p?.id).name = nameOf(p.name);
      },
    }),
    commands.register({
      id: 'section.remove',
      title: 'commands.sectionRemove',
      palette: false,
      undoable: true,
      description: 'Takes the name off bars; their music stays (`time.remove` removes it).',
      params: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
      run: (p: { id: string }) => {
        const section = find(p?.id);
        store.project.sections.splice(store.project.sections.indexOf(section), 1);
      },
    }),
  ];
}
