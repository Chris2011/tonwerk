import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { saveArchive } from './archive';
import { createSnapshots } from './snapshots';

const ID = { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } as const;

/** Snapshots: keep the state of a song under a name, and go back to it. */
export const snapshotsPlugin: Plugin = {
  manifest: {
    id: 'snapshots',
    name: 'snapshots.name',
    description: 'snapshots.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'studiowerk',
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    const snapshots = createSnapshots(ctx);
    void snapshots.prune().catch(() => {});
    ctx.ui.registerRoute({ path: '/snapshots', component: () => import('./SnapshotsView.vue'), props: { ctx } });
    ctx.commands.register({ id: 'snapshots.open', title: 'snapshots.open', category: 'project', run: () => ctx.ui.navigate('/snapshots') });
    ctx.commands.register({
      id: 'snapshots.list',
      title: 'snapshots.commands.list',
      palette: false,
      readOnly: true,
      description: 'The kept states of the open song, newest first: id, name, when (without the song data).',
      run: async () => (await snapshots.list()).map(({ id, name, at }) => ({ id, name, at })),
    });
    ctx.commands.register({
      id: 'snapshots.take',
      title: 'snapshots.commands.take',
      palette: false,
      description: 'Keeps the open song as it is now under a name; returns the id.',
      params: { type: 'object', properties: { name: { type: 'string' } } },
      run: (p?: { name?: string }) => snapshots.take(String(p?.name ?? '')),
    });
    ctx.commands.register({
      id: 'snapshots.restore',
      title: 'snapshots.commands.restore',
      palette: false,
      description: 'Puts a kept state back into the open song; undo brings back what was there.',
      params: ID,
      run: (p: { id: string }) => snapshots.restore(String(p?.id)),
    });
    ctx.commands.register({
      id: 'snapshots.rename',
      title: 'snapshots.commands.rename',
      palette: false,
      description: 'Gives a kept state another name.',
      params: { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' } }, required: ['id', 'name'] },
      run: (p: { id: string; name: string }) => snapshots.rename(String(p?.id), String(p?.name ?? '')),
    });
    ctx.commands.register({
      id: 'snapshots.remove',
      title: 'snapshots.commands.remove',
      palette: false,
      description: 'Deletes a kept state for good; the song stays as it is.',
      params: ID,
      run: (p: { id: string }) => snapshots.remove(String(p?.id)),
    });
    ctx.ui.registerRoute({ path: '/snapshots/open', component: () => import('./OpenArchiveView.vue'), props: { ctx } });
    ctx.commands.register({
      id: 'snapshots.openFile',
      title: 'snapshots.commands.openFile',
      category: 'project',
      description: 'Shows where a `.tonwerk` file is opened as a new song.',
      run: () => ctx.ui.navigate('/snapshots/open'),
    });
    ctx.commands.register({
      id: 'snapshots.save',
      title: 'snapshots.commands.save',
      palette: false,
      description: 'Downloads the open song as a `.tonwerk` file with all its recordings; with `snapshots` its snapshots too.',
      params: { type: 'object', properties: { snapshots: { type: 'boolean' } } },
      run: async (p?: { snapshots?: boolean }) => {
        const { data, name } = await saveArchive(ctx, p?.snapshots ? await snapshots.list() : []);
        const url = URL.createObjectURL(data);
        Object.assign(document.createElement('a'), { href: url, download: name }).click();
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
        return { name, bytes: data.size };
      },
    });
    ctx.glossary.registerTerm({ id: 'snapshot', title: 'snapshots.terms.snapshot.title', text: 'snapshots.terms.snapshot.text' });
  },
};
