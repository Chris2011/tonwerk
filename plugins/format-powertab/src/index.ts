import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from '../icon.svg';
import { readPowerTab } from './readPowerTab';

/** Teaches Tonwerk Power Tab files (`.ptb`, Power Tab Editor 1.7) with a reader of its own. */
export const powerTabFormatPlugin: Plugin = {
  manifest: {
    id: 'format-powertab',
    name: 'format-powertab.name',
    description: 'format-powertab.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.glossary.registerTerm({
      id: 'powertab',
      title: 'format-powertab.terms.powertab.title',
      text: 'format-powertab.terms.powertab.text',
    });
    const formats = ctx.services.get('formats');
    formats.register({
      id: 'powertab',
      name: 'format-powertab.format',
      extensions: ['ptb'],
      read: async (file) => readPowerTab(file.data, formats, { importer: 'format-powertab', fileName: file.name }),
    });
  },
};

/** A package's plugin is its default export. */
export default powerTabFormatPlugin;
