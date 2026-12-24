import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from '../icon.svg';
import { readLmms } from './readLmms';

/** Teaches Tonwerk LMMS projects (`.mmp`, `.mmpz`) with a reader of its own. */
export const lmmsFormatPlugin: Plugin = {
  manifest: {
    id: 'format-lmms',
    name: 'format-lmms.name',
    description: 'format-lmms.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.glossary.registerTerm({ id: 'lmms', title: 'format-lmms.terms.lmms.title', text: 'format-lmms.terms.lmms.text' });
    const formats = ctx.services.get('formats');
    formats.register({
      id: 'lmms',
      name: 'format-lmms.format',
      extensions: ['mmp', 'mmpz'],
      read: (file) => readLmms(file.data, formats, { importer: 'format-lmms', fileName: file.name }),
    });
  },
};

/** A package's plugin is its default export. */
export default lmmsFormatPlugin;
