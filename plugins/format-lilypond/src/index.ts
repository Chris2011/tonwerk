import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from '../icon.svg';
import { checkLilyPond } from './checkLilyPond';
import { isLilyPond, readLilyPond } from './readLilyPond';
import { tidyLilyPond } from './tidyLilyPond';
import { paintLilyPond, suggestLilyPond } from './typing';
import { writeLilyPond } from './writeLilyPond';

const decode = (data: ArrayBuffer) => new TextDecoder().decode(data);

/** Teaches Tonwerk LilyPond scores (`.ly`, and pasted text) with a reader and writer of its own. */
export const lilyPondFormatPlugin: Plugin = {
  manifest: {
    id: 'format-lilypond',
    name: 'format-lilypond.name',
    description: 'format-lilypond.description',
    icon,
    version: '1.6.0',
    apiVersion: API_VERSION,
    builtin: true,
    dependsOn: ['alphatab'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.glossary.registerTerm({
      id: 'lilypond',
      title: 'format-lilypond.terms.lilypond.title',
      text: 'format-lilypond.terms.lilypond.text',
    });
    const formats = ctx.services.get('formats');
    const alphaTab = ctx.services.get('alphaTab');
    const source = (fileName: string) => ({ importer: 'format-lilypond', fileName });
    formats.register({
      id: 'lilypond',
      name: 'format-lilypond.format',
      extensions: ['ly', 'ily'],
      mimeTypes: ['text/x-lilypond'],
      read: async (file) => readLilyPond(decode(file.data), formats, source(file.name)),
      write: async (project) => ({
        data: new Blob([writeLilyPond(await alphaTab.projectToScore(project, 'played'))], { type: 'text/x-lilypond' }),
        extension: 'ly',
      }),
      text: {
        help: 'format-lilypond.help',
        tabs: true,
        check: checkLilyPond,
        tidy: tidyLilyPond,
        paint: paintLilyPond,
        suggest: suggestLilyPond,
      },
    });
    // a score pasted or saved as `.txt`: taken when it is one, else a text tab reads it
    formats.register({
      id: 'lilypond-text',
      name: 'format-lilypond.format',
      extensions: ['txt'],
      recognizes: (file) => isLilyPond(decode(file.data)),
      read: async (file) => readLilyPond(decode(file.data), formats, source(file.name)),
    });
  },
};

/** A package's plugin is its default export. */
export default lilyPondFormatPlugin;
