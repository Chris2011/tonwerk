import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from '../icon.svg';
import { songbook } from './songbook';

/** Puts well-known songs – melody, chords and words – on the page “Free songs”. */
export const songbookPlugin: Plugin = {
  manifest: {
    id: 'source-songbook',
    name: 'source-songbook.name',
    description: 'source-songbook.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    permissions: ['network'],
    dependsOn: ['source-openscore', 'format-musicxml'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.services.get('freeSongs').register(songbook);
    ctx.help.registerFaq({ id: 'source-songbook.free', question: 'source-songbook.faq.question', answer: 'source-songbook.faq.answer' });
  },
};

/** A package's plugin is its default export. */
export default songbookPlugin;
