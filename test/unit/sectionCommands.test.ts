import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { CommandRegistry } from '@/commands/registry';
import { createProjectHistory, useProjectStore } from '@/project/projectStore';
import { registerSectionCommands } from '@/project/sectionCommands';
import { PPQ } from '@/project/types';

const BAR = PPQ * 4;

describe('section commands', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('adds parts in order, refuses overlaps, renames and removes them', async () => {
    const store = useProjectStore();
    const history = createProjectHistory(store);
    const commands = new CommandRegistry((label, fn, merge) => history.transact(label, fn, merge));
    registerSectionCommands(commands, store);
    const run = async <R>(id: string, params: unknown) => {
      const result = await commands.execute<R>(id, params);
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    };
    const chorus = await run<string>('section.add', { name: ' Chorus ', startBar: 4, endBar: 8 });
    await run('section.add', { name: 'Verse', startBar: 0, endBar: 4 });
    expect(store.project.sections.map((s) => [s.name, s.startTick, s.endTick])).toEqual([
      ['Verse', 0, BAR * 4],
      ['Chorus', BAR * 4, BAR * 8],
    ]);
    await expect(run('section.add', { name: 'Solo', startBar: 7, endBar: 9 })).rejects.toMatchObject({ code: 'section.overlap' });
    await expect(run('section.add', { name: ' ', startBar: 9, endBar: 10 })).rejects.toMatchObject({ code: 'section.invalid' });
    await run('section.rename', { id: chorus, name: 'Refrain' });
    expect(store.project.sections[1]!.name).toBe('Refrain');
    await run('section.remove', { id: chorus });
    expect(store.project.sections).toHaveLength(1);
    history.undo();
    expect(store.project.sections).toHaveLength(2);
    await expect(run('section.remove', { id: 'x' })).rejects.toMatchObject({ code: 'section.notFound' });
  });
});
