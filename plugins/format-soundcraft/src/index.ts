import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from '../icon.svg';
import { readSoundCraft } from './readSoundCraft';

/** Teaches Tonwerk SoundCraft sessions (`.scraft`, `.scraftz`) with a reader of its own. */
export const soundCraftFormatPlugin: Plugin = {
  manifest: {
    id: 'format-soundcraft',
    name: 'format-soundcraft.name',
    description: 'format-soundcraft.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.glossary.registerTerm({
      id: 'soundcraft',
      title: 'format-soundcraft.terms.soundcraft.title',
      text: 'format-soundcraft.terms.soundcraft.text',
    });
    const formats = ctx.services.get('formats');
    formats.register({
      id: 'soundcraft',
      name: 'format-soundcraft.format',
      extensions: ['scraft', 'scraftz'],
      read: (file) => readSoundCraft(file.data, formats, { importer: 'format-soundcraft', fileName: file.name }),
    });
  },
};

/** A package's plugin is its default export. */
export default soundCraftFormatPlugin;
