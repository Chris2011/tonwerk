import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from '../icon.svg';
import { mutopia } from './pieces';

/** Puts free guitar and piano pieces of the Mutopia Project on the page “Free songs”. */
export const mutopiaPlugin: Plugin = {
  manifest: {
    id: 'source-mutopia',
    name: 'source-mutopia.name',
    description: 'source-mutopia.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    permissions: ['network'],
    dependsOn: ['source-openscore', 'format-lilypond'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.services.get('freeSongs').register(mutopia);
    ctx.help.registerFaq({ id: 'source-mutopia.free', question: 'source-mutopia.faq.question', answer: 'source-mutopia.faq.answer' });
  },
};

/** A package's plugin is its default export. */
export default mutopiaPlugin;
