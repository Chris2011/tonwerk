import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { readMidi } from './readMidi';

/** Teaches Tonwerk Standard MIDI Files with a reader of its own – alphaTab only writes MIDI. */
export const midiFormatPlugin: Plugin = {
  manifest: {
    id: 'format-midi',
    name: 'format-midi.name',
    description: 'format-midi.description',
    icon,
    version: '1.1.0',
    apiVersion: API_VERSION,
    builtin: true,
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    const formats = ctx.services.get('formats');
    formats.register({
      id: 'midi',
      name: 'format-midi.format',
      extensions: ['mid', 'midi', 'smf', 'kar'],
      mimeTypes: ['audio/midi', 'audio/x-midi', 'audio/mid'],
      read: async (file) => readMidi(file.data, formats, { importer: 'format-midi', fileName: file.name }),
    });
  },
};
