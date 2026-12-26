import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from '../icon.svg';

/** Teaches Tonwerk capella scores (`.capx`), read by alphaTab. */
export const capellaFormatPlugin: Plugin = {
  manifest: {
    id: 'format-capella',
    name: 'format-capella.name',
    description: 'format-capella.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    dependsOn: ['alphatab'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.glossary.registerTerm({
      id: 'capella',
      title: 'format-capella.terms.capella.title',
      text: 'format-capella.terms.capella.text',
    });
    const alphaTab = ctx.services.get('alphaTab');
    ctx.services.get('formats').register({
      id: 'capella',
      name: 'format-capella.format',
      extensions: ['capx'],
      read: (file) => alphaTab.readProject(file, 'format-capella'),
    });
  },
};

/** A package's plugin is its default export. */
export default capellaFormatPlugin;
