import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';

/** One recording opened or made, cut and saved, without tracks or a song around it. */
export const soundEditorPlugin: Plugin = {
  manifest: {
    id: 'sound-editor',
    name: 'sound-editor.name',
    description: 'sound-editor.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'studiowerk',
    permissions: ['audio-input'],
    // writes the files
    dependsOn: ['export-audio'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
  },
};
