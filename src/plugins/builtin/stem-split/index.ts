import { API_VERSION, type Plugin } from '@/plugin-api';
import { registerStemSplit } from './commands';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { createModel } from './model';
import { createSplitter } from './splitter';

/** A song becomes vocals, drums, bass and the rest: the model Spleeter, on this computer, fetched once after a yes. */
export const stemSplitPlugin: Plugin = {
  manifest: {
    id: 'stem-split',
    name: 'stem-split.name',
    description: 'stem-split.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'studiowerk',
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    const model = createModel();
    const splitter = createSplitter(ctx.services.get('audio').store);
    registerStemSplit(ctx, splitter, model);
    ctx.ui.registerRoute({ path: '/stem-split', component: () => import('./StemSplitView.vue'), props: { ctx, splitter, model } });
    ctx.commands.register({
      id: 'stem-split.open',
      title: 'stem-split.open',
      category: 'project',
      description: 'Opens the page that takes a song apart into vocals, drums, bass and the rest, with this audio clip chosen.',
      params: { type: 'object', properties: { clipId: { type: 'string' } } },
      run: (p?: { clipId?: string }) => ctx.ui.navigate(`/stem-split${p?.clipId ? `?clip=${encodeURIComponent(p.clipId)}` : ''}`),
    });
    // asks another server for a file: only the button on the page does that, after what it says there
    ctx.commands.register({
      id: 'stem-split.fetchModel',
      title: 'stem-split.model.get',
      palette: false,
      remote: false,
      run: () => model.get(),
    });
    ctx.commands.register({
      id: 'stem-split.removeModel',
      title: 'stem-split.model.remove',
      palette: false,
      remote: false,
      run: () => model.remove(),
    });
    ctx.help.registerFaq({ id: 'stem-split.split', question: 'stem-split.faq.question', answer: 'stem-split.faq.answer' });
  },
};
