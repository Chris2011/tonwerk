import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';

/** Teaches Tonwerk Guitar Pro 3–5, GPX (Guitar Pro 6) and GP (Guitar Pro 7/8); alphaTab reads them (ADR-004). */
export const guitarProPlugin: Plugin = {
  manifest: {
    id: 'format-guitarpro',
    name: 'format-guitarpro.name',
    description: 'format-guitarpro.description',
    icon,
    version: '1.1.0',
    apiVersion: API_VERSION,
    builtin: true,
    dependsOn: ['alphatab'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    ctx.glossary.registerTerm({ id: 'guitar-pro', title: 'format-guitarpro.term.title', text: 'format-guitarpro.term.text' });
    const alphaTab = ctx.services.get('alphaTab');
    ctx.services.get('formats').register({
      id: 'guitar-pro',
      name: 'format-guitarpro.format',
      extensions: ['gp3', 'gp4', 'gp5', 'gpx', 'gp'],
      mimeTypes: ['application/x-guitar-pro'],
      read: (file) => alphaTab.readProject(file, 'format-guitarpro'),
      write: async (project) => ({
        data: new Blob([await alphaTab.writeProject(project, 'gp7')], { type: 'application/x-guitar-pro' }),
        extension: 'gp',
      }),
      saveFor: 'format-guitarpro.saveFor',
    });
    // Older Guitar Pro versions: saved only (the reader above opens them), offered in pro mode.
    for (const [id, as, extension] of [
      ['guitar-pro-5', 'gp5', 'gp5'],
      ['guitar-pro-6', 'gpx', 'gpx'],
    ] as const) {
      ctx.services.get('formats').register({
        id,
        name: `format-guitarpro.${id}`,
        extensions: [extension],
        write: async (project) => ({
          data: new Blob([await alphaTab.writeProject(project, as)], { type: 'application/x-guitar-pro' }),
          extension,
        }),
      });
    }
  },
};
