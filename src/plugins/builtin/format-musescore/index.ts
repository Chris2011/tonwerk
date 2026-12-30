import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { readMuseScore } from './readMuseScore';
import { writeMscx, writeMscz } from './writeMuseScore';

/** Teaches Tonwerk MuseScore scores (`.mscz`, `.mscx`) with a reader and a writer of its own. */
export const museScorePlugin: Plugin = {
  manifest: {
    id: 'format-musescore',
    name: 'format-musescore.name',
    description: 'format-musescore.description',
    icon,
    version: '1.3.0',
    apiVersion: API_VERSION,
    builtin: true,
    dependsOn: ['alphatab'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.glossary.registerTerm({ id: 'musescore', title: 'format-musescore.term.title', text: 'format-musescore.term.text' });
    const formats = ctx.services.get('formats');
    formats.register({
      id: 'musescore',
      name: 'format-musescore.format',
      extensions: ['mscz', 'mscx'],
      mimeTypes: ['application/x-musescore', 'application/x-musescore+xml'],
      read: (file) => readMuseScore(file.data, formats, { importer: 'format-musescore', fileName: file.name }),
      write: async (project) => {
        const alphaTab = ctx.services.get('alphaTab');
        const mscx = writeMscx(await import('@coderline/alphatab'), await alphaTab.projectToScore(project, 'played'));
        return { data: await writeMscz(mscx), extension: 'mscz' };
      },
      saveFor: 'format-musescore.saveFor',
    });
  },
};
