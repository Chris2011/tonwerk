import { API_VERSION, type Plugin } from '@/plugin-api';
import icon from './icon.svg';

/** The sounds of SoundFont files as instruments for the tracks of the studio – the font of the app, and one's own. */
export const soundFontsPlugin: Plugin = {
  manifest: {
    id: 'soundfonts',
    name: 'soundfonts.name',
    description: 'soundfonts.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'studiowerk',
  },
  activate() {},
};
