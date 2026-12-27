import { API_VERSION, AppError, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { createOpener } from './opener';

/** Opens Audacity 3 and 4 projects: one track in the sound editor, several in the studio. */
export const audacityFormatPlugin: Plugin = {
  manifest: {
    id: 'format-audacity',
    name: 'format-audacity.name',
    description: 'format-audacity.description',
    icon,
    version: '1.0.1',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'studiowerk',
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    const opener = createOpener(ctx);
    ctx.ui.registerRoute({ path: '/format-audacity', component: () => import('./OpenProjectView.vue'), props: { ctx, opener } });
    ctx.commands.register({
      id: 'format-audacity.choose',
      title: 'format-audacity.title',
      category: 'project',
      description: 'Shows where an Audacity project (`.aup3`, `.aup4`) is opened.',
      run: () => ctx.ui.navigate('/format-audacity'),
    });
    ctx.commands.register({
      id: 'format-audacity.open',
      title: 'format-audacity.title',
      palette: false,
      remote: false,
      run: async (p: { file: File }) => {
        if (!(p?.file instanceof File)) {
          throw new AppError('format-audacity.notProject', 'No file given');
        }
        await ctx.ui.navigate('/format-audacity');
        await opener.open(p.file);
      },
    });
    ctx.glossary.registerTerm({
      id: 'audacity',
      title: 'format-audacity.terms.audacity.title',
      text: 'format-audacity.terms.audacity.text',
    });
    ctx.help.registerFaq({ id: 'format-audacity.open', question: 'format-audacity.faq.question', answer: 'format-audacity.faq.answer' });
  },
};
