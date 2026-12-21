import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';

/** Teaches Tonwerk MusicXML (plain and compressed `.mxl`): alphaTab reads them (ADR-004), our own writer saves them. */
export const musicXmlPlugin: Plugin = {
  manifest: {
    id: 'format-musicxml',
    name: 'format-musicxml.name',
    description: 'format-musicxml.description',
    icon,
    version: '1.1.0',
    apiVersion: API_VERSION,
    builtin: true,
    dependsOn: ['alphatab'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.glossary.registerTerm({ id: 'musicxml', title: 'format-musicxml.term.title', text: 'format-musicxml.term.text' });
    const alphaTab = ctx.services.get('alphaTab');
    ctx.services.get('formats').register({
      id: 'musicxml',
      name: 'format-musicxml.format',
      extensions: ['musicxml', 'xml', 'mxl'],
      mimeTypes: ['application/vnd.recordare.musicxml+xml', 'application/vnd.recordare.musicxml'],
      read: (file) => alphaTab.readProject(file, 'format-musicxml'),
      write: async (project) => ({
        data: new Blob([await alphaTab.writeProject(project, 'musicxml')], { type: 'application/vnd.recordare.musicxml+xml' }),
        extension: 'musicxml',
      }),
      saveFor: 'format-musicxml.saveFor',
    });
  },
};
