import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { soundTools } from './sound';
import { registerAudioTools } from './tools';

declare module '@/plugin-api' {
  interface ServiceMap {
    /** The tools for samples of any kind, for other plugins. */
    audioTools: typeof soundTools;
  }
}

/** Tools for recordings in the studio: louder to the top, backwards, the quiet parts cut out, tempo and pitch. */
export const audioToolsPlugin: Plugin = {
  manifest: {
    id: 'audio-tools',
    name: 'audio-tools.name',
    description: 'audio-tools.description',
    icon,
    version: '1.2.1',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'studiowerk',
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    registerAudioTools(ctx);
    ctx.services.provide('audioTools', soundTools);
    ctx.glossary.registerTerm({ id: 'normalise', title: 'audio-tools.terms.normalise.title', text: 'audio-tools.terms.normalise.text' });
    ctx.glossary.registerTerm({
      id: 'smart-tempo',
      title: 'audio-tools.terms.smart-tempo.title',
      text: 'audio-tools.terms.smart-tempo.text',
    });
    ctx.glossary.registerTerm({
      id: 'pitch-correction',
      title: 'audio-tools.terms.pitch-correction.title',
      text: 'audio-tools.terms.pitch-correction.text',
    });
  },
};
