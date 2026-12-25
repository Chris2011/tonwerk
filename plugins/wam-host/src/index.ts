import { API_VERSION, AppError, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from '../icon.svg';
import { createWams } from './wams';

/** Instruments and effects of others (Web Audio Modules 2) in the studio. */
export const wamHostPlugin: Plugin = {
  manifest: {
    id: 'wam-host',
    name: 'wam-host.name',
    description: 'wam-host.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    permissions: ['network'],
    package: 'studiowerk',
  },
  async activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.glossary.registerTerm({ id: 'wam', title: 'wam-host.terms.wam.title', text: 'wam-host.terms.wam.text' });
    ctx.help.registerFaq({ id: 'wam-host.safe', question: 'wam-host.faq.question', answer: 'wam-host.faq.answer' });
    const wams = await createWams(ctx);
    ctx.ui.registerRoute({ path: '/wam-host', component: () => import('./WamsView.vue'), props: { ctx, wams } });
    ctx.ui.registerRoute({ path: '/wam-host/settings', component: () => import('./WamSettings.vue'), props: { ctx } });
    async function run<R>(id: string, params: unknown): Promise<R> {
      const result = await ctx.commands.execute<R>(id, params);
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    }
    ctx.commands.register({
      id: 'wam-host.open',
      title: 'wam-host.title',
      category: 'app',
      description: 'Opens the instruments and effects of others to choose from, for the track `trackId` if given.',
      params: { type: 'object', properties: { trackId: { type: 'string' } } },
      run: (p?: { trackId?: string }) =>
        ctx.ui.navigate(p?.trackId ? `/wam-host?${new URLSearchParams({ track: p.trackId })}` : '/wam-host'),
    });
    ctx.commands.register({
      id: 'wam-host.settings',
      title: 'wam-host.settings.title',
      palette: false,
      description:
        'Opens the window of a module: the instrument of a track, or the effect in its slot `insertId` (track `master` for the whole mix).',
      params: { type: 'object', properties: { trackId: { type: 'string' }, insertId: { type: 'string' } }, required: ['trackId'] },
      run: (p: { trackId: string; insertId?: string }) =>
        ctx.ui.navigate(`/wam-host/settings?${new URLSearchParams({ track: p.trackId, ...(p.insertId ? { insert: p.insertId } : {}) })}`),
    });
    ctx.commands.register({
      id: 'wam-host.add',
      title: 'wam-host.add',
      palette: false,
      // it runs code of others: only the user themself may ask for that, on the page that warns of it
      remote: false,
      description: 'Loads the module at an address, runs it, and keeps it for the studio. Returns its id.',
      params: { type: 'object', properties: { url: { type: 'string' } }, required: ['url'] },
      run: (p: { url: string }) => wams.add(String(p?.url)),
    });
    ctx.commands.register({
      id: 'wam-host.take',
      title: 'wam-host.take',
      palette: false,
      undoable: true,
      description:
        'Puts a kept module into the song: an effect on the track `trackId` (`master` for the whole mix), an instrument on that track or a new one. Returns the ids of the track and of the slot.',
      params: { type: 'object', properties: { id: { type: 'string' }, trackId: { type: 'string' } }, required: ['id'] },
      run: async (p: { id: string; trackId?: string }): Promise<{ trackId: string; insertId?: string }> => {
        const wam = wams.kept.value.find((w) => w.id === p?.id);
        if (!wam) {
          throw new AppError('wam-host.unknown', 'No such module on this device');
        }
        if (!wam.instrument) {
          const trackId = String(p.trackId);
          return { trackId, insertId: await run<string>('insert.add', { trackId, effect: wam.id }) };
        }
        const trackId = p.trackId ?? (await run<string>('track.add', { kind: 'instrument', name: wam.name }));
        await run('track.set', { id: trackId, instrumentId: wam.id });
        return { trackId };
      },
    });
    ctx.commands.register({
      id: 'wam-host.remove',
      title: 'wam-host.remove',
      palette: false,
      description: 'Forgets a module on this device; songs that use it play without it then.',
      params: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
      run: (p: { id: string }) => wams.remove(String(p?.id)),
    });
  },
};

/** A package's plugin is its default export. */
export default wamHostPlugin;
