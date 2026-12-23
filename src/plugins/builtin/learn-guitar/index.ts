import { API_VERSION, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import curriculum from './curriculum.json';
import { chordPath } from './chordPath';
import path from './path.json';

/**
 * Guitar lessons (MASTERPLAN 7.5b): content only – a learning path as data (`path.json`), played by the
 * `learn-path` framework. Switched off with its package, the path goes with it.
 */
export const learnGuitarPlugin: Plugin = {
  manifest: {
    id: 'learn-guitar',
    name: 'learn-guitar.name',
    description: 'learn-guitar.description',
    icon,
    version: '1.1.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'riffwerk',
    dependsOn: ['learn-path'],
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    const learnPath = ctx.services.get('learnPath');
    ctx.glossary.registerTerm({ id: 'strumming', title: 'learn-guitar.terms.strumming.title', text: 'learn-guitar.terms.strumming.text' });
    // first: it begins with holding the guitar
    learnPath.registerPath(chordPath);
    learnPath.registerPath(path);
    // what there is to learn, beginner to advanced – checked by test/unit/curriculum.test.ts
    learnPath.registerCurriculum(curriculum as Parameters<typeof learnPath.registerCurriculum>[0]);
  },
};
