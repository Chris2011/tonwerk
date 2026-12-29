import { API_VERSION, type Plugin } from '@/plugin-api';
import { createFonts } from './fonts';
import { createFreeInstruments } from './freeInstruments';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';

/** SoundFonts for plugins: `ctx.services.get('soundFonts')`. */
export interface SoundFontsService {
  /** Keeps a `.sf2` or `.sf3` file, or a `.zip` with `.sfz` files and their samples, on this device; its id. Throws `soundfonts.*`. */
  add(file: File): Promise<string>;
}
declare module '@/plugin-api' {
  interface ServiceMap {
    soundFonts: SoundFontsService;
  }
}

/** The sounds of SoundFont files as instruments for the tracks of the studio – the font of the app, and one's own. */
export const soundFontsPlugin: Plugin = {
  manifest: {
    id: 'soundfonts',
    name: 'soundfonts.name',
    description: 'soundfonts.description',
    icon,
    version: '1.1.0',
    apiVersion: API_VERSION,
    builtin: true,
    permissions: ['network'],
    package: 'studiowerk',
  },
  async activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    for (const id of ['soundfont', 'sfz']) {
      ctx.glossary.registerTerm({ id, title: `soundfonts.terms.${id}.title`, text: `soundfonts.terms.${id}.text` });
    }
    const fonts = await createFonts(ctx);
    const free = createFreeInstruments(ctx, fonts);
    ctx.services.provide('soundFonts', { add: (file) => fonts.add(file) });
    ctx.ui.registerRoute({ path: '/soundfonts', component: () => import('./SoundFontsView.vue'), props: { ctx, fonts } });
    ctx.ui.registerRoute({ path: '/soundfonts/free', component: () => import('./FreeInstrumentsView.vue'), props: { ctx, fonts, free } });
    async function run<R>(id: string, params: unknown): Promise<R> {
      const result = await ctx.commands.execute<R>(id, params);
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    }
    ctx.commands.register({
      id: 'soundfonts.open',
      title: 'soundfonts.title',
      category: 'app',
      description: 'Opens the sounds to choose from: of `font` (else the one of the app), for the track `trackId` (else for a new one).',
      params: { type: 'object', properties: { trackId: { type: 'string' }, font: { type: 'string' } } },
      run: (p?: { trackId?: string; font?: string }) => {
        const query = new URLSearchParams({ ...(p?.trackId ? { track: p.trackId } : {}), ...(p?.font ? { font: p.font } : {}) });
        return ctx.ui.navigate(`/soundfonts?${query}`);
      },
    });
    ctx.commands.register({
      id: 'soundfonts.free',
      title: 'soundfonts.free.title',
      category: 'app',
      description: 'Opens the free recorded instruments to fetch, for the track `trackId` (else for a new one).',
      params: { type: 'object', properties: { trackId: { type: 'string' } } },
      run: (p?: { trackId?: string }) =>
        ctx.ui.navigate(`/soundfonts/free${p?.trackId ? `?${new URLSearchParams({ track: p.trackId })}` : ''}`),
    });
    ctx.commands.register({
      id: 'soundfonts.getFree',
      title: 'soundfonts.free.get',
      palette: false,
      description:
        'Fetches a free recorded instrument from GitHub (up to 85 MB) and keeps it on this device, e.g. `violin`, `piano`, `trumpet`, `cajon`. Returns the id of its font for `soundfonts.open`.',
      params: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
      run: (p: { id: string }) => free.get(String(p?.id)),
    });
    ctx.commands.register({
      id: 'soundfonts.take',
      title: 'soundfonts.take',
      palette: false,
      undoable: true,
      description:
        'Gives the instrument track `trackId` – or a new one – a sound of a SoundFont, by its bank and program (`tonwerk` is the font of the app: bank 0 General MIDI, bank 128 drum kits). Returns the id of the track.',
      params: {
        type: 'object',
        properties: { font: { type: 'string' }, bank: { type: 'number' }, program: { type: 'number' }, trackId: { type: 'string' } },
        required: ['font', 'bank', 'program'],
      },
      run: async (p: { font: string; bank: number; program: number; trackId?: string }) => {
        const instrumentId = await fonts.take(String(p?.font), p);
        const name = ctx.services
          .get('instruments')
          .list()
          .find((i) => i.id === instrumentId)!.name;
        const id = p.trackId ?? (await run<string>('track.add', { kind: 'instrument', name }));
        await run('track.set', { id, instrumentId });
        return id;
      },
    });
    ctx.commands.register({
      id: 'soundfonts.remove',
      title: 'soundfonts.remove',
      palette: false,
      description: 'Removes a SoundFont from this device; tracks with its sounds play on another instrument then.',
      params: { type: 'object', properties: { font: { type: 'string' } }, required: ['font'] },
      run: (p: { font: string }) => fonts.remove(String(p?.font)),
    });
  },
};
