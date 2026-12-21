import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from '../icon.svg';
import { readTuxGuitar } from './readTuxGuitar';

/** Teaches Tonwerk TuxGuitar songs (`.tg`, TuxGuitar 1.0 to 2) with readers of its own. */
export const tuxGuitarFormatPlugin: Plugin = {
  manifest: {
    id: 'format-tuxguitar',
    name: 'format-tuxguitar.name',
    description: 'format-tuxguitar.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.glossary.registerTerm({
      id: 'tuxguitar',
      title: 'format-tuxguitar.terms.tuxguitar.title',
      text: 'format-tuxguitar.terms.tuxguitar.text',
    });
    const formats = ctx.services.get('formats');
    formats.register({
      id: 'tuxguitar',
      name: 'format-tuxguitar.format',
      extensions: ['tg'],
      read: (file) => readTuxGuitar(file.data, formats, { importer: 'format-tuxguitar', fileName: file.name }),
    });
  },
};

/** A package's plugin is its default export. */
export default tuxGuitarFormatPlugin;
