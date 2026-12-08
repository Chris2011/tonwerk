import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from '../icon.svg';
import { readLrc } from './lrc';
import { decode, isUltraStar, readUltraStar } from './ultraStar';

/** Teaches Tonwerk karaoke files with readers of its own: LRC lyrics (`.lrc`) and UltraStar songs (`.txt`). */
export const karaokeFormatPlugin: Plugin = {
  manifest: {
    id: 'format-karaoke',
    name: 'format-karaoke.name',
    description: 'format-karaoke.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.glossary.registerTerm({
      id: 'karaoke-file',
      title: 'format-karaoke.terms.karaoke.title',
      text: 'format-karaoke.terms.karaoke.text',
    });
    const formats = ctx.services.get('formats');
    const source = (fileName: string) => ({ importer: 'format-karaoke', fileName });
    formats.register({
      id: 'lrc',
      name: 'format-karaoke.lrc',
      extensions: ['lrc'],
      read: async (file) => readLrc(decode(file.data), formats, source(file.name)),
    });
    // `.txt` is a text tab's too: this format takes only the files it recognizes
    formats.register({
      id: 'ultrastar',
      name: 'format-karaoke.ultrastar',
      extensions: ['txt'],
      recognizes: (file) => isUltraStar(decode(file.data)),
      read: async (file) => readUltraStar(decode(file.data), formats, source(file.name)),
    });
  },
};

/** A package's plugin is its default export. */
export default karaokeFormatPlugin;
