import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { tidyTex } from './tidyTex';
import { paintTex, suggestTex } from './typing';

/** Teaches Tonwerk alphaTex (tabs and notes as plain text); alphaTab reads them (ADR-004). */
export const alphaTexPlugin: Plugin = {
  manifest: {
    id: 'format-alphatex',
    name: 'format-alphatex.name',
    description: 'format-alphatex.description',
    icon,
    version: '1.3.0',
    apiVersion: API_VERSION,
    builtin: true,
    dependsOn: ['alphatab'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.glossary.registerTerm({ id: 'alphatex', title: 'format-alphatex.term.title', text: 'format-alphatex.term.text' });
    const alphaTab = ctx.services.get('alphaTab');
    ctx.services.get('formats').register({
      id: 'alphatex',
      name: 'format-alphatex.format',
      extensions: ['atex', 'alphatex'],
      read: (file) => alphaTab.readProject(file, 'format-alphatex'),
      write: async (project) => ({
        data: new Blob([await alphaTab.writeProject(project, 'alphatex')], { type: 'text/plain' }),
        extension: 'atex',
      }),
      text: { help: 'format-alphatex.help', tabs: true, check: alphaTab.checkTex, tidy: tidyTex, paint: paintTex, suggest: suggestTex },
    });
  },
};
