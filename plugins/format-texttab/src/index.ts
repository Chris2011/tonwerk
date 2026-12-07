import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from '../icon.svg';
import { readTextTab, writeTextTab } from './textTab';

/** Teaches Tonwerk plain text tabs (`.txt`): chords over lyrics, ASCII tabs and section headings, read by heuristics. */
export const textTabFormatPlugin: Plugin = {
  manifest: {
    id: 'format-texttab',
    name: 'format-texttab.name',
    description: 'format-texttab.description',
    icon,
    version: '1.0.1',
    apiVersion: API_VERSION,
    builtin: true,
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    const formats = ctx.services.get('formats');
    const theory = ctx.services.get('theory');
    formats.register({
      id: 'texttab',
      name: 'format-texttab.format',
      extensions: ['txt'],
      mimeTypes: ['text/plain'],
      read: async (file) =>
        readTextTab(new TextDecoder().decode(file.data), formats, theory, {
          importer: 'format-texttab',
          fileName: file.name,
        }),
      write: async (project) => ({
        data: new Blob([writeTextTab(project)], { type: 'text/plain' }),
        extension: 'txt',
      }),
    });
  },
};

/** A package's plugin is its default export. */
export default textTabFormatPlugin;
