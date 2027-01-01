import { API_VERSION, type Plugin, type TextProblem } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from '../icon.svg';
import { isAbc, readAbc } from './readAbc';
import { paintAbc, suggestAbc } from './typing';
import { writeAbc } from './writeAbc';

const decode = (data: ArrayBuffer) => new TextDecoder().decode(data);

/** Teaches Tonwerk ABC notation (`.abc`, and pasted text) with a reader and writer of its own. */
export const abcFormatPlugin: Plugin = {
  manifest: {
    id: 'format-abc',
    name: 'format-abc.name',
    description: 'format-abc.description',
    icon,
    version: '1.7.0',
    apiVersion: API_VERSION,
    builtin: true,
    dependsOn: ['alphatab'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.glossary.registerTerm({ id: 'abc', title: 'format-abc.terms.abc.title', text: 'format-abc.terms.abc.text' });
    const formats = ctx.services.get('formats');
    const alphaTab = ctx.services.get('alphaTab');
    const source = (fileName: string) => ({ importer: 'format-abc', fileName });
    formats.register({
      id: 'abc',
      name: 'format-abc.format',
      extensions: ['abc'],
      mimeTypes: ['text/vnd.abc'],
      read: async (file) => readAbc(decode(file.data), formats, source(file.name)),
      write: async (project) => ({
        data: new Blob([writeAbc(await alphaTab.projectToScore(project, 'played'))], { type: 'text/vnd.abc' }),
        extension: 'abc',
      }),
      text: {
        help: 'format-abc.help',
        check: (text) => {
          const problems: TextProblem[] = [];
          readAbc(text, formats, source('check.abc'), (problem) => problems.push(problem));
          return problems;
        },
        paint: paintAbc,
        suggest: suggestAbc,
      },
    });
    // a tune pasted or saved as `.txt`: taken when it is one (`X:` and `K:`), else a text tab reads it
    formats.register({
      id: 'abc-text',
      name: 'format-abc.format',
      extensions: ['txt'],
      recognizes: (file) => isAbc(decode(file.data)),
      read: async (file) => readAbc(decode(file.data), formats, source(file.name)),
    });
  },
};

/** A package's plugin is its default export. */
export default abcFormatPlugin;
