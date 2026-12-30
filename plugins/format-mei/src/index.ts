import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from '../icon.svg';
import { readMei } from './readMei';
import { writeMei } from './writeMei';

const decode = (data: ArrayBuffer) => new TextDecoder().decode(data);

/** Teaches Tonwerk MEI scores (`.mei`) with a reader and writer of its own. */
export const meiFormatPlugin: Plugin = {
  manifest: {
    id: 'format-mei',
    name: 'format-mei.name',
    description: 'format-mei.description',
    icon,
    version: '1.2.0',
    apiVersion: API_VERSION,
    builtin: true,
    dependsOn: ['alphatab'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.glossary.registerTerm({ id: 'mei', title: 'format-mei.terms.mei.title', text: 'format-mei.terms.mei.text' });
    const formats = ctx.services.get('formats');
    const alphaTab = ctx.services.get('alphaTab');
    const source = (fileName: string) => ({ importer: 'format-mei', fileName });
    formats.register({
      id: 'mei',
      name: 'format-mei.format',
      extensions: ['mei'],
      mimeTypes: ['application/mei+xml'],
      read: async (file) => readMei(decode(file.data), formats, source(file.name)),
      write: async (project) => ({
        data: new Blob([writeMei(await alphaTab.projectToScore(project, 'played'))], { type: 'application/mei+xml' }),
        extension: 'mei',
      }),
    });
  },
};

/** A package's plugin is its default export. */
export default meiFormatPlugin;
