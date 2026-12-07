import { API_VERSION, type Plugin } from '@/plugin-api';
import { readChordPro, writeChordPro } from './chordPro';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from '../icon.svg';

/** Teaches Tonwerk ChordPro chord sheets (`.cho`, `.chopro`, `.chordpro`, `.pro`) with a reader and writer of its own. */
export const chordProFormatPlugin: Plugin = {
  manifest: {
    id: 'format-chordpro',
    name: 'format-chordpro.name',
    description: 'format-chordpro.description',
    icon,
    version: '1.0.1',
    apiVersion: API_VERSION,
    builtin: true,
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.glossary.registerTerm({
      id: 'chordpro',
      title: 'format-chordpro.terms.chordpro.title',
      text: 'format-chordpro.terms.chordpro.text',
    });
    const formats = ctx.services.get('formats');
    const theory = ctx.services.get('theory');
    formats.register({
      id: 'chordpro',
      name: 'format-chordpro.format',
      extensions: ['cho', 'chopro', 'chordpro', 'crd', 'pro'],
      mimeTypes: ['application/x-chordpro', 'text/x-chordpro'],
      read: async (file) =>
        readChordPro(new TextDecoder().decode(file.data), formats, theory, { importer: 'format-chordpro', fileName: file.name }),
      write: async (project) => ({ data: new Blob([writeChordPro(project)], { type: 'text/plain' }), extension: 'cho' }),
    });
  },
};

/** A package's plugin is its default export. */
export default chordProFormatPlugin;
