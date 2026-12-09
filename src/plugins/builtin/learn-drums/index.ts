import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import path from './path.json';

/**
 * Drum lessons (MASTERPLAN 7.5b): content only – a learning path as data (`path.json`): beats tapped in time, then a
 * first rock beat to play along on drum lanes (pads, e-drums or a kit by microphone).
 */
export const learnDrumsPlugin: Plugin = {
  manifest: {
    id: 'learn-drums',
    name: 'learn-drums.name',
    description: 'learn-drums.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'taktwerk',
    dependsOn: ['learn-path'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.glossary.registerTerm({ id: 'eighth-note', title: 'learn-drums.terms.eighth.title', text: 'learn-drums.terms.eighth.text' });
    ctx.glossary.registerTerm({ id: 'groove', title: 'learn-drums.terms.groove.title', text: 'learn-drums.terms.groove.text' });
    ctx.services.get('learnPath').registerPath(path);
  },
};
