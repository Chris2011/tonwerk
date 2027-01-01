import { createPinia, setActivePinia } from 'pinia';
import { expect, it } from 'vitest';
import { CommandRegistry } from '@/commands/registry';
import { registerFormatCommands } from '@/formats/formatCommands';
import { useProjectStore } from '@/project/projectStore';
import { withDottedAttributes } from '../fixtures/dottedAttributes';
import { songFormats } from '../fixtures/songFormats';

withDottedAttributes();

it('the open song comes as a file in every format that is written, and a wrong one is told', async () => {
  const { formats } = await songFormats();
  setActivePinia(createPinia());
  const store = useProjectStore();
  store.project.title = 'Me / you?';
  store.project.tracks = [
    {
      ...formats.newTrack('instrument', 'Tune'),
      clips: [
        { id: 'c', kind: 'notes', startTick: 0, lengthTicks: 3840, notes: [{ tick: 0, durationTicks: 960, pitch: 64, velocity: 90 }] },
      ],
    },
  ] as never;
  const commands = new CommandRegistry();
  registerFormatCommands(commands, store);
  const params = JSON.parse(JSON.stringify(commands.get('project.export')!.params));
  expect(params.properties.format.enum).toEqual(expect.arrayContaining(['midi', 'musicxml', 'guitar-pro']));

  for (const format of params.properties.format.enum) {
    const result = await commands.execute<{ name: string; base64: string }>('project.export', { format });
    expect(result, format).toMatchObject({ ok: true });
    const file = (result as { value: { name: string; base64: string } }).value;
    expect(file.name).toMatch(/^Me you\.\w+$/);
    if (format === 'midi') {
      const back = await formats.read(new File([Uint8Array.from(atob(file.base64), (c) => c.charCodeAt(0))], file.name));
      expect(JSON.stringify(back.tracks)).toContain('"pitch":64');
    }
  }
  expect(await commands.execute('project.export', { format: 'mp3' })).toMatchObject({ ok: false, error: { code: 'format.unknown' } });
});
