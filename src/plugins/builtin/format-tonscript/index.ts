import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { isTonScript, parseTonScript, readTonScript } from './readTonScript';
import { paintTonScript, suggestTonScript } from './typing';
import { tidyTonScript, writeTonScript } from './writeTonScript';

const decode = (data: ArrayBuffer) => new TextDecoder().decode(data);

/** Teaches Tonwerk TonScript, its own way to write music as text (`.tonscript`, and pasted text). */
export const tonScriptPlugin: Plugin = {
  manifest: {
    id: 'format-tonscript',
    name: 'format-tonscript.name',
    description: 'format-tonscript.description',
    icon,
    version: '1.1.0',
    apiVersion: API_VERSION,
    builtin: true,
    dependsOn: ['alphatab'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.glossary.registerTerm({ id: 'tonscript', title: 'format-tonscript.term.title', text: 'format-tonscript.term.text' });
    const formats = ctx.services.get('formats');
    const alphaTab = ctx.services.get('alphaTab');
    const read = async (file: { name: string; data: ArrayBuffer }) =>
      readTonScript(decode(file.data), formats, { importer: 'format-tonscript', fileName: file.name });
    formats.register({
      id: 'tonscript',
      name: 'format-tonscript.format',
      extensions: ['tonscript'],
      read,
      write: async (project) => ({
        data: new Blob([await writeTonScript(project, (p) => alphaTab.projectToScore(p, 'played'))], { type: 'text/plain' }),
        extension: 'tonscript',
      }),
      text: {
        help: 'format-tonscript.help',
        tabs: true,
        check: (text) => parseTonScript(text, formats, { importer: 'format-tonscript' }).problems,
        tidy: tidyTonScript,
        paint: paintTonScript,
        suggest: suggestTonScript,
      },
    });
    // pasted, or saved as `.txt`: taken when it is TonScript, else a text tab reads it
    formats.register({
      id: 'tonscript-text',
      name: 'format-tonscript.format',
      extensions: ['txt'],
      recognizes: (file) => isTonScript(decode(file.data), formats),
      read,
    });
  },
};
